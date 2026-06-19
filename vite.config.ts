import { Router } from 'express';
import { initiativesController } from '../controllers/initiatives.controller';
import { assessmentController } from '../controllers/assessment.controller';
import { filesController } from '../controllers/files.controller';
import { authenticate, requireRole } from '../middleware/auth';
import { upload } from '../config/multer';

const router = Router();

// Все роуты требуют аутентификации
router.use(authenticate);

// ── Инициативы ──────────────────────────────────────────────
router.get('/',     initiativesController.list);
router.get('/:id',  initiativesController.getOne);
router.post('/',    initiativesController.create);

router.patch('/:id/status',
  requireRole('ai_team', 'admin'),
  initiativesController.updateStatus
);

router.get('/:id/history', initiativesController.getStatusHistory);

// ── Лайки ───────────────────────────────────────────────────
router.post('/:id/like', initiativesController.toggleLike);

// ── Оценка команды (только ai_team и admin) ─────────────────
router.put('/:id/assessment',
  requireRole('ai_team', 'admin'),
  assessmentController.upsert
);

// ── Файлы ───────────────────────────────────────────────────
router.post('/:id/files',
  upload.array('files', 10),
  filesController.upload
);

router.get('/files/:fileId/download', filesController.download);

router.delete('/files/:fileId',
  requireRole('ai_team', 'admin'),
  filesController.remove
);

export default router;
