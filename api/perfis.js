// Perfis de acesso e catálogo de permissões (só o administrador).
//   GET    /api/perfis → { catalogo: { acoes, modulos }, sistema: [...], personalizados: [...] }
//          sistema: os níveis que já existiam (Supervisor, Coordenador, DP, Solicitante...) com o que cada um pode; só leitura
//          personalizados: conjuntos de permissões que SOMAM ao nível que a pessoa já tem em cada módulo
//   POST   /api/perfis { nome, descricao?, permissoes: ["modulo.acao", ...] } → cria
//   PATCH  /api/perfis { chave, nome?, descricao?, permissoes? }              → altera (vale na hora para quem usa o perfil)
//   DELETE /api/perfis { chave }                                              → exclui (só se ninguém usar)
// Regras fixas do sistema (por exemplo, as ações restritas da Vanessa em Contratações) não entram em perfil nenhum.
import { consulta, rota } from "./_lib/db.js";
import { comLogin, lerJSON, ok, erro } from "./_lib/auth.js";
import { auditar } from "./_lib/auditoria.js";
import { ACOES, MODULOS, PERFIS_SISTEMA, permissoesDoPerfilSistema, idValido, idEditavel } from "./_lib/permissoes.js";

const SO_ADMIN = { admin: true, modulo: null };
const ator = u => ({ id: u.id, nome: u.nome, usuario: u.usuario });
const slug = t => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const SEM_TABELA = "O banco ainda não tem as tabelas de perfis. Rode npm run db:schema na pasta do site.";

function lerPermissoes(lista) {
  if (!Array.isArray(lista)) return { erro: "Informe a lista de permissões." };
  const ids = [...new Set(lista.map(String))];
  for (const id of ids) {
    if (!idValido(id)) return { erro: `Permissão desconhecida: ${id}.` };
    if (!idEditavel(id)) return { erro: `A permissão ${id} é uma regra fixa do sistema e não entra em perfil.` };
  }
  return { ids };
}

export const GET = rota(comLogin(async () => {
  const catalogo = { acoes: ACOES.map(([k, nome]) => ({ k, nome })), modulos: MODULOS.map(m => ({ k: m.k, nome: m.nome, acoes: Object.fromEntries(Object.entries(m.acoes).map(([a, d]) => [a, { d: d.d, fixa: d.fixa || null, soTela: !!d.soTela }])) })) };
  const sistema = PERFIS_SISTEMA.map(p => ({ chave: p.chave, nome: p.nome, modulo: p.modulo, descricao: p.descricao, permissoes: permissoesDoPerfilSistema(p) }));
  let personalizados = [], semTabelas = false;
  try {
    personalizados = await consulta(`select p.chave, p.nome, p.descricao, p.permissoes, p.atualizado_em,
                                            (select count(*)::int from usuarios u where u.perfil_acesso = p.chave and u.excluido_em is null) as usuarios
                                       from perfis_acesso p order by p.nome`);
  } catch (e) { semTabelas = true; }
  return ok({ catalogo, sistema, personalizados, semTabelas });
}, SO_ADMIN));

export const POST = rota(comLogin(async (request, _q, eu) => {
  const c = await lerJSON(request); if (!c) return erro("Dados inválidos.", 400);
  const nome = String(c.nome || "").trim().replace(/\s+/g, " "), descricao = String(c.descricao || "").trim().slice(0, 300);
  if (nome.length < 3 || nome.length > 60) return erro("Dê um nome ao perfil (de 3 a 60 caracteres).", 400);
  const p = lerPermissoes(c.permissoes || []); if (p.erro) return erro(p.erro, 400);
  let chave = slug(nome) || "perfil", n = 1;
  try {
    while ((await consulta("select 1 from perfis_acesso where chave = $1", [chave])).length) chave = `${slug(nome) || "perfil"}-${++n}`;
    const [dup] = await consulta("select 1 from perfis_acesso where lower(nome) = lower($1)", [nome]);
    if (dup) return erro(`Já existe um perfil chamado "${nome}".`, 409);
    await consulta("insert into perfis_acesso (chave, nome, descricao, permissoes) values ($1, $2, $3, $4::jsonb)", [chave, nome, descricao || null, JSON.stringify(p.ids)]);
  } catch (e) { if (/perfis_acesso/.test(String(e && e.message))) return erro(SEM_TABELA, 409); throw e; }
  await auditar(request, ator(eu), "perfil.criar", { tipo: "perfil", id: chave, nome }, null, { nome, descricao, permissoes: p.ids });
  return ok({ chave }, 201);
}, SO_ADMIN));

