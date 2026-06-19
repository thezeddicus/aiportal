import { Request, Response, NextFunction } from 'express';
import { MulterError } from 'multer';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error(err);

  if (err instanceof MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'Файл слишком большой. Максимум 20 МБ.' });
      return;
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      res.status(400).json({ error: 'Максимум 10 файлов за раз.' });
      return;
    }
    res.status(400).json({ error: err.message });
    return;
  }

  if (err.message.includes('Недопустимый тип файла')) {
    res.status(400).json({ error: err.message });
    return;
  }

  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
}
