// GET /api/ca-gerencial → Painel gerencial (hospedagem e alojamentos) já filtrado para quem pede. Só números e nomes de quem pediu/autorizou:
// nomes de colaboradores hospedados, locadores e moradores não saem daqui.
//   ?de=AAAA-MM&ate=AAAA-MM&b=STI   filtros
//   ?como=coordenador|supervisor &nome=... &equipe=...   "ver como" (só quem vê tudo: administrador e quem tem o Financeiro)
//   ?opcoes=1                        listas de nomes e equipes para escolher (só quem vê tudo)
// Quem vê o quê (decisão do usuário, 04/12/2026): supervisor → o que ele pediu e os moradores da equipe dele;
// coordenador → o que ele autorizou ou pediu e os moradores da equipe dele; gerente → tudo.
// O papel de cada pessoa é escolhido pelo administrador em Usuários (colunas ger_papel, ger_nomes, ger_equipe).
import { consulta, rota } from "./_lib/db.js";
import { comLogin, ok, erro, lerJSON } from "./_lib/auth.js";
import { auditar } from "./_lib/auditoria.js";
import { gunzipSync, gzipSync } from "node:zlib";
import { linhasHospedagem, montarPainel, unificarNomes, normNome, cargaGerencial } from "./_lib/gerencial.js";

// lista do banco: vem como array (Neon) ou como texto {"A","B"} (alguns drivers)
const lista = v => Array.isArray(v) ? v : typeof v === "string" ? v.replace(/^{|}$/g, "").split(",").map(x => x.replace(/^"|"$/g, "").trim()).filter(Boolean) : [];
const PAPEIS = ["supervisor", "coordenador", "gerente"];
const mesOk = s => /^\d{4}-\d{2}$/.test(s || "") ? s : "";
const docs = async col => (await consulta("select dados from ca_docs where colecao = $1", [col])).map(r => { try { const d = typeof r.dados === "string" ? JSON.parse(r.dados) : r.dados; return JSON.parse(d.j); } catch { return null; } }).filter(Boolean);

async function papelDe(u) {
  if (u.admin || u.ca_financeiro) return { papel: "gerente", nomes: [], equipe: "", tudo: true };
  try {
    const [g] = await consulta("select ger_papel, ger_nomes, ger_equipe from usuarios where id = $1", [u.id]);
    if (g && PAPEIS.includes(g.ger_papel)) return { papel: g.ger_papel, nomes: lista(g.ger_nomes), equipe: g.ger_equipe || "", tudo: g.ger_papel === "gerente" };
  } catch { /* banco ainda sem as colunas do painel */ }
  return null;
}

