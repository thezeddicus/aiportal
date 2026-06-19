import { Response, NextFunction } from 'express';
import { db } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import { UpdateAssessmentDto } from '../models/types';

export const assessmentController = {

  async upsert(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: initiative_id } = req.params;
      const dto: UpdateAssessmentDto = req.body;
      const assessedBy = req.user?.id;

      const result = await db.query(`
        INSERT INTO assessments (initiative_id, assessed_by, decision, effort, cost_estimate, complexity, tech_stack, comment, roadmap_steps)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        ON CONFLICT (initiative_id) DO UPDATE SET
          assessed_by    = EXCLUDED.assessed_by,
          decision       = COALESCE($3, assessments.decision),
          effort         = COALESCE($4, assessments.effort),
          cost_estimate  = COALESCE($5, assessments.cost_estimate),
          complexity     = COALESCE($6, assessments.complexity),
          tech_stack     = COALESCE($7, assessments.tech_stack),
          comment        = COALESCE($8, assessments.comment),
          roadmap_steps  = COALESCE($9, assessments.roadmap_steps),
          updated_at     = NOW()
        RETURNING *
      `, [
        initiative_id, assessedBy,
        dto.decision, dto.effort, dto.cost_estimate,
        dto.complexity, dto.tech_stack, dto.comment,
        dto.roadmap_steps ? JSON.stringify(dto.roadmap_steps) : null,
      ]);

      // Обновляем исполнителей если переданы
      if (dto.assignee_ids !== undefined) {
        await db.query('DELETE FROM initiative_assignees WHERE initiative_id = $1', [initiative_id]);
        if (dto.assignee_ids.length > 0) {
          const values = dto.assignee_ids.map((uid, i) => `($1, $${i + 2})`).join(', ');
          await db.query(
            `INSERT INTO initiative_assignees (initiative_id, user_id) VALUES ${values}`,
            [initiative_id, ...dto.assignee_ids]
          );
        }
      }

      res.json(result.rows[0]);
    } catch (err) { next(err); }
  },
};
