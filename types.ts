import { Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { db } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import { UPLOAD_DIR } from '../config/multer';

export const filesController = {

  async upload(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: initiative_id } = req.params;
      const files = req.files as Express.Multer.File[];

      if (!files?.length) { res.status(400).json({ error: 'Файлы не получены' }); return; }

      const inserted = await Promise.all(files.map(f =>
        db.query(`
          INSERT INTO files (initiative_id, uploaded_by, original_name, stored_name, mime_type, size_bytes)
          VALUES ($1,$2,$3,$4,$5,$6) RETURNING *
        `, [initiative_id, req.user?.id, f.originalname, f.filename, f.mimetype, f.size])
          .then(r => r.rows[0])
      ));

      res.status(201).json(inserted);
    } catch (err) { next(err); }
  },

  async download(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { fileId } = req.params;
      const result = await db.query('SELECT * FROM files WHERE id = $1', [fileId]);
      if (!result.rows[0]) { res.status(404).json({ error: 'Файл не найден' }); return; }

      const file = result.rows[0];
      const filePath = path.join(UPLOAD_DIR, file.stored_name);

      if (!fs.existsSync(filePath)) { res.status(404).json({ error: 'Файл удалён с диска' }); return; }

      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.original_name)}"`);
      res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
      fs.createReadStream(filePath).pipe(res);
    } catch (err) { next(err); }
  },

  async remove(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { fileId } = req.params;
      const result = await db.query('DELETE FROM files WHERE id = $1 RETURNING *', [fileId]);
      if (!result.rows[0]) { res.status(404).json({ error: 'Файл не найден' }); return; }

      const filePath = path.join(UPLOAD_DIR, result.rows[0].stored_name);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

      res.json({ success: true });
    } catch (err) { next(err); }
  },
};
