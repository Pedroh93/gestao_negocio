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
