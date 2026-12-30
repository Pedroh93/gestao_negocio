const BASE = "/api";

export const SESSION_EXPIRED = "auth:expired";

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...options.headers },
    });
  } catch {
    throw new Error("Sem conexão com o servidor. Tente novamente.");
  }

  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/")) {
      window.dispatchEvent(new Event(SESSION_EXPIRED));
    }
    throw new Error(data?.error || `Erro HTTP ${res.status}`);
  }
  return data;
}

const post = (path, payload) =>
  request(path, { method: "POST", body: payload && JSON.stringify(payload) });

export const api = {
  health: () => request("/health"),
  me: () => request("/auth/me"),
  login: (payload) => post("/auth/login", payload),
  register: (payload) => post("/auth/register", payload),
  logout: () => post("/auth/logout"),
  listSchedules: () => request("/schedules"),
  getSchedule: (id) => request(`/schedules/${id}`),
  createSchedule: (payload) => post("/schedules", payload),
  updateSchedule: (id, payload) =>
    request(`/schedules/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteSchedule: (id) => request(`/schedules/${id}`, { method: "DELETE" }),
};  