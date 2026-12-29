import crypto from "node:crypto";
import { pool } from "./db.js";

const makeId = () => crypto.randomBytes(12).toString("hex");

export async function listSchedules(ownerId) {
  const { rows } = await pool.query(
    `SELECT id, store_name, rules, created_at, updated_at
     FROM schedules WHERE owner_id = $1 ORDER BY created_at ASC`,
    [ownerId]
  );
  return rows.map((r) => ({
    id: r.id,
    storeName: r.store_name,
    rules: r.rules,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function getSchedule(ownerId, id) {
  const { rows } = await pool.query(
    `SELECT id, store_name, rules, created_at, updated_at
     FROM schedules WHERE id = $1 AND owner_id = $2`,
    [id, ownerId]
  );
  if (!rows[0]) return null;
  const peopleRes = await pool.query(
    `SELECT id, name, off_days, extra_minutes, weekly_minutes,
            matricula, cargo, depto, admissao, ativo, ferias
     FROM people WHERE schedule_id = $1 ORDER BY position ASC`,
    [id]
  );
  return {
    id: rows[0].id,
    storeName: rows[0].store_name,
    rules: rows[0].rules,
    people: peopleRes.rows.map((p) => ({
      id: p.id,
      name: p.name,
      off: p.off_days,
      extra: p.extra_minutes,
      weeklyMinutes: p.weekly_minutes,
      matricula: p.matricula || "",
      cargo: p.cargo || "",
      depto: p.depto || "",
      admissao: p.admissao || "",
      ativo: p.ativo !== false,
      ferias: Array.isArray(p.ferias) ? p.ferias : [],
    })),
  };
}

export async function upsertSchedule(ownerId, id, data) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const schedId = id || makeId();
    if (id) {
      const check = await client.query(
        `SELECT id FROM schedules WHERE id = $1 AND owner_id = $2`,
        [id, ownerId]
      );
      if (!check.rows[0]) {
        await client.query("ROLLBACK");
        return null;
      }
      await client.query(
        `UPDATE schedules SET store_name = $1, rules = $2, updated_at = NOW() WHERE id = $3 AND owner_id = $4`,
        [data.storeName, JSON.stringify(data.rules), schedId, ownerId]
      );
      await client.query(`DELETE FROM people WHERE schedule_id = $1`, [schedId]);
    } else {
      await client.query(
        `INSERT INTO schedules (id, owner_id, store_name, rules) VALUES ($1, $2, $3, $4)`,
        [schedId, ownerId, data.storeName, JSON.stringify(data.rules)]
      );
    }

    for (let i = 0; i < data.people.length; i++) {
      const p = data.people[i];
      await client.query(
        `INSERT INTO people (
          id, schedule_id, position, name, off_days, extra_minutes, weekly_minutes,
          matricula, cargo, depto, admissao, ativo, ferias
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          p.id || makeId(),
          schedId,
          i,
          p.name,
          JSON.stringify(p.off),
          JSON.stringify(p.extra),
          p.weeklyMinutes ?? null,
          p.matricula || "",
          p.cargo || "",
          p.depto || "",
          p.admissao || "",
          p.ativo !== false,
          JSON.stringify(p.ferias || []),
        ]
      );
    }
    await client.query("COMMIT");
    return getSchedule(ownerId, schedId);
  } catch (err) {
       try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Falha no rollback:", rollbackError);
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteSchedule(ownerId, id) {
  const { rowCount } = await pool.query(
    `DELETE FROM schedules WHERE id = $1 AND owner_id = $2`,
    [id, ownerId]
  );
  return rowCount > 0;
}
