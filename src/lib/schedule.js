import { daysBetweenInclusive, isDateInRange, todayLocalISO, parseLocalDate, isValidRealDate } from "./dates.js";
import { ValidationError } from "./errors.js";
export const DEFAULT_RULES = {
  offPerPerson: 2,
  weeklyMinutes: 2640, 
  maxExtraMinutes: 600, 
  vacationDaysPerYear: 30,
  perDay: Array.from({ length: 7 }, () => ({ min: 1, max: 20, shiftMinutes: 528 })),
};

export function isPersonOnVacation(person, dateISO = todayLocalISO()) {
  if (!person || !Array.isArray(person.ferias)) return false;
  return person.ferias.some((f) => isDateInRange(dateISO, f.inicio, f.fim));
}

export function getVacationStats(person, rules = DEFAULT_RULES) {
  const annualQuota = rules.vacationDaysPerYear ?? 30;
  const usedDays = (person.ferias || []).reduce(
    (acc, f) => acc + daysBetweenInclusive(f.inicio, f.fim) + (f.abono || 0),
    0
  );
  return {
    annualQuota,
    usedDays,
    balance: Math.max(0, annualQuota - usedDays),
  };
}

export function getDepartmentConflicts(people) {
  const conflicts = [];
  const byDepto = {};
  for (const p of people) {
    if (p.ativo === false) continue;
    const key = (p.depto || "").trim();
    if (!key) continue;
    if (!byDepto[key]) byDepto[key] = [];
    byDepto[key].push(p);
  }
  for (const [depto, members] of Object.entries(byDepto)) {
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        const p1 = members[i];
        const p2 = members[j];
        for (const f1 of p1.ferias || []) {
          for (const f2 of p2.ferias || []) {
            if (f1.inicio <= f2.fim && f2.inicio <= f1.fim) {
              conflicts.push({
                depto,
                a: p1.name,
                b: p2.name,
                periodoA: `${f1.inicio} a ${f1.fim}`,
                periodoB: `${f2.inicio} a ${f2.fim}`,
              });
            }
          }
        }
      }
    }
  }
  return conflicts;
}

export function getVacationDashboard(people, rules = DEFAULT_RULES, referenceISO = todayLocalISO()) {
  const ref = parseLocalDate(referenceISO);
  const plus30 = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + 30);
  const plus30ISO = `${plus30.getFullYear()}-${String(plus30.getMonth() + 1).padStart(2, "0")}-${String(plus30.getDate()).padStart(2, "0")}`;

  const onVacationToday = [];
  const leavingIn30Days = [];
  const withBalance = [];

  for (const p of people) {
    if (p.ativo === false) continue;
    if (isPersonOnVacation(p, referenceISO)) onVacationToday.push(p);
    if ((p.ferias || []).some((f) => f.inicio > referenceISO && f.inicio <= plus30ISO)) {
      leavingIn30Days.push(p);
    }
    if (getVacationStats(p, rules).balance > 0) withBalance.push(p);
  }

  return {
    onVacationToday,
    leavingIn30Days,
    withBalance,
    conflicts: getDepartmentConflicts(people),
  };
}


export function countWorkingPerDay(people, weekDates) {
  return weekDates.map((dateISO, dayIdx) =>
    people.filter((p) => {
      if (p.ativo === false) return false;
      if (offFor(p, weekDates[0]).includes(dayIdx)) return false;
      if (isPersonOnVacation(p, dateISO)) return false;
      return true;
    }).length
  );
}

export function offFor(person, weekStart) {
  return person.offByWeek?.[weekStart] ?? person.off ?? [];
}

export function balanceWeek(people, weekDates, rules = DEFAULT_RULES) {
    if (weekDates?.length !== 7) throw new ValidationError("A semana precisa ter 7 dias.");
  if (rules?.perDay?.length !== 7) throw new ValidationError("As regras precisam definir os 7 dias.");
  const rows = people
    .filter((p) => p.ativo !== false)
    .map((p) => ({ p, free: [0, 1, 2, 3, 4, 5, 6].filter((i) => !isPersonOnVacation(p, weekDates[i])) }))
    .sort((a, b) => a.free.length - b.free.length);
  const count = weekDates.map((_, i) => rows.filter((r) => r.free.includes(i)).length);
  const score = (d) => count[d] - rules.perDay[d].min;
  const result = {};
  for (const { p, free } of rows) {
    const total = Math.round((rules.offPerPerson * free.length) / 7);
    const off = [];
    while (off.length < total) {
      const [best] = free
        .filter((d) => !off.includes(d))
        .sort((a, b) => score(b) - score(a) || p.off.includes(b) - p.off.includes(a));
      off.push(best);
      count[best]--;
    }
    result[p.id] = off;
  }
  return result;
}
export function createVacation(person, inicio, fim, rules = DEFAULT_RULES) {
  if (!person) throw new ValidationError("Escolha um funcionário.");
  if (person.ativo === false) throw new ValidationError("Funcionário inativo.");
  if (!isValidRealDate(inicio) || !isValidRealDate(fim)) throw new ValidationError("Informe datas válidas.");
  if (fim < inicio) throw new ValidationError("A data final é anterior à inicial.");
  if ((person.ferias || []).some((f) => inicio <= f.fim && f.inicio <= fim)) {
    throw new ValidationError("Já existem férias nesse período.");
  }
  const { balance } = getVacationStats(person, rules);
  if (daysBetweenInclusive(inicio, fim) > balance) {
    throw new ValidationError(`Saldo insuficiente: restam ${balance} dias.`);
  }
  return { inicio, fim, abono: 0, obs: "" };
}


  const group = people.filter(
    (p) => p.ativo !== false && !days.some((d) => isPersonOnVacation(p, weekDates[d]))
  );
  const rotated = new Map(
    group.map((p, i) => {
      const previous = group[(i - 1 + group.length) % group.length];
      const off = [
        ...p.off.filter((d) => !days.includes(d)),
        ...previous.off.filter((d) => days.includes(d)),
      ];
      return [p.id, off.sort()];
    })
  );
  return people.map((p) => (rotated.has(p.id) ? { ...p, off: rotated.get(p.id) } : p));
