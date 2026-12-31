import React, { useEffect, useMemo, useState } from "react";
import { api } from "./api.js";
import MonthView from "./MonthView.jsx"; 
import { rotateOffDays } from "./lib/schedule.js";   
const DAY_LABELS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

const DEFAULT_RULES = {
  offPerPerson: 2,
  weeklyMinutes: 2640,
  maxExtraMinutes: 600,
  vacationDaysPerYear: 30,
  maxAbonoDays: 10,
  perDay: [
    { min: 2, max: 10, shiftMinutes: 480 },
    { min: 2, max: 10, shiftMinutes: 480 },
    { min: 2, max: 10, shiftMinutes: 480 },
    { min: 2, max: 10, shiftMinutes: 480 },
    { min: 2, max: 10, shiftMinutes: 480 },
    { min: 2, max: 10, shiftMinutes: 480 },
    { min: 1, max: 10, shiftMinutes: 480 },
  ],
};

function makeId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function toLocalISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseLocalISO(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatBR(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function getMonday(isoDate) {
  const dt = parseLocalISO(isoDate);
  const day = dt.getDay(); // 0=Dom, 1=Seg...
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return dt;
}

function getWeekDates(refIso) {
  const monday = getMonday(refIso);
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + i);
    return toLocalISO(dt);
  });
}

function diffDaysInclusive(startIso, endIso) {
  const s = parseLocalISO(startIso);
  const e = parseLocalISO(endIso);
  return Math.round((e - s) / 86400000) + 1;
}

function formatHours(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

function isOnVacationOnDate(person, isoDate) {
  return (person.ferias || []).some((f) => isoDate >= f.inicio && isoDate <= f.fim);
}

function detectVacationConflicts(people) {
  const active = people.filter((p) => p.ativo !== false && p.depto?.trim());
  const conflicts = [];
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      if (a.depto.trim().toLowerCase() !== b.depto.trim().toLowerCase()) continue;
      for (const fa of a.ferias || []) {
        for (const fb of b.ferias || []) {
          if (fa.inicio <= fb.fim && fb.inicio <= fa.fim) {
            conflicts.push({
              depto: a.depto,
              aName: a.name,
              bName: b.name,
              start: fa.inicio > fb.inicio ? fa.inicio : fb.inicio,
              end: fa.fim < fb.fim ? fa.fim : fb.fim,
            });
          }
        }
      }
    }
  }
  return conflicts;
}

