// Painel gerencial (dez/2026): contas puras, sem banco. Usado por api/ca-gerencial.js e pelos testes.
// Hospedagem: cada lançamento já diz quem pediu (solicitante) e quem autorizou (autorizador) na época.
//   coordenador → o que ele autorizou ou pediu; supervisor → o que ele pediu; gerente → tudo.
// Alojamentos (lotação, aluguel, luz e água): pelo organograma de hoje (tabela equipes), pelos moradores atuais.

const PART = new Set(["DA", "DE", "DO", "DAS", "DOS", "E"]);
export const normNome = s => String(s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const tokens = n => normNome(n).split(" ").filter(t => t && !PART.has(t));

// Junta nomes escritos de jeitos diferentes: "JOSE CARLOS SOUZA" vira "JOSE CARLOS DE SOUZA LIMA" (exemplo inventado)
// quando todas as palavras do nome curto estão no nome longo, o primeiro nome é o mesmo e só existe um nome longo assim.
export function unificarNomes(lista) {
  const freq = new Map(); for (const x of lista) { const n = normNome(x); if (n) freq.set(n, (freq.get(n) || 0) + 1); }
  const nomes = [...freq.keys()], tk = new Map(nomes.map(n => [n, tokens(n)]));
  const pai = new Map(nomes.map(n => [n, n])), raiz = n => { while (pai.get(n) !== n) n = pai.get(n); return n; };
  for (const a of nomes) {
    const ta = tk.get(a); if (ta.length < 2) continue;
    const cand = nomes.filter(b => { if (b === a) return false; const tb = tk.get(b); return tb.length > ta.length && tb[0] === ta[0] && ta.every(t => tb.includes(t)); });
    if (cand.length === 1) pai.set(raiz(a), raiz(cand[0]));
  }
  // em cada grupo vale o nome mais usado nos lançamentos
  const grupos = new Map(); for (const n of nomes) { const r = raiz(n); (grupos.get(r) || grupos.set(r, []).get(r)).push(n); }
  const mapa = new Map(), juntados = [];
  for (const g of grupos.values()) { const c = g.slice().sort((x, y) => freq.get(y) - freq.get(x) || y.length - x.length)[0]; for (const n of g) { mapa.set(n, c); if (n !== c) juntados.push([n, c]); } }
  return { canon: n => { const x = normNome(n); return mapa.get(x) || x; }, juntados };
}

const vfN = x => String(x == null ? "" : x).trim().toUpperCase().replace(/\s+/g, " ");
const chaveLinha = r => [r.b, r.col, r.est, r.ent, r.sai].map(vfN).join("|");

// Lançamentos de hospedagem = carga (planilha) + o que foi lançado/corrigido/removido no site (coleção hlan), como a Central faz.
export function linhasHospedagem(carga, hlan = []) {
  const D = carga.d, base = (carga.r || []).map(r => ({ b: D.base[r[0]], cid: D.cid[r[1]], est: D.est[r[2]], col: D.col[r[3]], sol: D.sol[r[4]], aut: D.aut[r[5]],
    mot: D.mot[r[10]], ent: r[11], sai: r[12], mes: D.mes[r[13]], tot: +r[16] || 0, q: +r[14] || 0 }));
  const hl = hlan.filter(x => x && x.m === "hosp");
  const subs = new Set(hl.filter(x => x.sub).map(x => x.sub));
  const ficam = subs.size ? base.filter(r => !subs.has(chaveLinha(r))) : base;
  const site = hl.filter(x => !x.rm && !x.dupok && x.r).map(x => ({ b: x.r.b, cid: x.r.cid, est: x.r.est, col: x.r.col, sol: x.r.sol, aut: x.r.aut,
    mot: x.r.mot, ent: x.r.ent, sai: x.r.sai, mes: x.r.mes, tot: +x.r.tot || 0, q: +x.r.dia || 0 }));
  return ficam.concat(site);
}

const soma = (lista, chave) => {
  const m = new Map();
  for (const r of lista) { const k = chave(r) || "(sem informação)"; const x = m.get(k) || { n: k, v: 0, q: 0, l: 0 }; x.v += r.tot; x.q += r.q; x.l++; m.set(k, x); }
  return [...m.values()].map(x => ({ ...x, v: Math.round(x.v * 100) / 100 })).sort((a, b) => b.v - a.v);
};

// escopo: { papel: "gerente" | "coordenador" | "supervisor", nomes: [...], equipe: Set de nomes normalizados dos colaboradores da equipe | null }
// filtros: { de: "AAAA-MM", ate: "AAAA-MM", b: "STI" }
export function montarPainel({ linhas, alojamentos = [], imoveis = new Map(), escopo, filtros = {}, hoje }) {
  const U = unificarNomes(linhas.flatMap(r => [r.sol, r.aut]));
  const meus = new Set((escopo.nomes || []).map(U.canon));
  const tudo = escopo.papel === "gerente";
  const doEscopo = r => tudo || (escopo.papel === "coordenador" ? meus.has(U.canon(r.aut)) || meus.has(U.canon(r.sol)) : meus.has(U.canon(r.sol)));
  const meses = [...new Set(linhas.map(r => r.mes).filter(Boolean))].sort();
  const noFiltro = r => (!filtros.de || r.mes >= filtros.de) && (!filtros.ate || r.mes <= filtros.ate) && (!filtros.b || r.b === filtros.b);
  const H = linhas.filter(r => doEscopo(r) && noFiltro(r)).map(r => ({ ...r, aut: U.canon(r.aut), sol: U.canon(r.sol) }));
  const porMesTodos = soma(linhas.filter(r => doEscopo(r) && (!filtros.b || r.b === filtros.b)), r => r.mes).sort((a, b) => a.n.localeCompare(b.n));
  const total = H.reduce((s, r) => s + r.tot, 0), diarias = H.reduce((s, r) => s + r.q, 0);
  const hosp = {
    total: Math.round(total * 100) / 100, diarias, lancamentos: H.length, diariaMedia: diarias ? Math.round(total / diarias * 100) / 100 : 0,
    colaboradores: new Set(H.map(r => normNome(r.col))).size,
    porMes: porMesTodos, porBase: soma(H, r => r.b), porAutorizador: soma(H, r => r.aut), porSolicitante: soma(H, r => r.sol),
    porCidade: soma(H, r => r.cid).slice(0, 15), porHotel: soma(H, r => r.est).slice(0, 15), porMotivo: soma(H, r => r.mot).slice(0, 10)
  };

  // Alojamentos: moradores de hoje (sem saída, ou saída depois de hoje)
  const aloj = [];
  for (const a of alojamentos) {
    const i = imoveis.get(a.imv) || null;
    if (i && i.st && i.st !== "ATIVO") continue;
    const b = a.b || (i && i.b) || "";
    if (filtros.b && b !== filtros.b) continue;
    const mor = (a.mor || []).filter(m => m && m.nm && (!m.sa || m.sa > hoje));
    const daEquipe = escopo.equipe ? mor.filter(m => escopo.equipe.has(normNome(m.nm))).length : null;
    if (!tudo && !daEquipe) continue;
    const cap = +a.cap || 0, ocup = mor.length, aluguel = i ? +i.v || 0 : +a.v || 0;
    const ms = i && i.cons ? Object.keys(i.cons).sort() : [], ult = ms[ms.length - 1];
    const [agua, luz] = ult ? i.cons[ult].map(x => +x || 0) : [0, 0];
    aloj.push({ id: a.id, imv: a.imv || null, nome: (i && i.im) || a.id, b, cidade: a.loc || (i && i.loc) || "", vagas: cap, moradores: ocup, daEquipe,
      vazias: Math.max(cap - ocup, 0), aluguel, luz, agua, mesContas: ult || null,
      custoVaga: ocup ? Math.round((aluguel + luz + agua) / ocup * 100) / 100 : null });
  }
  aloj.sort((x, y) => (y.vazias * (y.vagas ? y.aluguel / y.vagas : 0)) - (x.vazias * (x.vagas ? x.aluguel / x.vagas : 0)));
  const t = aloj.reduce((s, a) => ({ vagas: s.vagas + a.vagas, moradores: s.moradores + a.moradores, vazias: s.vazias + a.vazias,
    aluguel: s.aluguel + a.aluguel, luz: s.luz + a.luz, agua: s.agua + a.agua,
    vazioR: s.vazioR + (a.vagas ? a.aluguel / a.vagas * a.vazias : 0) }), { vagas: 0, moradores: 0, vazias: 0, aluguel: 0, luz: 0, agua: 0, vazioR: 0 });
  t.vazioR = Math.round(t.vazioR * 100) / 100; t.ocupacao = t.vagas ? Math.round(t.moradores / t.vagas * 1000) / 10 : 0;

  return { papel: escopo.papel, nomes: [...meus], meses, filtros, hosp, alojamentos: { lista: aloj, total: t }, juntados: tudo ? U.juntados : [] };
}

// ---------- Carga do Painel gerencial ----------
// A Central (central.html?area=gerencial) mostra as MESMAS telas e gráficos do Financeiro ("Onde se gasta"),
// mas recebe só os lançamentos de hospedagem de quem a pessoa pode ver, e só os alojamentos da equipe dela.
const DIC = ["base", "cid", "est", "col", "sol", "aut", "cod", "cc", "ger", "area", "mot"];   // r[0..10] apontam para estes dicionários
const DIC2 = { 13: "mes", 18: "nf", 19: "st", 20: "conf" };                                 // e estes também
const CAMPO = ["b", "cid", "est", "col", "sol", "aut", "cod", "cc", "ger", "area", "mot"];
function decodificar(carga) {
  const D = carga.d;
  return (carga.r || []).map(r => {
    const o = {}; CAMPO.forEach((c, i) => { o[c] = D[DIC[i]][r[i]]; });
    Object.assign(o, { ent: r[11], sai: r[12], mes: D.mes[r[13]], dia: r[14], pr: r[15], tot: r[16], q: r[17], nf: D.nf[r[18]], st: D.st[r[19]], conf: D.conf[r[20]], fl: r[21] });
    return o;
  });
}
function codificar(linhas) {
  const d = {}, ix = {};
  for (const k of [...DIC, ...Object.values(DIC2)]) { d[k] = []; ix[k] = new Map(); }
  const id = (k, v) => { v = v == null ? "" : v; let i = ix[k].get(v); if (i === undefined) { i = d[k].length; d[k].push(v); ix[k].set(v, i); } return i; };
  const r = linhas.map(o => [...CAMPO.map((c, i) => id(DIC[i], o[c])), o.ent, o.sai, id("mes", o.mes), o.dia, o.pr, o.tot, o.q, id("nf", o.nf), id("st", o.st), id("conf", o.conf), o.fl || 0]);
  return { d, r };
}
// troca todo array por [] (mantém as chaves dos objetos): outras áreas ficam vazias, sem quebrar a tela
const esvazia = v => Array.isArray(v) ? [] : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, esvazia(x)])) : v;

