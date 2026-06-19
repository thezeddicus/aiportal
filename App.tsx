-- ============================================================
-- AI Initiative Portal — схема базы данных
-- PostgreSQL 14+
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------
-- Пользователи
-- ------------------------------------------------------------
CREATE TABLE users (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email       VARCHAR(255) UNIQUE NOT NULL,
  full_name   VARCHAR(255) NOT NULL,
  department  VARCHAR(255),
  role        VARCHAR(50) NOT NULL DEFAULT 'employee'
                CHECK (role IN ('employee', 'ai_team', 'admin')),
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------
-- Инициативы
-- ------------------------------------------------------------
CREATE TABLE initiatives (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Основная информация
  title                 VARCHAR(500) NOT NULL,
  description           TEXT NOT NULL,
  department            VARCHAR(255) NOT NULL,
  submitted_by          UUID REFERENCES users(id) ON DELETE SET NULL,
  contact_name          VARCHAR(255) NOT NULL,
  contact_email         VARCHAR(255) NOT NULL,
  submitted_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Бизнес-контекст
  business_process      TEXT,
  prerequisites         TEXT,
  related_departments   TEXT[],

  -- Постановка задачи
  goal                  TEXT NOT NULL,
  requirements          TEXT,
  load_metrics          VARCHAR(500),

  -- Эффект и сроки
  roi_description       TEXT,
  target_date           DATE,
  desired_duration      VARCHAR(255),
  risks                 TEXT,

  -- Приоритет (от заявителя)
  applicant_priority    VARCHAR(10) DEFAULT 'med'
                          CHECK (applicant_priority IN ('high', 'med', 'low')),

  -- Статус (управляется командой ИИ)
  status                VARCHAR(20) NOT NULL DEFAULT 'backlog'
                          CHECK (status IN ('backlog', 'review', 'dev', 'done', 'rejected')),

  updated_at            TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------
-- Оценка команды ИИ трансформации
-- ------------------------------------------------------------
CREATE TABLE assessments (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  initiative_id   UUID UNIQUE REFERENCES initiatives(id) ON DELETE CASCADE,
  assessed_by     UUID REFERENCES users(id) ON DELETE SET NULL,

  decision        VARCHAR(20) DEFAULT 'pending'
                    CHECK (decision IN ('pending', 'approved', 'rejected', 'hold')),
  effort          VARCHAR(255),          -- "3 месяца", "6 недель"
  cost_estimate   VARCHAR(255),          -- "~2.4 млн ₸"
  complexity      SMALLINT CHECK (complexity BETWEEN 1 AND 5),
  tech_stack      VARCHAR(500),
  comment         TEXT,

  -- Roadmap (массив шагов с состояниями)
  roadmap_steps   JSONB,
  -- Пример: [{"label":"Дизайн","state":2},{"label":"MVP","state":1}]
  -- state: 0=pending, 1=active, 2=done

  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------
-- Исполнители инициативы
-- ------------------------------------------------------------
CREATE TABLE initiative_assignees (
  initiative_id   UUID REFERENCES initiatives(id) ON DELETE CASCADE,
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
  assigned_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (initiative_id, user_id)
);

-- ------------------------------------------------------------
-- Лайки
-- ------------------------------------------------------------
CREATE TABLE likes (
  initiative_id   UUID REFERENCES initiatives(id) ON DELETE CASCADE,
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (initiative_id, user_id)
);

-- ------------------------------------------------------------
-- Файлы
-- ------------------------------------------------------------
CREATE TABLE files (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  initiative_id   UUID REFERENCES initiatives(id) ON DELETE CASCADE,
  uploaded_by     UUID REFERENCES users(id) ON DELETE SET NULL,
  original_name   VARCHAR(500) NOT NULL,
  stored_name     VARCHAR(500) NOT NULL,   -- UUID-based filename on disk
  mime_type       VARCHAR(100),
  size_bytes      BIGINT,
  uploaded_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------
-- История изменений статусов
-- ------------------------------------------------------------
CREATE TABLE status_history (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  initiative_id   UUID REFERENCES initiatives(id) ON DELETE CASCADE,
  changed_by      UUID REFERENCES users(id) ON DELETE SET NULL,
  old_status      VARCHAR(20),
  new_status      VARCHAR(20),
  comment         TEXT,
  changed_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------
-- Индексы
-- ------------------------------------------------------------
CREATE INDEX idx_initiatives_status    ON initiatives(status);
CREATE INDEX idx_initiatives_priority  ON initiatives(applicant_priority);
CREATE INDEX idx_initiatives_dept      ON initiatives(department);
CREATE INDEX idx_initiatives_submitted ON initiatives(submitted_at DESC);
CREATE INDEX idx_likes_initiative      ON likes(initiative_id);
CREATE INDEX idx_files_initiative      ON files(initiative_id);
CREATE INDEX idx_history_initiative    ON status_history(initiative_id);

-- ------------------------------------------------------------
-- Вспомогательная функция: auto-update updated_at
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_initiatives_updated
  BEFORE UPDATE ON initiatives
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_assessments_updated
  BEFORE UPDATE ON assessments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ------------------------------------------------------------
-- Тестовые данные (опционально)
-- ------------------------------------------------------------
INSERT INTO users (email, full_name, department, role) VALUES
  ('daulet@freedom-telecom.kz',  'Даулет Алибеков',  'Служба ИИ трансформации', 'ai_team'),
  ('alibek@freedom-telecom.kz',  'Алибек Сейткали',  'Служба ИИ трансформации', 'ai_team'),
  ('karim@freedom-telecom.kz',   'Карим Мухамедов',  'Цифровое развитие',        'employee'),
  ('assel@freedom-telecom.kz',   'Ассель Нурланова', 'Служба поддержки',         'employee');