export const GET = rota(comLogin(async (_req, q, u) => {
  const quem = await papelDe(u);
  if (!quem) return erro("Seu acesso não inclui o Painel gerencial. Peça ao administrador.", 403);
  const [c] = await consulta("select conteudo, gerado::text g from ca_carga where area = 'admin'");
  if (!c) return erro("Os dados da Central ainda não foram carregados no banco.", 404);
  const carga = JSON.parse(gunzipSync(c.conteudo));
  const linhas = linhasHospedagem(carga, (await docs("hlan")));

  if (q.get("usuario")) {
    if (!u.admin) return erro("Só o administrador.", 403);
    try { const [g] = await consulta("select ger_papel, ger_nomes, ger_equipe from usuarios where id = $1", [q.get("usuario")]); return ok({ papel: g ? g.ger_papel : null, nomes: g ? lista(g.ger_nomes) : [], equipe: g ? g.ger_equipe : null }); }
    catch { return erro("O banco ainda não tem as colunas do Painel gerencial (npm run db:gerencial).", 409); }
  }
  if (q.get("opcoes")) {
    if (!quem.tudo) return erro("Só quem vê tudo pode ver as listas.", 403);
    const U = unificarNomes(linhas.flatMap(r => [r.sol, r.aut]));
    const conta = k => { const m = new Map(); for (const r of linhas) { const n = U.canon(r[k]); if (n) m.set(n, (m.get(n) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).map(([n, l]) => ({ n, l })); };
    const eq = await consulta(`select e.coordenador, e.supervisor, count(*)::int n from equipes e join colaboradores c using (chapa) where c.ativo group by 1, 2`);
    const agrupa = k => { const m = new Map(); for (const r of eq) if (r[k]) m.set(r[k], (m.get(r[k]) || 0) + r.n); return [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([n, p]) => ({ n, p })); };
    return ok({ autorizadores: conta("aut"), solicitantes: conta("sol"), coordenadores: agrupa("coordenador"), supervisores: agrupa("supervisor"), juntados: U.juntados });
  }

  // "ver como": quem vê tudo pode olhar o painel como um coordenador ou supervisor
  let escopo = { papel: quem.papel, nomes: quem.nomes, chave: quem.equipe };
  const como = q.get("como");
  if (quem.tudo && PAPEIS.includes(como) && como !== "gerente") escopo = { papel: como, nomes: q.getAll("nome").filter(Boolean).slice(0, 10), chave: q.get("equipe") || "" };

  let equipe = null;
  if (escopo.papel !== "gerente") {
    const col = escopo.papel === "coordenador" ? "coordenador" : "supervisor";
    equipe = new Set(escopo.chave ? (await consulta(`select c.nome from equipes e join colaboradores c using (chapa) where c.ativo and e.${col} = $1`, [escopo.chave])).map(r => normNome(r.nome)) : []);
  }

  const imoveis = new Map((carga.loc && carga.loc.imv || []).map(i => [i.id, i]));
  for (const o of await docs("loc_imv")) imoveis.set(o.id, { ...(imoveis.get(o.id) || {}), ...o });
  const alojamentos = (await docs("loc_aloj")).filter(a => !a.del);
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const filtros = { de: mesOk(q.get("de")), ate: mesOk(q.get("ate")), b: /^[A-Z]{3}$/.test(q.get("b") || "") ? q.get("b") : "" };

  const p = montarPainel({ linhas, alojamentos, imoveis, escopo: { papel: escopo.papel, nomes: escopo.nomes, equipe }, filtros, hoje });
  return ok({ ...p, gerado: c.g, hoje, voce: { papel: quem.papel, tudo: quem.tudo, nome: u.nome }, equipe: escopo.chave || null, verComo: quem.tudo && escopo.papel !== "gerente" });
}, { modulo: null }));

// Carga da Central na área "gerencial" (chamada por /api/ca-carga?area=gerencial): mesmas telas do Financeiro, só com a equipe da pessoa
export async function cargaDoPainel(q, u) {
  const quem = await papelDe(u);
  if (!quem) return erro("Seu acesso não inclui o Painel gerencial. Peça ao administrador.", 403);
  const [c] = await consulta("select conteudo from ca_carga where area = 'admin'");
  if (!c) return erro("Os dados da Central ainda não foram carregados no banco.", 404);
  const carga = JSON.parse(gunzipSync(c.conteudo));
  let escopo = { papel: quem.papel, nomes: quem.nomes, chave: quem.equipe };
  const como = q.get("como");
  if (quem.tudo && (como === "coordenador" || como === "supervisor")) escopo = { papel: como, nomes: q.getAll("nome").filter(Boolean).slice(0, 10), chave: q.get("equipe") || "" };
  let equipe = null;
  if (escopo.papel !== "gerente") {
    const col = escopo.papel === "coordenador" ? "coordenador" : "supervisor";
    equipe = new Set(escopo.chave ? (await consulta(`select c.nome from equipes e join colaboradores c using (chapa) where c.ativo and e.${col} = $1`, [escopo.chave])).map(r => normNome(r.nome)) : []);
  }
  const imoveis = new Map((carga.loc && carga.loc.imv || []).map(i => [i.id, i]));
  for (const o of await docs("loc_imv")) imoveis.set(o.id, { ...(imoveis.get(o.id) || {}), ...o });
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const x = cargaGerencial({ carga, hlan: await docs("hlan"), alojamentos: (await docs("loc_aloj")).filter(a => !a.del), imoveis,
    escopo: { papel: escopo.papel, nomes: escopo.nomes, equipe }, hoje });
  const acesso = encodeURIComponent(JSON.stringify({ id: u.id, nome: u.nome, admin: false, area: "gerencial", nivel: "usuario", papel: escopo.papel, tudo: !!quem.tudo, como: quem.tudo && escopo.papel !== "gerente" ? { papel: escopo.papel, equipe: escopo.chave, nomes: escopo.nomes } : null, eqp: false, upd: false }));
  return new Response(gzipSync(JSON.stringify(x)), { headers: { "content-type": "application/json; charset=utf-8", "content-encoding": "gzip", "cache-control": "private, no-store", "x-ca-acesso": acesso } });
}

// PATCH /api/ca-gerencial { id, papel, nomes, equipe } → o administrador escolhe o papel de uma pessoa no Painel gerencial
export const PATCH = rota(comLogin(async (request, _q, eu) => {
  const c = await lerJSON(request); if (!c || !c.id) return erro("Dados inválidos.", 400);
  const papel = c.papel ? String(c.papel) : null;
  if (papel && !PAPEIS.includes(papel)) return erro("Papel inválido.", 400);
  const nomes = papel && papel !== "gerente" ? [...new Set((Array.isArray(c.nomes) ? c.nomes : []).map(normNome).filter(Boolean))].slice(0, 10) : [];
  const equipe = papel && papel !== "gerente" ? String(c.equipe || "").trim().toUpperCase().slice(0, 80) || null : null;
  if (papel && papel !== "gerente" && !nomes.length) return erro("Escolha pelo menos um nome, como aparece nos lançamentos de hospedagem.", 400);
  const [a] = await consulta("select id, nome, usuario, ger_papel, ger_nomes, ger_equipe from usuarios where id = $1 and excluido_em is null", [c.id]);
  if (!a) return erro("Usuário não encontrado.", 404);
  await consulta("update usuarios set ger_papel = $2, ger_nomes = $3, ger_equipe = $4 where id = $1", [a.id, papel, nomes.length ? nomes : null, equipe]);
  await consulta("delete from sessoes where usuario_id = $1", [a.id]);   // o novo acesso vale no próximo login
  await auditar(request, { id: eu.id, nome: eu.nome, usuario: eu.usuario }, "usuario.gerencial", { tipo: "usuario", id: a.id, nome: `${a.nome} (@${a.usuario})` },
    { papel: a.ger_papel, nomes: a.ger_nomes, equipe: a.ger_equipe }, { papel, nomes, equipe });
  return ok({ ok: true, papel, nomes, equipe });
}, { admin: true, modulo: null }));
