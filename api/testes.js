// Auditoria e Testes (só o administrador): o registro de cada teste do site e das pendências.
//   GET   /api/testes             → { itens, semTabelas? }. Sem as tabelas no banco, mostra os testes da auditoria só para leitura.
//   GET   /api/testes?id=N        → { historico } (quem mudou o quê; não aceita alteração)
//   POST  /api/testes { item }    → cria
//   POST  /api/testes { acao: "importar" } → grava os testes da auditoria que ainda não estão no banco (não mexe nos que já estão)
//   PATCH /api/testes { id, versao, item } → altera. Se outra pessoa mudou antes, devolve 409.
// Nada é apagado: um teste que deixou de valer fica como "Não se aplica".
import { consulta, rota } from "./_lib/db.js";
import { comLogin, lerJSON, ok, erro } from "./_lib/auth.js";
import { dataReal, hojeBR } from "./_lib/datas.js";
import { INICIAIS, DATA_AUDITORIA, RESPONSAVEL } from "./_lib/testes-iniciais.js";

const SO_ADMIN = { admin: true, modulo: null };
const STATUS = ["aprovado", "reprovado", "pendente", "na"];
const CAMPOS = { modulo: 80, indicador: 160, item: 400, esperado: 1500, obtido: 2000, problema: 2000, correcao: 2000, evidencia: 2000, responsavel: 120 };
const COLS = [...Object.keys(CAMPOS), "status", "data_teste"];
const SELECT = `select id::int as id, codigo, ${COLS.join(", ").replace("data_teste", "data_teste::text as data_teste")}, versao::int as versao, atualizado_em, atualizado_por_nome from testes_itens`;
const semTabela = e => /testes_(itens|log)/.test(String(e && e.message)) && /does not exist/.test(String(e && e.message));
const FALTA = "O banco ainda não tem as tabelas de Auditoria e Testes. Rode npm run db:schema.";

function normalizar(x) {
  if (!x || typeof x !== "object" || Array.isArray(x)) return { e: "Dados inválidos." };
  const v = {};
  for (const [k, n] of Object.entries(CAMPOS)) v[k] = String(x[k] ?? "").trim().slice(0, n);
  v.status = String(x.status || "");
  v.data_teste = x.data_teste ? dataReal(x.data_teste) : null;
  if (!v.modulo) return { e: "Informe o módulo ou a página." };
  if (!v.item) return { e: "Informe o item testado." };
  if (!STATUS.includes(v.status)) return { e: "Escolha a situação do teste." };
  if (x.data_teste && !v.data_teste) return { e: "Data do teste inválida." };
  if (v.data_teste && v.data_teste > hojeBR()) return { e: "A data do teste não pode ser futura." };
  if ((v.status === "aprovado" || v.status === "reprovado") && (!v.responsavel || !v.data_teste)) return { e: "Informe o responsável e a data do teste." };
  if ((v.status === "aprovado" || v.status === "reprovado") && !v.obtido) return { e: "Informe o resultado encontrado: um teste só é concluído com o que foi visto." };
  if (v.status === "reprovado" && !v.problema) return { e: "Descreva o problema encontrado." };
  return { v };
}
const registrar = (u, id, acao, antes, depois) => consulta(
  "insert into testes_log (item_id, usuario_id, usuario_nome, acao, antes, depois) values ($1, $2, $3, $4, $5::jsonb, $6::jsonb)",
  [id, u.id, u.nome, acao, antes ? JSON.stringify(antes) : null, depois ? JSON.stringify(depois) : null]);
const inicial = i => ({ responsavel: RESPONSAVEL, data_teste: i.status === "pendente" ? null : DATA_AUDITORIA, problema: "", correcao: "", evidencia: "", ...i });

export const GET = rota(comLogin(async (_req, q) => {
  try {
    if (q.get("id")) {
      const id = parseInt(q.get("id"), 10); if (!id || id > 2147483647) return erro("id inválido.", 400);
      return ok({ historico: await consulta("select em, usuario_nome, acao, antes, depois from testes_log where item_id = $1 order by id desc limit 100", [id]) });
    }
    const itens = await consulta(SELECT + " order by id"), tem = new Set(itens.map(x => x.codigo));
    return ok({ itens, faltam: INICIAIS.filter(i => !tem.has(i.codigo)).length });
  } catch (e) {
    if (!semTabela(e)) throw e;
    return ok({ itens: INICIAIS.map((i, k) => ({ id: -1 - k, versao: 0, ...inicial(i) })), semTabelas: true, faltam: 0 });
  }
}, SO_ADMIN));

export const POST = rota(comLogin(async (request, _q, u) => {
  const c = await lerJSON(request); if (!c) return erro("Dados inválidos.", 400);
  try {
    if (c.acao === "importar") {
      let n = 0;
      for (const i of INICIAIS) {
        const x = inicial(i);
        const [r] = await consulta(`insert into testes_itens (codigo, ${COLS.join(", ")}, atualizado_por_nome) values ($1, ${COLS.map((_, k) => "$" + (k + 2)).join(", ")}, $${COLS.length + 2})
                                    on conflict (codigo) do nothing returning id::int as id`, [i.codigo, ...COLS.map(k => x[k] ?? (k === "data_teste" ? null : "")), u.nome]);
        if (r) { n++; await registrar(u, r.id, "Importou da auditoria", null, x); }
      }
      return ok({ importados: n });
    }
    const { e, v } = normalizar(c.item); if (e) return erro(e, 400);
    const [r] = await consulta(`insert into testes_itens (${COLS.join(", ")}, atualizado_por_nome) values (${COLS.map((_, k) => "$" + (k + 1)).join(", ")}, $${COLS.length + 1}) returning id::int as id`,
      [...COLS.map(k => v[k]), u.nome]);
    await registrar(u, r.id, "Cadastrou", null, v);
    return ok({ id: r.id }, 201);
  } catch (e) { if (semTabela(e)) return erro(FALTA, 409); throw e; }
}, SO_ADMIN));

export const PATCH = rota(comLogin(async (request, _q, u) => {
  const c = await lerJSON(request); if (!c || !Number.isInteger(c.id) || c.id < 1 || c.id > 2147483647) return erro("Dados inválidos.", 400);
  const { e, v } = normalizar(c.item); if (e) return erro(e, 400);
  try {
    const [a] = await consulta(SELECT + " where id = $1", [c.id]); if (!a) return erro("Teste não encontrado.", 404);
    const mud = COLS.filter(k => (a[k] ?? "") !== (v[k] ?? ""));
    if (!mud.length) return ok({ salvo: true });
    const [r] = await consulta(`update testes_itens set ${COLS.map((k, n) => `${k} = $${n + 3}`).join(", ")}, atualizado_por_nome = $${COLS.length + 3}, atualizado_em = now(), versao = versao + 1
                                 where id = $1 and versao = $2 returning id`, [c.id, Number.isInteger(c.versao) ? c.versao : -1, ...COLS.map(k => v[k]), u.nome]);
    if (!r) return erro("Outra pessoa alterou este teste. Recarregue para ver como ele está agora.", 409);
    await registrar(u, c.id, "Alterou", Object.fromEntries(mud.map(k => [k, a[k]])), Object.fromEntries(mud.map(k => [k, v[k]])));
    return ok({ salvo: true });
  } catch (e) { if (semTabela(e)) return erro(FALTA, 409); throw e; }
}, SO_ADMIN));
