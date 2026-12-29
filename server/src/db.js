import pg from "pg";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
pool.on("error", (err) => console.error("Erro no pool do PostgreSQL:", err));
export async function initDb() {
  const sql = fs.readFileSync(path.join(__dirname, "../sql/init.sql"), "utf8");
  await pool.query(sql);
  // Migrações seguras para bancos antigos
  await pool.query(`ALTER TABLE people ADD COLUMN IF NOT EXISTS matricula TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE people ADD COLUMN IF NOT EXISTS cargo TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE people ADD COLUMN IF NOT EXISTS depto TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE people ADD COLUMN IF NOT EXISTS admissao TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE people ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT TRUE`);
  await pool.query(`ALTER TABLE people ADD COLUMN IF NOT EXISTS ferias JSONB NOT NULL DEFAULT '[]'::jsonb`);
}
