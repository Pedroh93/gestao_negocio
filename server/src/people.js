import express from "express";
import crypto from "node:crypto";
import { personSchema } from "./schema.js";
import { pool } from "./db.js";

const COLUMNS = `id, name, off_days AS off, extra_minutes AS extra, weekly_minutes AS "weeklyMinutes",
  matricula, cargo, depto, admissao, ativo, ferias`;

const handle = (fn) => (req, res, next) => fn(req, res).catch(next);
const notFound = (res) => res.status(404).json({ error: "Colaborador não encontrado" });
const invalid = (res, parsed) => res.status(400).json({ error: parsed.error.issues[0].message });

const values = (p) => [
  p.name, JSON.stringify(p.off), JSON.stringify(p.extra), p.weeklyMinutes ?? null,
  p.matricula, p.cargo, p.depto, p.admissao, p.ativo, JSON.stringify(p.ferias),
];

export const peopleRouter = express.Router({ mergeParams: true });

peopleRouter.use(async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      "SELECT 1 FROM schedules WHERE id = $1 AND owner_id = $2",
      [req.params.scheduleId, req.ownerId]
    );
    if (!rowCount) return res.status(404).json({ error: "Escala não encontrada" });
    next();
  } catch (e) {
    next(e);
  }
});

peopleRouter.get("/", handle(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM people WHERE schedule_id = $1 ORDER BY position`,
    [req.params.scheduleId]
  );
  res.json(rows);
}));

peopleRouter.get("/:id", handle(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM people WHERE schedule_id = $1 AND id = $2`,
    [req.params.scheduleId, req.params.id]
  );
  return rows[0] ? res.json(rows[0]) : notFound(res);
}));

peopleRouter.post("/", handle(async (req, res) => {
  const parsed = personSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed);
  const { rows } = await pool.query(
    `INSERT INTO people (id, schedule_id, position, name, off_days, extra_minutes,
       weekly_minutes, matricula, cargo, depto, admissao, ativo, ferias)
     VALUES ($1, $2, (SELECT COALESCE(MAX(position) + 1, 0) FROM people WHERE schedule_id = $2),
       $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING ${COLUMNS}`,
    [crypto.randomBytes(12).toString("hex"), req.params.scheduleId, ...values(parsed.data)]
  );
  res.status(201).json(rows[0]);
}));

peopleRouter.put("/:id", handle(async (req, res) => {
  const parsed = personSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed);
  const { rows } = await pool.query(
    `UPDATE people SET name = $3, off_days = $4, extra_minutes = $5, weekly_minutes = $6,
       matricula = $7, cargo = $8, depto = $9, admissao = $10, ativo = $11, ferias = $12
     WHERE schedule_id = $1 AND id = $2 RETURNING ${COLUMNS}`,
    [req.params.scheduleId, req.params.id, ...values(parsed.data)]
  );
  return rows[0] ? res.json(rows[0]) : notFound(res);
}));

peopleRouter.delete("/:id", handle(async (req, res) => {
  const { rowCount } = await pool.query(
    "DELETE FROM people WHERE schedule_id = $1 AND id = $2",
    [req.params.scheduleId, req.params.id]
  );
  return rowCount ? res.status(204).end() : notFound(res);
}));