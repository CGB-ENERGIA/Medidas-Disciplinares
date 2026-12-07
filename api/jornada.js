// Controle de Jornada (escalas de 42h, Termo Aditivo à CCT 2026): armazém de documentos da tela site/jornada.html.
// A tela guarda empregados, ciclos, feriados, ajustes de dia, batidas e banco de horas em coleções (emps, cic, fer, aj, bh, pt),
// cada uma com documentos em JSON. As regras (folga obrigatória, repousos, interjornada...) rodam na própria tela.
//   GET  /api/jornada?col=emps               → { docs: [{ id, data }] }   (pt aceita &ym=2027-01,2027-02: só esses meses)
//   POST /api/jornada { op, col, id, data }  → op "set" (substitui), "update" (mescla; chave com null é removida) ou "delete"
// Ver: qualquer pessoa com Horas Extras. Gravar: só o nível "gestor" de Horas Extras.
import { consulta, rota } from "./_lib/db.js";
import { comLogin, lerJSON, ok, erro } from "./_lib/auth.js";

const COLS = ["emps", "cic", "fer", "aj", "bh", "pt"];
const LIMITE = 300000;   // bytes de JSON por documento

export const GET = rota(comLogin(async (_req, q) => {
  const col = String(q.get("col") || "");
  if (!COLS.includes(col)) return erro("Coleção inválida.", 400);
  const meses = String(q.get("ym") || "").split(",").filter(m => /^\d{4}-\d{2}$/.test(m)).slice(0, 12);
  const docs = col === "pt" && q.get("ym") !== null
    ? await consulta("select id, data from jornada_docs where col = $1 and ym = any($2::text[]) order by id", [col, meses])
    : await consulta("select id, data from jornada_docs where col = $1 order by id", [col]);
  return ok({ docs });
}, { modulo: "horas", perm: "horas.ver" }));

export const POST = rota(comLogin(async (request, _q, u) => {
  const c = await lerJSON(request);
  if (!c || !["set", "update", "delete"].includes(c.op)) return erro("Operação inválida.", 400);
  if (!COLS.includes(c.col)) return erro("Coleção inválida.", 400);
  const id = String(c.id || "");
  if (!/^[\w.-]{1,80}$/.test(id)) return erro("Identificador inválido.", 400);
  if (c.op === "delete") {
    await consulta("delete from jornada_docs where col = $1 and id = $2", [c.col, id]);
    return ok({ ok: true });
  }
  const dados = c.data;
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) return erro("Envie os dados em JSON.", 400);
  const json = JSON.stringify(dados);
  if (json.length > LIMITE) return erro("Documento grande demais.", 413);
  const ym = c.col === "pt" && typeof dados.ym === "string" && /^\d{4}-\d{2}$/.test(dados.ym) ? dados.ym : null;
  await consulta(`insert into jornada_docs (col, id, ym, data, atualizado_por) values ($1, $2, $3, jsonb_strip_nulls($4::jsonb), $5)
      on conflict (col, id) do update set
        data = ${c.op === "set" ? "excluded.data" : "jornada_merge(jornada_docs.data, $4::jsonb)"},
        ym = coalesce(excluded.ym, jornada_docs.ym), atualizado_por = excluded.atualizado_por, atualizado_em = now()`,
    [c.col, id, ym, json, u.nome]);
  return ok({ ok: true });
}, { modulo: "horas", nivel: ["gestor"], perm: "horas.editar" }));