export function cargaGerencial({ carga, hlan = [], alojamentos = [], imoveis = new Map(), escopo, hoje }) {
  // 1) hospedagem = planilha + lançamentos/correções do site (como a Central faz com a coleção hlan)
  const hl = hlan.filter(x => x && x.m === "hosp");
  const subs = new Set(hl.filter(x => x.sub).map(x => x.sub));
  let L = decodificar(carga).filter(o => !subs.size || !subs.has(chaveLinha(o)));
  L = L.concat(hl.filter(x => !x.rm && !x.dupok && x.r).map(x => ({ ...x.r, fl: x.r.fl || 0 })));
  // 2) só o que a pessoa pode ver
  const U = unificarNomes(L.flatMap(r => [r.sol, r.aut]));
  const meus = new Set((escopo.nomes || []).map(U.canon)), tudo = escopo.papel === "gerente";
  const ve = r => tudo || (escopo.papel === "coordenador" ? meus.has(U.canon(r.aut)) || meus.has(U.canon(r.sol)) : meus.has(U.canon(r.sol)));
  const H = L.filter(ve).map(r => ({ ...r, aut: U.canon(r.aut), sol: U.canon(r.sol) }));
  // 3) alojamentos da equipe (lotação, aluguel, luz e água), já calculados
  const p = montarPainel({ linhas: [], alojamentos, imoveis, escopo, hoje });
  const ids = new Set(p.alojamentos.lista.map(a => (alojamentos.find(x => x.id === a.id) || {}).imv).filter(Boolean));
  const imv = [...imoveis.values()].filter(i => ids.has(i.id)).map(i => ({ ...i, lo: "", end: "", uca: "", ucn: "", ucag: "" }));
  const x = { ...carga, ...codificar(H) };
  x.alim = { ...esvazia(carga.alim || {}), lim: carga.alim && carga.alim.lim, gerado: carga.alim && carga.alim.gerado };
  x.pat = esvazia(carga.pat || {}); x.fc = esvazia(carga.fc || {}); x.ti = esvazia(carga.ti || {});
  x.loc = { ...esvazia(carga.loc || {}), imv, ger: { papel: escopo.papel, nomes: [...meus], alojamentos: p.alojamentos, hoje } };
  return x;
}
