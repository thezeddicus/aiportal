# AI Initiative Portal — Freedom Telecom

Внутренний портал для подачи, оценки и отслеживания AI/ML инициатив.

## Стек

| Слой | Технология |
|------|-----------|
| Frontend | React 18, TypeScript, React Router, Zustand |
| Backend | Node.js, Express, TypeScript |
| База данных | PostgreSQL |
| Файлы | Multer + локальное хранилище (легко заменить на S3) |
| Email | Nodemailer |
| API-документация | Swagger / OpenAPI 3.0 |

## Структура репозитория

```
ai-portal/
├── backend/
│   ├── src/
│   │   ├── config/         # DB, env, multer
│   │   ├── controllers/    # Логика эндпоинтов
│   │   ├── middleware/     # Auth, валидация, ошибки
│   │   ├── models/         # TypeScript типы + SQL-схема
│   │   ├── routes/         # Express роутер
│   │   └── services/       # Email, файлы, бизнес-логика
│   ├── uploads/            # Загруженные файлы
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Board/      # Канбан-доска
│   │   │   ├── Form/       # Форма заявки
│   │   │   ├── Modal/      # Карточка инициативы
│   │   │   └── Assessment/ # Блок оценки команды
│   │   ├── hooks/          # useInitiatives, useLike
│   │   ├── pages/          # BoardPage, SubmitPage
│   │   ├── services/       # API-клиент
│   │   ├── store/          # Zustand store
│   │   └── types/          # Общие TypeScript типы
│   └── package.json
└── docs/
    └── openapi.yaml        # API-контракт
```

## Быстрый старт

### 1. База данных

```bash
psql -U postgres -c "CREATE DATABASE ai_portal;"
psql -U postgres -d ai_portal -f backend/src/models/schema.sql
```

### 2. Backend

```bash
cd backend
cp .env.example .env   # заполните переменные
npm install
npm run dev
# → http://localhost:4000
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

## Переменные окружения (backend/.env)

```env
PORT=4000
DATABASE_URL=postgresql://postgres:password@localhost:5432/ai_portal
JWT_SECRET=your_jwt_secret
SMTP_HOST=smtp.freedom-telecom.kz
SMTP_PORT=587
SMTP_USER=ai-portal@freedom-telecom.kz
SMTP_PASS=your_smtp_password
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_MB=20
FRONTEND_URL=http://localhost:5173
```

## Роли пользователей

| Роль | Права |
|------|-------|
| `employee` | Подать заявку, поставить лайк, просматривать доску |
| `ai_team` | Всё выше + заполнять оценку, менять статус, назначать исполнителей |
| `admin` | Всё выше + управление пользователями |

## Интеграция в корпоративный портал

Портал спроектирован как отдельный модуль. Для встройки в существующий портал:
1. Скопируйте `frontend/src` как подпапку вашего React-проекта
2. Добавьте роуты в ваш React Router: `<Route path="/ai-portal/*" element={<AIPortal />} />`
3. Подключите бэкенд как отдельный микросервис или смержите роуты в существующий Express
4. Передайте `authToken` и `currentUser` через Context или Zustand
