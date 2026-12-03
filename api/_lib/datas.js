// Data no formato AAAA-MM-DD que existe de verdade no calendário (31/02 não passa). Evita erro 500 do banco por data impossível.
export function dataReal(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + "T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && s >= "1900-01-01" ? s : null;
}
// Hoje em Brasília (AAAA-MM-DD)
export const hojeBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
