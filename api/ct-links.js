// Links de inscrição (Contratações): quem gera os links e acompanha as inscrições. Só a equipe do Recrutamento (nível "gestor").
//   GET  /api/ct-links                       → { links (com contagens), catalogo, modelos, grupos }
//   GET  /api/ct-links?inscricoes=ID|todas   → { itens } as inscrições (mais novas primeiro)
//   POST { acao:"salvar", link }             → cria ou altera um link
//   POST { acao:"ativo", id, ativo }         → encerra ou reabre
//   POST { acao:"st", ids, st, obs? }        → muda a situação das inscrições (nova, analise, chamado, banco, descartado)
//   POST { acao:"apagar", ids }              → apaga inscrições e currículos (só a Vanessa, como a exclusão de candidatos)
import { randomInt } from "node:crypto";
import { consulta, rota, ok, erro } from "./_lib/db.js";
import { comLogin, lerJSON } from "./_lib/auth.js";
import { CAMPOS, GRUPOS, MODELOS, ACEITE, SITUACOES, limpa, garantirTabelas } from "./_lib/insc.js";

const RESP = "vanessa.oliveira";
const ALF = "abcdefghjkmnpqrstuvwxyz23456789";
const novoCodigo = () => { let s = ""; for (let i = 0; i < 7; i++) s += ALF[randomInt(ALF.length)]; return s; };
const data = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "") ? s : "";
const gestor = u => u.admin || (u.modulos.contratacoes && u.modulos.contratacoes.nivel === "gestor");

function montar(b, antigo) {
  if (!MODELOS[b.modelo]) return { erro: "Escolha o tipo do link." };
  const campos = {};
  for (const [k, v] of Object.entries(b.campos || {})) if (CAMPOS[k] && (v === "o" || v === "p")) campos[k] = v;
  if (!campos.nome) campos.nome = "o";
  if (!campos.tel && !campos.email) return { erro: "Peça pelo menos o telefone ou o e-mail, para o RH conseguir chamar a pessoa." };
  const titulo = limpa(b.titulo, 100); if (!titulo) return { erro: "Dê um título ao link." };
  const curr = ["nao", "link", "arquivo"].includes(b.curr) ? b.curr : "nao";
  const d = { modelo: b.modelo, titulo, funcao: limpa(b.funcao, 100), abre: data(b.abre), encerra: data(b.encerra), campos, curr,
    intro: limpa(b.intro, 600), obrigado: limpa(b.obrigado, 400), msg: limpa(b.msg, 2500), limite: Math.max(0, Math.min(100000, parseInt(b.limite, 10) || 0)),
    tag: MODELOS[b.modelo].tag || "", criado_em: (antigo && antigo.criado_em) || new Date().toISOString(), criado_nome: (antigo && antigo.criado_nome) || "" };
  if (d.abre && d.encerra && d.encerra < d.abre) return { erro: "A data de encerramento é anterior à de abertura." };
  return { d };
}

export const GET = rota(comLogin(async (_req, q, u) => {
  if (!gestor(u)) return erro("Só a equipe do Recrutamento acessa os links de inscrição.", 403);
  await garantirTabelas();
  const ins = q.get("inscricoes");
  if (ins) {
    const itens = await consulta(`select i.id, i.link_id, i.dados, i.st, i.obs, i.arquivo_id, i.criado_em from ct_inscricoes i
       where ($1 = 'todas' or i.link_id = $1) order by i.criado_em desc limit 3000`, [ins]);
    return ok({ itens });
  }
  const links = await consulta(`select l.id, l.dados, l.ativo, l.criado_em,
      (select count(*)::int from ct_inscricoes i where i.link_id = l.id) as total,
      (select count(*)::int from ct_inscricoes i where i.link_id = l.id and i.st = 'nova') as novas
    from ct_links l order by l.criado_em desc`);
  return ok({ links, modelos: MODELOS, catalogo: CAMPOS, grupos: GRUPOS, aceite: ACEITE, podeApagar: String(u.usuario || "").toLowerCase() === RESP });
}, { modulo: "contratacoes", perm: "contratacoes.ver" }));

export const POST = rota(comLogin(async (request, _q, u) => {
  if (!gestor(u)) return erro("Só a equipe do Recrutamento acessa os links de inscrição.", 403);
  const c = await lerJSON(request); if (!c) return erro("Dados inválidos.", 400);
  await garantirTabelas();
  if (c.acao === "salvar") {
    const b = c.link || {};
    let antigo = null;
    if (b.id) { const [l] = await consulta("select dados from ct_links where id = $1", [String(b.id)]); if (!l) return erro("Link não encontrado.", 404); antigo = l.dados; }
    const m = montar(b, antigo); if (m.erro) return erro(m.erro, 400);
    if (antigo) {
      await consulta("update ct_links set dados = $2::jsonb, atualizado_em = now() where id = $1", [b.id, JSON.stringify(m.d)]);
      return ok({ id: b.id });
    }
    m.d.criado_nome = u.nome || "";
    for (let i = 0; i < 6; i++) {
      const id = novoCodigo();
      const r = await consulta("insert into ct_links (id, dados, criado_por) values ($1, $2::jsonb, $3) on conflict do nothing returning id", [id, JSON.stringify(m.d), u.id]);
      if (r.length) return ok({ id }, 201);
    }
    return erro("Não consegui gerar o código do link. Tente de novo.", 500);
  }
  if (c.acao === "ativo") {
    await consulta("update ct_links set ativo = $2, atualizado_em = now() where id = $1", [String(c.id || ""), !!c.ativo]);
    return ok({ ok: true });
  }
  if (c.acao === "st") {
    const ids = (Array.isArray(c.ids) ? c.ids : []).filter(x => /^[0-9a-f-]{36}$/.test(x)).slice(0, 500);
    if (!ids.length || !SITUACOES.includes(c.st)) return erro("Dados inválidos.", 400);
    await consulta("update ct_inscricoes set st = $2, obs = case when $3::text is null then obs else $3 end, atualizado_em = now() where id = any($1::uuid[])", [ids, c.st, c.obs == null ? null : limpa(c.obs, 500)]);
    return ok({ ok: true });
  }
  if (c.acao === "apagar") {
    if (String(u.usuario || "").toLowerCase() !== RESP) return erro("Seu acesso não permite apagar inscrições. Só a Vanessa Oliveira Ventura Mendes pode fazer isso.", 403);
    const ids = (Array.isArray(c.ids) ? c.ids : []).filter(x => /^[0-9a-f-]{36}$/.test(x)).slice(0, 500);
    if (!ids.length) return erro("Dados inválidos.", 400);
    const arq = await consulta("delete from ct_inscricoes where id = any($1::uuid[]) returning arquivo_id", [ids]);
    const fa = arq.map(r => r.arquivo_id).filter(Boolean);
    if (fa.length) await consulta("delete from ct_arquivos where id = any($1::uuid[])", [fa]);
    return ok({ apagadas: ids.length });
  }
  return erro("Ação inválida.", 400);
}, { modulo: "contratacoes", perm: "contratacoes.editar" }));
