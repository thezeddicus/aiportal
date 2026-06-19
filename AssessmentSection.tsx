import nodemailer from 'nodemailer';
import { Initiative, InitiativeStatus } from '../models/types';

const STATUS_LABELS: Record<InitiativeStatus, string> = {
  backlog:  'Бэклог',
  review:   'На оценке командой',
  dev:      'В разработке',
  done:     'Завершено',
  rejected: 'Отклонено',
};

const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST,
  port:   parseInt(process.env.SMTP_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const FROM = `"AI Портал" <${process.env.SMTP_USER}>`;
const PORTAL_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

export const emailService = {

  async notifyNewInitiative(initiative: Initiative): Promise<void> {
    try {
      // Получаем email команды ИИ трансформации из env или захардкоженный
      const teamEmail = process.env.AI_TEAM_EMAIL || process.env.SMTP_USER!;

      await transporter.sendMail({
        from: FROM,
        to: teamEmail,
        subject: `[AI Портал] Новая заявка: ${initiative.title}`,
        html: `
          <h2>Поступила новая инициатива</h2>
          <table style="border-collapse:collapse;width:100%;max-width:600px">
            <tr><td style="padding:8px;font-weight:bold;width:180px">Название</td><td>${initiative.title}</td></tr>
            <tr><td style="padding:8px;font-weight:bold">Департамент</td><td>${initiative.department}</td></tr>
            <tr><td style="padding:8px;font-weight:bold">Заявитель</td><td>${initiative.contact_name} (${initiative.contact_email})</td></tr>
            <tr><td style="padding:8px;font-weight:bold">Приоритет</td><td>${initiative.applicant_priority}</td></tr>
          </table>
          <p style="margin-top:16px">
            <a href="${PORTAL_URL}/ai-portal/initiatives/${initiative.id}" 
               style="background:#534AB7;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none">
              Открыть заявку
            </a>
          </p>
        `,
      });
    } catch (err) {
      console.error('Email send error (notifyNewInitiative):', err);
    }
  },

  async notifyStatusChange(initiative: Initiative, newStatus: InitiativeStatus): Promise<void> {
    try {
      await transporter.sendMail({
        from: FROM,
        to: initiative.contact_email,
        subject: `[AI Портал] Статус инициативы изменён: ${initiative.title}`,
        html: `
          <h2>Статус вашей инициативы изменён</h2>
          <p>Инициатива: <strong>${initiative.title}</strong></p>
          <p>Новый статус: <strong>${STATUS_LABELS[newStatus]}</strong></p>
          <p style="margin-top:16px">
            <a href="${PORTAL_URL}/ai-portal/initiatives/${initiative.id}"
               style="background:#534AB7;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none">
              Открыть карточку
            </a>
          </p>
        `,
      });
    } catch (err) {
      console.error('Email send error (notifyStatusChange):', err);
    }
  },
};
