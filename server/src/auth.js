import express from "express";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { pool } from "./db.js";

const scrypt = promisify(crypto.scrypt);
const SESSION_HOURS = 8;
const COOKIE = "sid";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.COOKIE_SECURE === "true",
  path: "/",
};

const registerSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome.").max(80),
  email: z.string().trim().toLowerCase().email("E-mail inválido.").max(160),
  password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres.").max(72),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(160),
  password: z.string().min(1, "Informe a senha.").max(72),
});

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = await scrypt(password, salt, 64);
  return `${salt}:${hash.toString("hex")}`;
}

async function checkPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const attempt = await scrypt(password, salt, 64);
  return crypto.timingSafeEqual(attempt, Buffer.from(hash, "hex"));
}

// No banco fica só o hash do token, nunca o token em si
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

async function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  await pool.query("DELETE FROM sessions WHERE expires_at < NOW()");
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, NOW() + make_interval(hours => $3))`,
    [sha256(token), userId, SESSION_HOURS]
  );
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: SESSION_HOURS * 3600 * 1000 });
}

async function findUser(req) {
  const token = req.cookies?.[COOKIE];
  if (!token) return null;
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.email FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
    [sha256(token)]
  );
  return rows[0] || null;
}

export async function requireUser(req, res, next) {
  try {
    const user = await findUser(req);
    if (!user) return res.status(401).json({ error: "Faça login para continuar." });
    req.user = user;
    req.ownerId = user.id;
    next();
  } catch (e) {
    next(e);
  }
}

// Trava por 15 minutos após 5 tentativas erradas (IP + e-mail)
const attempts = new Map();
function tryAcquire(key) {
  const now = Date.now();
  for (const [k, v] of attempts) if (v.expires < now) attempts.delete(k);
  const entry = attempts.get(key) || { count: 0, expires: now + 15 * 60 * 1000 };
  entry.count++;
  attempts.set(key, entry);
  return entry.count <= 5;
}

export const authRouter = express.Router();

authRouter.get("/me", async (req, res, next) => {
  try {
    const user = await findUser(req);
    if (!user) return res.status(204).end();
    res.json(user);
  } catch (e) {
    next(e);
  }
});

authRouter.post("/register", async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const { name, email, password } = parsed.data;
    const id = `u_${crypto.randomBytes(12).toString("hex")}`;
    await pool.query(
      "INSERT INTO users (id, name, email, password_hash) VALUES ($1, $2, $3, $4)",
      [id, name, email, await hashPassword(password)]
    );
    await startSession(res, id);
    res.status(201).json({ id, name, email });
  } catch (e) {
    if (e.code === "23505") return res.status(409).json({ error: "Este e-mail já tem uma conta." });
    next(e);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Informe e-mail e senha." });
    const { email, password } = parsed.data;

    const key = `${req.get("x-real-ip") || req.ip}|${email}`;
    if (!tryAcquire(key)) {
      return res.status(429).json({ error: "Muitas tentativas. Aguarde 15 minutos." });
    }
    const { rows } = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
    if (!rows[0] || !(await checkPassword(password, rows[0].password_hash))) {
      return res.status(401).json({ error: "E-mail ou senha incorretos." });
    }
    attempts.delete(key);
    await startSession(res, rows[0].id);
    res.json({ id: rows[0].id, name: rows[0].name, email: rows[0].email });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/logout", async (req, res, next) => {
  try {
    const token = req.cookies?.[COOKIE];
    if (token) await pool.query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
    res.clearCookie(COOKIE, cookieOptions);
    res.status(204).end();
  } catch (e) {
    next(e);
  }
});