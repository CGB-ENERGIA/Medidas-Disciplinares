// Consulta da auditoria da administração e do histórico de acessos (só o administrador). Somente leitura: as tabelas não aceitam alteração.
//   GET /api/auditoria?acao=usuario.&ator=UUID&alvo=UUID&q=texto&de=AAAA-MM-DD&ate=AAAA-MM-DD&antes=ID&limite=50
//       → { itens: [{ id, em, ator_nome, ator_usuario, acao, alvo_tipo, alvo_id, alvo_nome, antes, depois, detalhe, ip }], mais }
//       acao: prefixo ("usuario.", "perfil.") ou a ação inteira ("usuario.suspender")
//   GET /api/auditoria?tipo=acessos&evento=falhou&usuario=texto&de=…&ate=…&antes=ID → { itens: [{ id, em, usuario, evento, ip, agente }], mais, resumo: { entrou, falhou, … nos últimos 7 dias } }
import { consulta, rota } from "./_lib/db.js";
import { comLogin, ok } from "./_lib/auth.js";

const SO_ADMIN = { admin: true, modulo: null };
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/;

// monta o "where" com parâmetros; as datas valem no horário de Brasília
function filtroComum(q, p, onde, colunaData = "em") {
  const de = q.get("de"), ate = q.get("ate"), antes = q.get("antes");
  if (DIA.test(de || "")) { p.push(de); onde.push(`${colunaData} >= ($${p.length}::date)::timestamp at time zone 'America/Sao_Paulo'`); }
  if (DIA.test(ate || "")) { p.push(ate); onde.push(`${colunaData} < (($${p.length}::date) + 1)::timestamp at time zone 'America/Sao_Paulo'`); }
  if (/^\d{1,18}$/.test(antes || "")) { p.push(antes); onde.push(`id < $${p.length}::bigint`); }
}
const limiteDe = q => Math.min(100, Math.max(10, parseInt(q.get("limite") || "50", 10) || 50));

export const GET = rota(comLogin(async (_req, q) => {
  const lim = limiteDe(q), p = [], onde = ["true"];
  try {
    if (q.get("tipo") === "acessos") {
      filtroComum(q, p, onde);
      const ev = q.get("evento"); if (ev) { p.push(ev); onde.push(`evento = $${p.length}`); }
      const us = (q.get("usuario") || "").trim(); if (us) { p.push("%" + us.replace(/[%_]/g, "") + "%"); onde.push(`usuario ilike $${p.length}`); }
      const linhas = await consulta(`select id::text as id, em, usuario, evento, ip, agente from acessos_log where ${onde.join(" and ")} order by id desc limit ${lim + 1}`, p);
      const resumo = {};
      for (const r of await consulta("select evento, count(*)::int as n from acessos_log where em > now() - interval '7 days' group by evento")) resumo[r.evento] = r.n;
      return ok({ itens: linhas.slice(0, lim), mais: linhas.length > lim, resumo });
    }
    filtroComum(q, p, onde);
    const acao = (q.get("acao") || "").trim(); if (acao) { p.push(acao.endsWith(".") ? acao + "%" : acao); onde.push(`acao like $${p.length}`); }
    const at = q.get("ator"); if (UUID.test(at || "")) { p.push(at); onde.push(`ator_id = $${p.length}::uuid`); }
    const al = q.get("alvo"); if (al) { p.push(al); onde.push(`alvo_id = $${p.length}`); }
    const t = (q.get("q") || "").trim(); if (t) { p.push("%" + t.replace(/[%_]/g, "") + "%"); onde.push(`(ator_nome ilike $${p.length} or ator_usuario ilike $${p.length} or alvo_nome ilike $${p.length} or detalhe ilike $${p.length})`); }
    const linhas = await consulta(`select id::text as id, em, ator_nome, ator_usuario, acao, alvo_tipo, alvo_id, alvo_nome, antes, depois, detalhe, ip
                                     from auditoria where ${onde.join(" and ")} order by id desc limit ${lim + 1}`, p);
    return ok({ itens: linhas.slice(0, lim), mais: linhas.length > lim });
  } catch (e) {
    if (/auditoria|acessos_log/.test(String(e && e.message))) return ok({ itens: [], mais: false, semTabelas: true });
    throw e;
  }
}, SO_ADMIN));