export default function App({ user, onLogout }) {
  const todayISO = useMemo(() => toLocalISO(new Date()), []);
  const [schedules, setSchedules] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [tab, setTab] = useState("escala"); // escala | ferias | regras
  const [refDate, setRefDate] = useState(todayISO);
  const [status, setStatus] = useState("loading"); // loading | ok | saving | error
  const [toast, setToast] = useState(null);
  const [dirty, setDirty] = useState(false);

  const [search, setSearch] = useState("");
  const [deptoFilter, setDeptoFilter] = useState("todos");
  const [situacaoFilter, setSituacaoFilter] = useState("todos");

  const [personModal, setPersonModal] = useState(null); // null | { mode, data }
  const [vacationModal, setVacationModal] = useState(null); // null | personId

  const showToast = (msg, isError = false) => {
    setToast({ msg, isError });
    window.clearTimeout(window.__toastTimer);
    window.__toastTimer = window.setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    async function load() {
      try {
        const list = await api.listSchedules();
        if (list.length === 0) {
          const created = await api.createSchedule({
            storeName: "Unidade Principal",
            rules: DEFAULT_RULES,
            people: [],
          });
          setSchedules([created]);
          setActiveId(created.id);
          setSchedule(created);
        } else {
          setSchedules(list);
          const first = await api.getSchedule(list[0].id);
          setActiveId(first.id);
          setSchedule(first);
        }
        setStatus("ok");
      } catch (err) {
        setStatus("error");
        showToast(err.message || "Falha ao conectar com a API", true);
      }
    }
    load();
  }, []);

  const handleSelectSchedule = async (id) => {
    if (id === activeId) return;
    try {
      setStatus("loading");
      const full = await api.getSchedule(id);
      setActiveId(id);
      setSchedule(full);
      setDirty(false);
      setStatus("ok");
    } catch (err) {
      setStatus("error");
      showToast(err.message, true);
    }
  };

  const handleSave = async (nextSchedule = schedule) => {
    if (!nextSchedule) return;
    try {
      setStatus("saving");
      const updated = await api.updateSchedule(nextSchedule.id, {
        storeName: nextSchedule.storeName,
        rules: nextSchedule.rules,
        people: nextSchedule.people,
      });
      setSchedule(updated);
      setSchedules((prev) =>
        prev.map((s) => (s.id === updated.id ? { ...s, storeName: updated.storeName } : s))
      );
      setDirty(false);
      setStatus("ok");
      showToast("Alterações salvas no banco de dados.");
    } catch (err) {
      setStatus("error");
      showToast(err.message || "Erro ao salvar", true);
    }
  };

  const updateScheduleLocal = (updater) => {
    setSchedule((prev) => (prev ? updater(prev) : prev));
    setDirty(true);
  };

  const toggleOffDay = (personId, dayIndex) => {
    updateScheduleLocal((prev) => ({
      ...prev,
      people: prev.people.map((p) => {
        if (p.id !== personId) return p;
        const has = p.off.includes(dayIndex);
        return {
          ...p,
          off: has ? p.off.filter((d) => d !== dayIndex) : [...p.off, dayIndex].sort(),
        };
      }),
    }));
  };
  
  const rotationDays = schedule?.rules.rotationDays ?? [5, 6]; // 5 = Sáb, 6 = Dom

  const toggleRotationDay = (day) => {
    updateScheduleLocal((prev) => {
      const days = prev.rules.rotationDays ?? [5, 6];
      const next = days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort();
      return { ...prev, rules: { ...prev.rules, rotationDays: next } };
    });
  };

  const rotateWeek = () => {
    const people = rotateOffDays(schedule.people, rotationDays, getWeekDates(refDate));
    if (people.every((p, i) => String(p.off) === String(schedule.people[i].off))) {
      return showToast("Nada mudou. Marque folgas diferentes nos dias do rodízio.", true);
    }
    updateScheduleLocal((prev) => ({ ...prev, people }));
    showToast("Escala rodada. Confira e clique em salvar.");
  };

  const weekDates = useMemo(() => getWeekDates(refDate), [refDate]);
  const conflicts = useMemo(
    () => (schedule ? detectVacationConflicts(schedule.people) : []),
    [schedule]
  );

  const departments = useMemo(() => {
    if (!schedule) return [];
    const set = new Set(schedule.people.map((p) => p.depto?.trim()).filter(Boolean));
    return Array.from(set).sort();
  }, [schedule]);

  const kpis = useMemo(() => {
    if (!schedule) return { active: 0, onVacToday: 0, leaving30: 0, withBalance: 0, totalOff: 0 };
    const limit30 = parseLocalISO(todayISO);
    limit30.setDate(limit30.getDate() + 30);
    const limit30ISO = toLocalISO(limit30);

    let active = 0;
    let onVacToday = 0;
    let leaving30 = 0;
    let withBalance = 0;
    let totalOff = 0;

    for (const p of schedule.people) {
      if (p.ativo !== false) {
        active++;
        totalOff += (p.off || []).length;
        if (isOnVacationOnDate(p, todayISO)) onVacToday++;
        if ((p.ferias || []).some((f) => f.inicio > todayISO && f.inicio <= limit30ISO)) {
          leaving30++;
        }
        const used = (p.ferias || []).reduce(
          (acc, f) => acc + diffDaysInclusive(f.inicio, f.fim) + (f.abono || 0),
          0
        );
        if ((schedule.rules.vacationDaysPerYear || 30) - used > 0) withBalance++;
      }
    }
    return { active, onVacToday, leaving30, withBalance, totalOff };
  }, [schedule, todayISO]);

  const filteredPeople = useMemo(() => {
    if (!schedule) return [];
    return schedule.people.filter((p) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          p.name.toLowerCase().includes(q) ||
          (p.matricula || "").toLowerCase().includes(q) ||
          (p.cargo || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      if (deptoFilter !== "todos" && (p.depto || "") !== deptoFilter) return false;
      if (situacaoFilter === "ativos" && p.ativo === false) return false;
      if (situacaoFilter === "inativos" && p.ativo !== false) return false;
      if (situacaoFilter === "ferias" && !isOnVacationOnDate(p, todayISO)) return false;
      return true;
    });
  }, [schedule, search, deptoFilter, situacaoFilter, todayISO]);

  if (!schedule) {
    return (
      <div className="empty-state" style={{ paddingTop: 120 }}>
        {status === "error"
          ? "Não foi possível carregar os dados da API. Verifique se o container/servidor está ativo."
          : "Carregando Escala App..."}
      </div>
    );
  }

  const vacationPerson = vacationModal
    ? schedule.people.find((p) => p.id === vacationModal)
    : null;

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <span className="brand-icon">EA</span>
            Escala App
          </div>
          <div className="brand-sub">Gestão Operacional</div>
        </div>

        <div className="sidebar-store">
          <label htmlFor="store-select">Unidade</label>
          <select
            id="store-select"
            value={activeId || ""}
            onChange={(e) => handleSelectSchedule(e.target.value)}
          >
            {schedules.map((s) => (
              <option key={s.id} value={s.id}>
                {s.storeName}
              </option>
            ))}
          </select>
        </div>

        <nav className="sidebar-nav">
          <button
            className={`nav-item ${tab === "escala" ? "active" : ""}`}
            onClick={() => setTab("escala")}
          >
            <span>Escala Semanal</span>
          </button>
          <button
            className={`nav-item ${tab === "ferias" ? "active" : ""}`}
            onClick={() => setTab("ferias")}
          >
            <span>Colaboradores & Férias</span>
            {conflicts.length > 0 && <span className="nav-badge">{conflicts.length}</span>}
          </button>
          <button
            className={`nav-item ${tab === "regras" ? "active" : ""}`}
            onClick={() => setTab("regras")}
          >
            <span>Regras</span>
          </button>
                    <a className="nav-item" href="/cobrancas.html" target="_blank" style={{ textDecoration: "none" }}>
            <span>Cobranças & Recebimentos</span>
          </a>
             </nav>

        <div className="sidebar-user">
          <span className="user-avatar">{user.name.charAt(0).toUpperCase()}</span>
          <div className="user-info">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
          <button type="button" className="logout-btn" onClick={onLogout}>Sair</button>
        </div>

        <div className="sidebar-footer">
          <span
            className={`status-dot ${
              status === "saving" ? "saving" : status === "error" ? "error" : ""
            }`}
          />
        </div>
      </aside>

      {/* Área principal */}
      <main className="main-content">
        <header className="topbar">
          <div className="topbar-title">
            <h1>
              {tab === "escala" && "Escala Semanal"}
              {tab === "ferias" && "Colaboradores & Férias"}
              {tab === "regras" && "Regras e Parâmetros"}
            </h1>
            <p>{schedule.storeName}</p>
          </div>

          <div className="topbar-actions">
            {tab === "escala" && (
              <input
                type="date"
                className="input tabular"
                value={refDate}
                onChange={(e) => e.target.value && setRefDate(e.target.value)}
                title="Data de referência da semana"
              />
            )}
            <button
              className="btn"
              onClick={() =>
                setPersonModal({
                  mode: "create",
                  data: {
                    id: makeId(),
                    name: "",
                    matricula: "",
                    cargo: "",
                    depto: "",
                    admissao: "",
                    ativo: true,
                    off: [],
                    extra: [0, 0, 0, 0, 0, 0, 0],
                    weeklyMinutes: null,
                    ferias: [],
                  },
                })
              }
            >
              + Colaborador
            </button>
            <button
              className="btn btn-primary"
              disabled={status === "saving" || !dirty}
              onClick={() => handleSave()}
            >
              {status === "saving" ? "Salvando..." : "Salvar alterações"}
            </button>
          </div>
        </header>

        <div className="page-body">
          {/* ABA: ESCALA SEMANAL */}
          {tab === "escala" && (
            <>
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-label">Efetivo ativo</div>
                  <div className="kpi-value tabular">{kpis.active}</div>
                  <div className="kpi-hint">Total cadastrado: {schedule.people.length}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Folgas na semana</div>
                  <div className="kpi-value tabular">{kpis.totalOff}</div>
                  <div className="kpi-hint">Meta: {schedule.rules.offPerPerson} por pessoa</div>
                </div>
                <div className="kpi-card warning">
                  <div className="kpi-label">Em férias hoje</div>
                  <div className="kpi-value tabular">{kpis.onVacToday}</div>
                  <div className="kpi-hint">Descontados da cobertura</div>
                </div>
                <div className={`kpi-card ${conflicts.length > 0 ? "danger" : ""}`}>
                  <div className="kpi-label">Conflitos de férias</div>
                  <div className="kpi-value tabular">{conflicts.length}</div>
                  <div className="kpi-hint">Sobreposições no mesmo depto.</div>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h2>
                    Semana de {formatBR(weekDates[0])} a {formatBR(weekDates[6])}
                  </h2>
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Clique em um dia para alternar entre trabalho e folga
                  </span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th className="sticky-col">Colaborador</th>
                        {weekDates.map((iso, i) => (
                          <th key={iso} style={{ textAlign: "center" }}>
                            <div>{DAY_LABELS[i]}</div>
                            <div className="tabular" style={{ fontWeight: 400, marginTop: 2 }}>
                              {iso.slice(8, 10)}/{iso.slice(5, 7)}
                            </div>
                          </th>
                        ))}
                        <th style={{ textAlign: "right" }}>Carga</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schedule.people.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="empty-state">
                            Nenhum colaborador cadastrado ainda. Clique em{" "}
                            <strong>+ Colaborador</strong> para começar.
                          </td>
                        </tr>
                      ) : (
                        schedule.people.map((p) => {
                          let workedMinutes = 0;
                          return (
                            <tr key={p.id} className={p.ativo === false ? "row-inactive" : ""}>
                              <td className="sticky-col">
                                <div className="person-name">
                                  {p.name}
                                  {p.ativo === false && (
                                    <span className="badge badge-neutral">Inativo</span>
                                  )}
                                </div>
                                <div className="person-meta">
                                  {[p.cargo, p.depto].filter(Boolean).join(" • ") || "Sem cargo"}
                                </div>
                              </td>
                              {weekDates.map((iso, i) => {
                                const onVac = isOnVacationOnDate(p, iso);
                                const isOff = p.off.includes(i);
                                const shift = schedule.rules.perDay[i]?.shiftMinutes ?? 480;
                                if (p.ativo !== false && !onVac && !isOff) {
                                  workedMinutes += shift;
                                }
                                return (
                                  <td key={iso} className="shift-cell">
                                    {onVac ? (
                                      <button
                                        className="cell-btn vacation"
                                        disabled
                                        title="Em período de férias"
                                      >
                                        FÉRIAS
                                      </button>
                                    ) : (
                                      <button
                                        className={`cell-btn ${isOff ? "off" : "work"}`}
                                        onClick={() => toggleOffDay(p.id, i)}
                                      >
                                        {isOff ? "FOLGA" : formatHours(shift)}
                                      </button>
                                    )}
                                  </td>
                                );
                              })}
                              <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>
                                {formatHours(workedMinutes)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {schedule.people.length > 0 && (
                      <tfoot>
                        <tr>
                          <td className="sticky-col">Efetivo trabalhando (mín.)</td>
                          {weekDates.map((iso, i) => {
                            const count = schedule.people.filter(
                              (p) =>
                                p.ativo !== false &&
                                !p.off.includes(i) &&
                                !isOnVacationOnDate(p, iso)
                            ).length;
                            const min = schedule.rules.perDay[i]?.min ?? 0;
                            const ok = count >= min;
                            return (
                              <td key={iso} className="tabular" style={{ textAlign: "center" }}>
                                <span className={`badge ${ok ? "badge-success" : "badge-danger"}`}>
                                  {count} / {min}
                                </span>
                              </td>
                            );
                          })}
                          <td />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                                {schedule.people.length > 0 && (
                  <div className="card-body">
                    <button className="btn btn-primary" onClick={rotateWeek} disabled={rotationDays.length === 0}>
                      Rodar escala ({rotationDays.map((d) => DAY_LABELS[d]).join(", ") || "sem dias"})
                    </button>
                  </div>
                )}
              </div>
                         <MonthView people={schedule.people} refDate={refDate} /> 
            </>
          )}

          {/* ABA: COLABORADORES & FÉRIAS */}
          {tab === "ferias" && (
            <>
              <div className="kpi-grid">
                <div className="kpi-card warning">
                  <div className="kpi-label">Em férias hoje</div>
                  <div className="kpi-value tabular">{kpis.onVacToday}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Saem em 30 dias</div>
                  <div className="kpi-value tabular">{kpis.leaving30}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Com saldo disponível</div>
                  <div className="kpi-value tabular">{kpis.withBalance}</div>
                </div>
              </div>

              {conflicts.length > 0 && (
                <div className="alert">
                  <strong>Conflito de férias detectado no mesmo departamento</strong>
                  <ul>
                    {conflicts.map((c, idx) => (
                      <li key={idx}>
                        <strong>{c.depto}:</strong> {c.aName} e {c.bName} (sobreposição de{" "}
                        {formatBR(c.start)} a {formatBR(c.end)})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="card">
                <div className="card-header">
                  <h2>Equipe</h2>
                  <div className="filters-bar">
                    <input
                      className="input"
                      placeholder="Buscar nome, matrícula ou cargo..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      style={{ minWidth: 230 }}
                    />
                    <select
                      className="select"
                      value={deptoFilter}
                      onChange={(e) => setDeptoFilter(e.target.value)}
                    >
                      <option value="todos">Todos os deptos.</option>
                      {departments.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <select
                      className="select"
                      value={situacaoFilter}
                      onChange={(e) => setSituacaoFilter(e.target.value)}
                    >
                      <option value="todos">Todas as situações</option>
                      <option value="ativos">Ativos</option>
                      <option value="inativos">Inativos</option>
                      <option value="ferias">Em férias hoje</option>
                    </select>
                  </div>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Colaborador</th>
                        <th>Matrícula</th>
                        <th>Departamento</th>
                        <th>Admissão</th>
                        <th>Situação</th>
                        <th style={{ textAlign: "right" }}>Saldo de férias</th>
                        <th style={{ textAlign: "right" }}>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPeople.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="empty-state">
                            Nenhum colaborador encontrado com os filtros atuais.
                          </td>
                        </tr>
                      ) : (
                        filteredPeople.map((p) => {
                          const used = (p.ferias || []).reduce(
                            (acc, f) => acc + diffDaysInclusive(f.inicio, f.fim) + (f.abono || 0),
                            0
                          );
                          const balance = (schedule.rules.vacationDaysPerYear || 30) - used;
                          const onVac = isOnVacationOnDate(p, todayISO);
                          return (
                            <tr key={p.id} className={p.ativo === false ? "row-inactive" : ""}>
                              <td>
                                <div className="person-name">{p.name}</div>
                                <div className="person-meta">{p.cargo || "—"}</div>
                              </td>
                              <td className="tabular">{p.matricula || "—"}</td>
                              <td>{p.depto || "—"}</td>
                              <td className="tabular">{formatBR(p.admissao)}</td>
                              <td>
                                {onVac ? (
                                  <span className="badge badge-warning">Em férias</span>
                                ) : p.ativo !== false ? (
                                  <span className="badge badge-success">Ativo</span>
                                ) : (
                                  <span className="badge badge-neutral">Inativo</span>
                                )}
                              </td>
                              <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>
                                {balance} dias
                              </td>
                              <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                                <button
                                  className="btn btn-sm"
                                  style={{ marginRight: 6 }}
                                  onClick={() => setVacationModal(p.id)}
                                >
                                  Férias ({(p.ferias || []).length})
                                </button>
                                <button
                                  className="btn btn-sm"
                                  style={{ marginRight: 6 }}
                                  onClick={() =>
                                    setPersonModal({ mode: "edit", data: { ...p } })
                                  }
                                >
                                  Editar
                                </button>
                                <button
                                  className="btn btn-sm btn-danger"
                                  onClick={() => {
                                    if (!window.confirm(`Remover ${p.name}?`)) return;
                                    updateScheduleLocal((prev) => ({
                                      ...prev,
                                      people: prev.people.filter((item) => item.id !== p.id),
                                    }));
                                  }}
                                >
                                  Excluir
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ABA: REGRAS */}
          {tab === "regras" && (
            <>
              <div className="card">
                <div className="card-header">
                  <h2>Geral & Férias</h2>
                </div>
                <div className="card-body">
                  <div className="form-grid">
                    <div className="field">
                      <label>Nome da unidade</label>
                      <input
                        className="input"
                        value={schedule.storeName}
                        onChange={(e) =>
                          updateScheduleLocal((prev) => ({ ...prev, storeName: e.target.value }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Cota anual de férias (dias)</label>
                      <input
                        className="input tabular"
                        type="number"
                        min={1}
                        max={60}
                        value={schedule.rules.vacationDaysPerYear}
                        onChange={(e) =>
                          updateScheduleLocal((prev) => ({
                            ...prev,
                            rules: {
                              ...prev.rules,
                              vacationDaysPerYear: Number(e.target.value) || 0,
                            },
                          }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Limite de abono (dias)</label>
                      <input
                        className="input tabular"
                        type="number"
                        min={0}
                        max={30}
                        value={schedule.rules.maxAbonoDays}
                        onChange={(e) =>
                          updateScheduleLocal((prev) => ({
                            ...prev,
                            rules: { ...prev.rules, maxAbonoDays: Number(e.target.value) || 0 },
                          }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Folgas por pessoa / semana</label>
                      <input
                        className="input tabular"
                        type="number"
                        min={0}
                        max={7}
                        value={schedule.rules.offPerPerson}
                        onChange={(e) =>
                          updateScheduleLocal((prev) => ({
                            ...prev,
                            rules: { ...prev.rules, offPerPerson: Number(e.target.value) || 0 },
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="card">
                <div className="card-header">
                  <h2>Rodízio da escala</h2>
                </div>
                <div className="card-body">
                  <p>Escolha os dias em que as folgas vão rodar entre os colaboradores.</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginTop: 8 }}>
                    {DAY_LABELS.map((label, i) => (
                      <label key={label}>
                        <input
                          type="checkbox"
                          checked={rotationDays.includes(i)}
                          onChange={() => toggleRotationDay(i)}
                        />{" "}
                        {label}
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h2>Efetivo e duração do turno por dia</h2>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Dia</th>
                        <th>Efetivo mínimo</th>
                        <th>Efetivo máximo</th>
                        <th>Duração do turno (minutos)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schedule.rules.perDay.map((d, i) => (
                        <tr key={DAY_LABELS[i]}>
                          <td style={{ fontWeight: 600 }}>{DAY_LABELS[i]}</td>
                          <td>
                            <input
                              className="input tabular"
                              type="number"
                              min={0}
                              max={500}
                              value={d.min}
                              onChange={(e) =>
                                updateScheduleLocal((prev) => {
                                  const next = [...prev.rules.perDay];
                                  next[i] = { ...next[i], min: Number(e.target.value) || 0 };
                                  return { ...prev, rules: { ...prev.rules, perDay: next } };
                                })
                              }
                            />
                          </td>
                          <td>
                            <input
                              className="input tabular"
                              type="number"
                              min={0}
                              max={500}
                              value={d.max}
                              onChange={(e) =>
                                updateScheduleLocal((prev) => {
                                  const next = [...prev.rules.perDay];
                                  next[i] = { ...next[i], max: Number(e.target.value) || 0 };
                                  return { ...prev, rules: { ...prev.rules, perDay: next } };
                                })
                              }
                            />
                          </td>
                          <td>
                            <input
                              className="input tabular"
                              type="number"
                              min={0}
                              max={1440}
                              step={15}
                              value={d.shiftMinutes}
                              onChange={(e) =>
                                updateScheduleLocal((prev) => {
                                  const next = [...prev.rules.perDay];
                                  next[i] = {
                                    ...next[i],
                                    shiftMinutes: Number(e.target.value) || 0,
                                  };
                                  return { ...prev, rules: { ...prev.rules, perDay: next } };
                                })
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {/* MODAL: Colaborador */}
      {personModal && (
        <PersonModal
          mode={personModal.mode}
          initial={personModal.data}
          onClose={() => setPersonModal(null)}
          onSave={(person) => {
            updateScheduleLocal((prev) => {
              if (personModal.mode === "create") {
                return { ...prev, people: [...prev.people, person] };
              }
              return {
                ...prev,
                people: prev.people.map((p) => (p.id === person.id ? person : p)),
              };
            });
            setPersonModal(null);
          }}
        />
      )}

      {/* MODAL: Férias */}
      {vacationPerson && (
        <VacationModal
          person={vacationPerson}
          rules={schedule.rules}
          onClose={() => setVacationModal(null)}
          onChangeFerias={(nextFerias) => {
            updateScheduleLocal((prev) => ({
              ...prev,
              people: prev.people.map((p) =>
                p.id === vacationPerson.id ? { ...p, ferias: nextFerias } : p
              ),
            }));
          }}
        />
      )}

      {toast && <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.msg}</div>}
    </div>
  );
}

function PersonModal({ mode, initial, onClose, onSave }) {
  const [form, setForm] = useState(initial);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({ ...form, name: form.name.trim() });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{mode === "create" ? "Novo colaborador" : "Editar colaborador"}</h3>
          <button className="btn btn-sm" onClick={onClose}>
            Fechar
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-grid">
              <div className="field">
                <label>Nome completo *</label>
                <input
                  className="input"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Matrícula</label>
                <input
                  className="input tabular"
                  value={form.matricula || ""}
                  onChange={(e) => setForm({ ...form, matricula: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Cargo</label>
                <input
                  className="input"
                  value={form.cargo || ""}
                  onChange={(e) => setForm({ ...form, cargo: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Departamento</label>
                <input
                  className="input"
                  value={form.depto || ""}
                  onChange={(e) => setForm({ ...form, depto: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Data de admissão</label>
                <input
                  className="input tabular"
                  type="date"
                  value={form.admissao || ""}
                  onChange={(e) => setForm({ ...form, admissao: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Situação</label>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.ativo !== false}
                    onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
                  />
                  Colaborador ativo
                </label>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              {mode === "create" ? "Adicionar" : "Aplicar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function VacationModal({ person, rules, onClose, onChangeFerias }) {
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [abono, setAbono] = useState(0);
  const [obs, setObs] = useState("");
  const [err, setErr] = useState("");

  const ferias = person.ferias || [];
  const used = ferias.reduce(
    (acc, f) => acc + diffDaysInclusive(f.inicio, f.fim) + (f.abono || 0),
    0
  );
  const balance = (rules.vacationDaysPerYear || 30) - used;

  const handleAdd = (e) => {
    e.preventDefault();
    setErr("");
    if (!inicio || !fim) return setErr("Informe a data de início e de fim.");
    if (fim < inicio) return setErr("A data de fim deve ser igual ou posterior ao início.");
    const abonoNum = Number(abono) || 0;
    if (abonoNum > (rules.maxAbonoDays ?? 10)) {
      return setErr(`Abono máximo permitido: ${rules.maxAbonoDays} dias.`);
    }
    onChangeFerias([
      ...ferias,
      { id: makeId(), inicio, fim, abono: abonoNum, obs: obs.trim() },
    ]);
    setInicio("");
    setFim("");
    setAbono(0);
    setObs("");
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Férias — {person.name}</h3>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
              Saldo restante: <strong className="tabular">{balance} dias</strong>
            </div>
          </div>
          <button className="btn btn-sm" onClick={onClose}>
            Fechar
          </button>
        </div>
        <div className="modal-body">
          <form onSubmit={handleAdd} style={{ marginBottom: 20 }}>
            <div className="form-grid">
              <div className="field">
                <label>Início *</label>
                <input
                  className="input tabular"
                  type="date"
                  value={inicio}
                  onChange={(e) => setInicio(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Fim *</label>
                <input
                  className="input tabular"
                  type="date"
                  value={fim}
                  onChange={(e) => setFim(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Abono (máx. {rules.maxAbonoDays}d)</label>
                <input
                  className="input tabular"
                  type="number"
                  min={0}
                  max={rules.maxAbonoDays}
                  value={abono}
                  onChange={(e) => setAbono(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Observação</label>
                <input
                  className="input"
                  placeholder="Opcional"
                  value={obs}
                  onChange={(e) => setObs(e.target.value)}
                />
              </div>
            </div>
            {err && (
              <div style={{ color: "var(--danger)", fontSize: 12, marginTop: 8 }}>{err}</div>
            )}
            <div style={{ marginTop: 12 }}>
              <button type="submit" className="btn btn-accent btn-sm">
                + Registrar período
              </button>
            </div>
          </form>

          <div className="table-wrap" style={{ border: "1px solid var(--border)", borderRadius: 6 }}>
            <table>
              <thead>
                <tr>
                  <th>Período</th>
                  <th>Dias</th>
                  <th>Abono</th>
                  <th>Obs.</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {ferias.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="empty-state" style={{ padding: 18 }}>
                      Nenhum período lançado.
                    </td>
                  </tr>
                ) : (
                  ferias.map((f) => (
                    <tr key={f.id}>
                      <td className="tabular">
                        {formatBR(f.inicio)} — {formatBR(f.fim)}
                      </td>
                      <td className="tabular">{diffDaysInclusive(f.inicio, f.fim)}d</td>
                      <td className="tabular">{f.abono || 0}d</td>
                      <td>{f.obs || "—"}</td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => onChangeFerias(ferias.filter((x) => x.id !== f.id))}
                        >
                          Remover
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-primary" onClick={onClose}>
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}