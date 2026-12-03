// Dados da Central por área: os dados pessoais das OUTRAS áreas vão em branco (nomes, matrículas, endereços, UCs, observações, perguntas
// do Fale Conosco). Usado ao gravar a carga (central-administrativa/publicar.mjs) e de novo ao servir (api/ca-carga.js).
const branco = l => (Array.isArray(l) ? l.map(() => "") : l);
const tira = (lista, campos) => (Array.isArray(lista) ? lista.map(x => { const y = { ...x }; for (const c of campos) if (c in y) y[c] = ""; return y; }) : lista);
const brancoEm = (d, campos) => { const y = { ...d }; for (const c of campos) if (c in y) y[c] = branco(y[c]); return y; };
const NOMES = ["col", "sol", "aut", "mot", "conf"];
export function cargaDaArea(D, area) {
  if (area === "admin") return D;
  const x = { ...D };
  if (area !== "financeiro") {
    if (D.d) x.d = brancoEm(D.d, NOMES);
    if (D.alim) x.alim = { ...D.alim, d: brancoEm(D.alim.d || {}, NOMES) };
    if (D.loc) x.loc = { ...D.loc, imv: tira(D.loc.imv, ["lo", "end", "uca", "ucn", "ucag"]) };
  }
  if (area !== "patrimonio" && D.pat) x.pat = { ...D.pat, inv: tira(D.pat.inv, ["nm", "mat", "obs"]), cad: tira(D.pat.cad, ["nm", "mat", "nm2", "mat2"]), cron: tira(D.pat.cron, ["obs"]) };
  if (area !== "atendimento" && D.fc) x.fc = { ...D.fc, at: tira(D.fc.at, ["nm", "mat", "q", "res", "sup", "co"]) };
  return x;
}
