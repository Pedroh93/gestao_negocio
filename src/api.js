const BASE = "/api";

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || `Erro HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  health: () => request("/health"),
  listSchedules: () => request("/schedules"),
  getSchedule: (id) => request(`/schedules/${id}`),
  createSchedule: (payload) =>
    request("/schedules", { method: "POST", body: JSON.stringify(payload) }),
  updateSchedule: (id, payload) =>
    request(`/schedules/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteSchedule: (id) =>
    request(`/schedules/${id}`, { method: "DELETE" }),
};