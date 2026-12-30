import express from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { pool } from "./db.js";

const isRealDate = (v) => {
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
};
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.").refine(isRealDate, "Data inválida.");

const schema = z.object({
  customer: z.string().trim().min(1, "Informe o cliente.").max(120),
  description: z.string().trim().max(240).default(""),
  amountCents: z.number().int().positive("O valor deve ser maior que zero.").max(100_000_000_000),
  dueDate: date,
});
const paymentSchema = z.object({ receivedOn: date.nullable() });

const COLUMNS = `id, customer, description, amount_cents::float8 AS "amountCents",
  to_char(due_date, 'YYYY-MM-DD') AS "dueDate",
  to_char(received_on, 'YYYY-MM-DD') AS "receivedOn"`;

const handle = (fn) => (req, res, next) => fn(req, res).catch(next);
const invalid = (res, parsed) => res.status(400).json({ error: parsed.error.issues[0].message });
const notFound = (res) => res.status(404).json({ error: "Lançamento não encontrado" });

export const receivablesRouter = express.Router();

receivablesRouter.get("/", handle(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM receivables WHERE owner_id = $1 ORDER BY due_date, created_at`,
    [req.ownerId]
  );
  res.json(rows);
}));

receivablesRouter.post("/", handle(async (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed);
  const { customer, description, amountCents, dueDate } = parsed.data;
  const { rows } = await pool.query(
    `INSERT INTO receivables (id, owner_id, customer, description, amount_cents, due_date)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${COLUMNS}`,
    [crypto.randomBytes(12).toString("hex"), req.ownerId, customer, description, amountCents, dueDate]
  );
  res.status(201).json(rows[0]);
}));

receivablesRouter.put("/:id", handle(async (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed);
  const { customer, description, amountCents, dueDate } = parsed.data;
  const { rows } = await pool.query(
    `UPDATE receivables SET customer = $1, description = $2, amount_cents = $3, due_date = $4
     WHERE id = $5 AND owner_id = $6 RETURNING ${COLUMNS}`,
    [customer, description, amountCents, dueDate, req.params.id, req.ownerId]
  );
  return rows[0] ? res.json(rows[0]) : notFound(res);
}));

receivablesRouter.put("/:id/payment", handle(async (req, res) => {
  const parsed = paymentSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed);
  const { rows } = await pool.query(
    `UPDATE receivables SET received_on = $1 WHERE id = $2 AND owner_id = $3 RETURNING ${COLUMNS}`,
    [parsed.data.receivedOn, req.params.id, req.ownerId]
  );
  return rows[0] ? res.json(rows[0]) : notFound(res);
}));

receivablesRouter.delete("/:id", handle(async (req, res) => {
  const { rowCount } = await pool.query(
    "DELETE FROM receivables WHERE id = $1 AND owner_id = $2",
    [req.params.id, req.ownerId]
  );
  return rowCount ? res.status(204).end() : notFound(res);
}));