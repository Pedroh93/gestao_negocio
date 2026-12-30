import express from "express";
import cookieParser from "cookie-parser";
import { authRouter, requireUser } from "./auth.js";
import { receivablesRouter } from "./receivables.js";
import { peopleRouter } from "./people.js";
import crypto from "node:crypto";
import { scheduleSchema } from "./schema.js";
import * as repo from "./repo.js";
import { pool } from "./db.js";

const COOKIE_NAME = "escala_owner";

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());

  app.use("/api/auth", authRouter);
  app.use("/api/schedules", requireUser);
  app.use("/api/receivables", requireUser, receivablesRouter);
  app.use("/api/schedules/:scheduleId/people", peopleRouter);
  app.get("/api/health", async (_req, res) => {
    try {
      await pool.query("SELECT 1");
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false, error: "Banco indisponível" });
    }
  });

  app.get("/api/schedules", async (req, res, next) => {
    try {
      res.json(await repo.listSchedules(req.ownerId));
    } catch (e) {
      next(e);
    }
  });

  app.post("/api/schedules", async (req, res, next) => {
    try {
      const parsed = scheduleSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", issues: parsed.error.issues });
      }
      const created = await repo.upsertSchedule(req.ownerId, null, parsed.data);
      res.status(201).json(created);
    } catch (e) {
      next(e);
    }
  });

  app.get("/api/schedules/:id", async (req, res, next) => {
    try {
      const sched = await repo.getSchedule(req.ownerId, req.params.id);
      if (!sched) return res.status(404).json({ error: "Escala não encontrada" });
      res.json(sched);
    } catch (e) {
      next(e);
    }
  });

  app.put("/api/schedules/:id", async (req, res, next) => {
    try {
      const parsed = scheduleSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", issues: parsed.error.issues });
      }
      const updated = await repo.upsertSchedule(req.ownerId, req.params.id, parsed.data);
      if (!updated) return res.status(404).json({ error: "Escala não encontrada" });
      res.json(updated);
    } catch (e) {
      next(e);
    }
  });

  app.delete("/api/schedules/:id", async (req, res, next) => {
    try {
      const ok = await repo.deleteSchedule(req.ownerId, req.params.id);
      if (!ok) return res.status(404).json({ error: "Escala não encontrada" });
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  app.use((err, _req, res, _next) => {
        if (err.type === "entity.parse.failed") return res.status(400).json({ error: "JSON inválido" });
    if (err.type === "entity.too.large") return res.status(413).json({ error: "Dados grandes demais" });
    console.error(err);
    res.status(500).json({ error: "Erro interno do servidor" });
  });

  return app;
}
