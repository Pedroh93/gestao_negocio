import { z } from "zod";

const isValidISODate = (val) => {
  if (!val) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};

export const vacationEntrySchema = z.object({
  id: z.string().min(1),
  inicio: z.string().refine(isValidISODate, "Data de início inválida"),
  fim: z.string().refine(isValidISODate, "Data de fim inválida"),
  abono: z.number().int().min(0).default(0),
  obs: z.string().max(240).optional().default(""),
}).refine((f) => f.inicio && f.fim && f.fim >= f.inicio, "Período de férias inválido");

export const personSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Nome é obrigatório").max(120),
  off: z.array(z.number().int().min(0).max(6)).default([]),
  extra: z.array(z.number().int().min(0).max(1440)).length(7).default([0, 0, 0, 0, 0, 0, 0]),
  weeklyMinutes: z.number().int().min(0).max(10080).nullable().optional(),
  matricula: z.string().max(40).optional().default(""),
  cargo: z.string().max(80).optional().default(""),
  depto: z.string().max(80).optional().default(""),
  admissao: z.string().refine(isValidISODate, "Data de admissão inválida (ex.: 31/02)").optional().default(""),
  ativo: z.boolean().optional().default(true),
  ferias: z.array(vacationEntrySchema).optional().default([]),
});

export const rulesSchema = z.object({
  offPerPerson: z.number().int().min(0).max(7).default(2),
  weeklyMinutes: z.number().int().min(0).max(10080).default(2640),
  maxExtraMinutes: z.number().int().min(0).max(10080).default(600),
  vacationDaysPerYear: z.number().int().min(1).max(60).default(30),
  maxAbonoDays: z.number().int().min(0).max(30).default(10),
  perDay: z
    .array(
      z.object({
        min: z.number().int().min(0).max(500),
        max: z.number().int().min(0).max(500),
        shiftMinutes: z.number().int().min(0).max(1440),
      })
    )
    .length(7),
      rotationDays: z.array(z.number().int().min(0).max(6)).default([5, 6]),
});

export const scheduleSchema = z.object({
  storeName: z.string().max(120).default("Minha loja"),
  rules: rulesSchema,
  people: z.array(personSchema).default([]),
});

