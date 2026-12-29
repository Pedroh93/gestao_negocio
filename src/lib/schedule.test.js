import { describe, it, expect } from "vitest";
import { isValidRealDate, daysBetweenInclusive } from "./dates.js";
import {
  isPersonOnVacation,
  getVacationStats,
  getDepartmentConflicts,
  countWorkingPerDay,
  DEFAULT_RULES,
} from "./schedule.js";
import { makeId } from "./id.js";

describe("Datas e validações", () => {
  it("rejeita 31 de fevereiro e datas inválidas", () => {
    expect(isValidRealDate("2026-02-31")).toBe(false);
    expect(isValidRealDate("2026-04-31")).toBe(false);
    expect(isValidRealDate("2026-12-27")).toBe(true);
  });

  it("calcula dias inclusivos corretamente", () => {
    expect(daysBetweenInclusive("2026-12-01", "2026-12-10")).toBe(10);
  });

  it("gera IDs únicos sem falhar fora de localhost", () => {
    const a = makeId();
    const b = makeId();
    expect(a).not.toBe(b);
  });
});

describe("Integração Escala + Férias + Regras", () => {
  const ana = {
    id: "1",
    name: "Ana",
    depto: "Vendas",
    ativo: true,
    off: [0],
    ferias: [{ id: "f1", inicio: "2026-12-27", fim: "2026-12-31", abono: 5 }],
  };
  const bia = {
    id: "2",
    name: "Bia",
    depto: "Vendas",
    ativo: true,
    off: [],
    ferias: [{ id: "f2", inicio: "2026-12-29", fim: "2027-01-05", abono: 0 }],
  };

  it("identifica quem está de férias e exclui da contagem da escala", () => {
    expect(isPersonOnVacation(ana, "2026-12-27")).toBe(true);
    expect(isPersonOnVacation(ana, "2026-12-26")).toBe(false);
    const week = ["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"];
    const counts = countWorkingPerDay([ana, bia], week);
    expect(counts[0]).toBe(1); // Só Bia trabalha dia 27/12
  });

  it("respeita cota de férias dinâmica da aba Regras", () => {
    const stats = getVacationStats(ana, { ...DEFAULT_RULES, vacationDaysPerYear: 40 });
    expect(stats.annualQuota).toBe(40);
    expect(stats.usedDays).toBe(10); // 5 dias + 5 abono
    expect(stats.balance).toBe(30);
  });

  it("detecta conflito no mesmo departamento", () => {
    const conflicts = getDepartmentConflicts([ana, bia]);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].depto).toBe("Vendas");
  });
});
