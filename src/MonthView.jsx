import React from "react";

export default function MonthView({ people, refDate }) {
  const [year, month] = refDate.split("-").map(Number);
  const days = Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => {
    const day = i + 1;
    const iso = `${refDate.slice(0, 7)}-${String(day).padStart(2, "0")}`;
    const weekday = (new Date(year, month - 1, day).getDay() + 6) % 7; // 0 = segunda
    return { day, iso, weekday };
  });
  const title = new Date(year, month - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const cell = { padding: "6px 2px", textAlign: "center", border: "1px solid var(--border)", minWidth: 26 };

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="card-header">
        <h2>Escala mensal: {title}</h2>
        <span style={{ fontSize: 12 }}>T = trabalho, F = folga, V = férias</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th className="sticky-col">Colaborador</th>
              {days.map((d) => (
                <th key={d.iso} style={{ ...cell, background: d.weekday > 4 ? "#e2e8f0" : undefined }}>
                  {d.day}
                  <br />
                  {"STQQSSD"[d.weekday]}
                </th>
              ))}
              <th style={cell}>Dias trab.</th>
            </tr>
          </thead>
          <tbody>
            {people.filter((p) => p.ativo !== false).map((p) => {
              let worked = 0;
              return (
                <tr key={p.id}>
                  <td className="sticky-col">{p.name}</td>
                  {days.map((d) => {
                    const vacation = (p.ferias || []).some((f) => d.iso >= f.inicio && d.iso <= f.fim);
                    const off = !vacation && p.off.includes(d.weekday);
                    if (!vacation && !off) worked++;
                    const background = vacation ? "#fde68a" : off ? "#e2e8f0" : undefined;
                    return (
                      <td key={d.iso} style={{ ...cell, background }}>
                        {vacation ? "V" : off ? "F" : "T"}
                      </td>
                    );
                  })}
                  <td style={{ ...cell, fontWeight: 600 }}>{worked}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}