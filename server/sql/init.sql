CREATE TABLE IF NOT EXISTS schedules (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  store_name TEXT NOT NULL DEFAULT '',
  rules JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY,
  schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  position INT NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  off_days JSONB NOT NULL DEFAULT '[]'::jsonb,
  extra_minutes JSONB NOT NULL DEFAULT '[0,0,0,0,0,0,0]'::jsonb,
  weekly_minutes INT,
  -- Campos integrados de cadastro & RH
  matricula TEXT DEFAULT '',
  cargo TEXT DEFAULT '',
  depto TEXT DEFAULT '',
  admissao TEXT DEFAULT '',
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  -- Histórico de férias salvo no banco (array de {id, inicio, fim, abono, obs})
  ferias JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_schedules_owner ON schedules(owner_id);
CREATE INDEX IF NOT EXISTS idx_people_schedule ON people(schedule_id);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS receivables (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  customer TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  due_date DATE NOT NULL,
  received_on DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);