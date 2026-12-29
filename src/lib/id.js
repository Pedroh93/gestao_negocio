/**
 * Gera um ID único mesmo quando o app é acessado via HTTP em IP da rede local
 * (onde crypto.randomUUID() pode não estar disponível).
 */
export function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}