export const PATCH = rota(comLogin(async (request, _q, eu) => {
  const c = await lerJSON(request); if (!c || !c.chave) return erro("Dados inválidos.", 400);
  const [atual] = await consulta("select chave, nome, descricao, permissoes from perfis_acesso where chave = $1", [String(c.chave)]);
  if (!atual) return erro("Perfil não encontrado.", 404);
  const sets = [], p = [atual.chave], set = (col, v, cast = "") => { p.push(v); sets.push(`${col} = $${p.length}${cast}`); };
  const antes = {}, depois = {};
  if (c.nome !== undefined) {
    const nome = String(c.nome).trim().replace(/\s+/g, " ");
    if (nome.length < 3 || nome.length > 60) return erro("Dê um nome ao perfil (de 3 a 60 caracteres).", 400);
    const [dup] = await consulta("select 1 from perfis_acesso where lower(nome) = lower($1) and chave <> $2", [nome, atual.chave]);
    if (dup) return erro(`Já existe um perfil chamado "${nome}".`, 409);
    if (nome !== atual.nome) { set("nome", nome); antes.nome = atual.nome; depois.nome = nome; }
  }
  if (c.descricao !== undefined) { const d = String(c.descricao).trim().slice(0, 300) || null; if (d !== (atual.descricao || null)) { set("descricao", d); antes.descricao = atual.descricao || null; depois.descricao = d; } }
  if (c.permissoes !== undefined) {
    const l = lerPermissoes(c.permissoes); if (l.erro) return erro(l.erro, 400);
    const ant = new Set(atual.permissoes || []), nov = new Set(l.ids);
    const tirou = [...ant].filter(x => !nov.has(x)), pos = [...nov].filter(x => !ant.has(x));
    if (tirou.length || pos.length) { set("permissoes", JSON.stringify(l.ids), "::jsonb"); antes.permissoes_retiradas = tirou; depois.permissoes_incluidas = pos; }
  }
  if (!sets.length) return erro("Nada para alterar.", 400);
  sets.push("atualizado_em = now()");
  await consulta(`update perfis_acesso set ${sets.join(", ")} where chave = $1`, p);
  await auditar(request, ator(eu), "perfil.editar", { tipo: "perfil", id: atual.chave, nome: depois.nome || atual.nome }, antes, depois);
  return ok({ alterado: true });
}, SO_ADMIN));

export const DELETE = rota(comLogin(async (request, _q, eu) => {
  const c = await lerJSON(request); if (!c || !c.chave) return erro("Dados inválidos.", 400);
  const [atual] = await consulta("select chave, nome, permissoes from perfis_acesso where chave = $1", [String(c.chave)]);
  if (!atual) return erro("Perfil não encontrado.", 404);
  const [{ n }] = await consulta("select count(*)::int as n from usuarios where perfil_acesso = $1 and excluido_em is null", [atual.chave]);
  if (n > 0) return erro(`${n} ${n === 1 ? "pessoa usa" : "pessoas usam"} este perfil. Troque o perfil delas antes de excluir.`, 409);
  await consulta("delete from perfis_acesso where chave = $1", [atual.chave]);
  await auditar(request, ator(eu), "perfil.excluir", { tipo: "perfil", id: atual.chave, nome: atual.nome }, { nome: atual.nome, permissoes: atual.permissoes }, null);
  return ok({ excluido: true });
}, SO_ADMIN));
