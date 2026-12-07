// Colaboradores da base de dados, na aba "Carga da base" de Horas Extras (só nível "gestor").
//   GET  /api/he-colaboradores                                  → { colaboradores: [{ chapa, nome, funcao, tipo_funcao, secao, situacao, admissao, rateio, ativo, base }] } (todos, inclusive inativos)
//   POST { acao: "adicionar", chapa, nome, funcao, tipo_funcao: DIRETO|INDIRETO, secao, situacao, admissao: AAAA-MM-DD, rateio } → { ok }
//   POST { acao: "excluir", chapas: [...] }                      → { ok, excluidos, desativados }
// Quem tem medida, solicitação ou outro registro ligado à chapa não pode sair do banco: nesse caso fica inativo (desativados) e o histórico é preservado.
import { consulta, rota } from "./_lib/db.js";
import { auditar } from "./_lib/auditoria.js";
import { comLogin, lerJSON, ok, erro } from "./_lib/auth.js";

const OPCOES = { modulo: "horas", nivel: ["gestor"], perm: "horas.editar" };
const SECAO_BASE = { "BACABAL": "BCB", "SANTA INES": "STI", "PRES DUTRA": "PDT", "PRESIDENTE DUTRA": "PDT", "PEDREIRAS": "PDS", "ITAPECURU": "ITM", "BARRA DO CORDA": "BDC" };
const txt = (v, n) => String(v ?? "").trim().slice(0, n) || null;
const sem = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().trim();

export const GET = rota(comLogin(async () => {
  const colaboradores = await consulta(`select chapa, nome, funcao, tipo_funcao, secao, situacao, to_char(admissao, 'YYYY-MM-DD') as admissao, rateio, ativo, base
                                          from colaboradores order by nome`);
  return ok({ colaboradores });
}, OPCOES));

export const POST = rota(comLogin(async (request, _q, u) => {
  const c = await lerJSON(request);
  if (!c) return erro("Envie os dados em JSON.", 400);
  if (c.acao === "adicionar") {
    const chapa = txt(c.chapa, 20), nome = txt(c.nome, 120);
    if (!chapa || !/^[\w-]+$/.test(chapa)) return erro("Informe a chapa (letras, números e hífen).", 400);
    if (!nome) return erro("Informe o nome.", 400);
    const tipo = txt(c.tipo_funcao, 10) && String(c.tipo_funcao).toUpperCase();
    if (tipo && !["DIRETO", "INDIRETO"].includes(tipo)) return erro("Tipo deve ser DIRETO ou INDIRETO.", 400);
    const adm = txt(c.admissao, 10);
    if (adm && (!/^\d{4}-\d{2}-\d{2}$/.test(adm) || isNaN(Date.parse(adm)))) return erro("Data de admissão inválida.", 400);
    const secao = txt(c.secao, 80), base = SECAO_BASE[sem(secao)] || null;
    const r = await consulta(`insert into colaboradores (chapa, nome, funcao, tipo_funcao, secao, situacao, admissao, rateio, base, ativo)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, true) on conflict (chapa) do nothing returning chapa`,
      [chapa, nome, txt(c.funcao, 120), tipo, secao, txt(c.situacao, 40) || "ATIVO", adm, txt(c.rateio, 40), base]);
    if (!r.length) return erro("Já existe um colaborador com esta chapa.", 409);
    await auditar(request, u, "colaborador.adicionar", { tipo: "colaborador", id: chapa, nome }, null, { chapa, nome, tipo_funcao: tipo, secao });
    return ok({ ok: true });
  }
  if (c.acao === "excluir") {
    const chapas = [...new Set((Array.isArray(c.chapas) ? c.chapas : []).map(x => String(x).trim()).filter(Boolean))].slice(0, 300);
    if (!chapas.length) return erro("Escolha ao menos um colaborador.", 400);
    const excluidos = [], desativados = [];
    for (const ch of chapas) {
      try {
        const r = await consulta("delete from colaboradores where chapa = $1 returning nome", [ch]);
        if (r.length) { excluidos.push(ch); await auditar(request, u, "colaborador.excluir", { tipo: "colaborador", id: ch, nome: r[0].nome }); }
      } catch (e) {
        if (e && e.code === "23503") {   // tem registros ligados: não sai do banco, fica inativo
          await consulta("update colaboradores set ativo = false, atualizado_em = now() where chapa = $1", [ch]);
          desativados.push(ch);
          await auditar(request, u, "colaborador.desativar", { tipo: "colaborador", id: ch }, null, null, "Exclusão pedida em Carga da base; tem registros ligados");
        } else throw e;
      }
    }
    return ok({ ok: true, excluidos, desativados });
  }
  return erro("Ação inválida.", 400);
}, OPCOES));
