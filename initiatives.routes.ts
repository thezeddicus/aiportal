import { Response, NextFunction } from 'express';
import { db } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import { emailService } from '../services/email';
import {
  Initiative, CreateInitiativeDto, InitiativeFilters,
  UpdateStatusDto, PaginatedResponse
} from '../models/types';

export const initiativesController = {

  async list(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { status, priority, department, search, page = '1', limit = '20' } = req.query as Record<string, string>;
      const offset = (parseInt(page) - 1) * parseInt(limit);
      const userId = req.user?.id;

      const conditions: string[] = [];
      const params: unknown[] = [];
      let p = 1;

      if (status)     { conditions.push(`i.status = $${p++}`);              params.push(status); }
      if (priority)   { conditions.push(`i.applicant_priority = $${p++}`);  params.push(priority); }
      if (department) { conditions.push(`i.department = $${p++}`);          params.push(department); }
      if (search)     { conditions.push(`(i.title ILIKE $${p++} OR i.description ILIKE $${p++})`); params.push(`%${search}%`, `%${search}%`); p--; p++; }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

      const countResult = await db.query<{ count: string }>(
        `SELECT COUNT(*) FROM initiatives i ${where}`, params
      );

      const dataResult = await db.query<Initiative>(`
        SELECT
          i.*,
          COUNT(l.user_id)::int AS likes_count,
          ${userId ? `BOOL_OR(l.user_id = '${userId}') AS user_liked` : 'false AS user_liked'},
          json_build_object(
            'id', a.id, 'decision', a.decision, 'effort', a.effort,
            'cost_estimate', a.cost_estimate, 'complexity', a.complexity,
            'tech_stack', a.tech_stack, 'roadmap_steps', a.roadmap_steps,
            'assignees', COALESCE((
              SELECT json_agg(json_build_object('id', u.id, 'full_name', u.full_name))
              FROM initiative_assignees ia JOIN users u ON u.id = ia.user_id
              WHERE ia.initiative_id = i.id
            ), '[]')
          ) AS assessment
        FROM initiatives i
        LEFT JOIN likes l ON l.initiative_id = i.id
        LEFT JOIN assessments a ON a.initiative_id = i.id
        ${where}
        GROUP BY i.id, a.id
        ORDER BY i.submitted_at DESC
        LIMIT $${p} OFFSET $${p + 1}
      `, [...params, parseInt(limit), offset]);

      const response: PaginatedResponse<Initiative> = {
        data: dataResult.rows,
        total: parseInt(countResult.rows[0].count),
        page: parseInt(page),
        limit: parseInt(limit),
      };
      res.json(response);
    } catch (err) { next(err); }
  },

  async getOne(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.id;

      const result = await db.query<Initiative>(`
        SELECT
          i.*,
          COUNT(l.user_id)::int AS likes_count,
          ${userId ? `BOOL_OR(l.user_id = '${userId}') AS user_liked` : 'false AS user_liked'},
          row_to_json(a.*) AS assessment,
          COALESCE((
            SELECT json_agg(json_build_object(
              'id', f.id, 'original_name', f.original_name,
              'size_bytes', f.size_bytes, 'mime_type', f.mime_type,
              'uploaded_at', f.uploaded_at
            )) FROM files f WHERE f.initiative_id = i.id
          ), '[]') AS files,
          COALESCE((
            SELECT json_agg(json_build_object('id', u.id, 'full_name', u.full_name, 'department', u.department))
            FROM initiative_assignees ia JOIN users u ON u.id = ia.user_id
            WHERE ia.initiative_id = i.id
          ), '[]') AS assignees
        FROM initiatives i
        LEFT JOIN likes l ON l.initiative_id = i.id
        LEFT JOIN assessments a ON a.initiative_id = i.id
        WHERE i.id = $1
        GROUP BY i.id, a.id
      `, [id]);

      if (!result.rows[0]) { res.status(404).json({ error: 'Инициатива не найдена' }); return; }
      res.json(result.rows[0]);
    } catch (err) { next(err); }
  },

  async create(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto: CreateInitiativeDto = req.body;
      const submittedBy = req.user?.id;

      const result = await db.query<Initiative>(`
        INSERT INTO initiatives (
          title, description, department, submitted_by,
          contact_name, contact_email,
          business_process, prerequisites, related_departments,
          goal, requirements, load_metrics,
          roi_description, target_date, desired_duration, risks,
          applicant_priority
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        RETURNING *
      `, [
        dto.title, dto.description, dto.department, submittedBy,
        dto.contact_name, dto.contact_email,
        dto.business_process, dto.prerequisites, dto.related_departments,
        dto.goal, dto.requirements, dto.load_metrics,
        dto.roi_description, dto.target_date, dto.desired_duration, dto.risks,
        dto.applicant_priority || 'med',
      ]);

      // Создаём пустую запись оценки
      await db.query(
        `INSERT INTO assessments (initiative_id, decision) VALUES ($1, 'pending')`,
        [result.rows[0].id]
      );

      // Уведомляем команду ИИ трансформации
      await emailService.notifyNewInitiative(result.rows[0]);

      res.status(201).json(result.rows[0]);
    } catch (err) { next(err); }
  },

  async updateStatus(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { status, comment }: UpdateStatusDto = req.body;

      const old = await db.query<Initiative>('SELECT * FROM initiatives WHERE id = $1', [id]);
      if (!old.rows[0]) { res.status(404).json({ error: 'Не найдено' }); return; }

      await db.query('UPDATE initiatives SET status = $1 WHERE id = $2', [status, id]);

      await db.query(
        `INSERT INTO status_history (initiative_id, changed_by, old_status, new_status, comment)
         VALUES ($1,$2,$3,$4,$5)`,
        [id, req.user?.id, old.rows[0].status, status, comment]
      );

      // Уведомляем заявителя об изменении статуса
      await emailService.notifyStatusChange(old.rows[0], status);

      res.json({ success: true });
    } catch (err) { next(err); }
  },

  async toggleLike(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!.id;

      const existing = await db.query(
        'SELECT 1 FROM likes WHERE initiative_id = $1 AND user_id = $2',
        [id, userId]
      );

      if (existing.rows.length) {
        await db.query('DELETE FROM likes WHERE initiative_id = $1 AND user_id = $2', [id, userId]);
        res.json({ liked: false });
      } else {
        await db.query('INSERT INTO likes (initiative_id, user_id) VALUES ($1, $2)', [id, userId]);
        res.json({ liked: true });
      }
    } catch (err) { next(err); }
  },

  async getStatusHistory(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await db.query(`
        SELECT sh.*, u.full_name AS changed_by_name
        FROM status_history sh
        LEFT JOIN users u ON u.id = sh.changed_by
        WHERE sh.initiative_id = $1
        ORDER BY sh.changed_at DESC
      `, [id]);
      res.json(result.rows);
    } catch (err) { next(err); }
  },
};
