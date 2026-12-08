// Controle de Jornada (escalas de 42h, Termo Aditivo à CCT 2026): armazém de documentos da tela site/jornada.html.
// A tela guarda empregados, ciclos, feriados, ajustes de dia, batidas e banco de horas em coleções (emps, cic, fer, aj, bh, pt e tp = escala padrão de cada tipo de equipe),
// cada uma com documentos em JSON. As regras (folga obrigatória, repousos, interjornada...) rodam na própria tela.
//   GET  /api/jornada?col=emps               → { docs: [{ id, data }] }   (pt aceita &ym=2027-01,2027-02: só esses meses)
//   GET  /api/jornada?conferir=1              → { colab: [...] }  cadastro de colaboradores (chapa, nome, base, sexo, ativo, equipe, tipo) para a tela conferir as escalas, mais semv = sem vínculo / não alocados
//   GET  /api/jornada?batidas=2026-11          → { linhas: [[chapa, data, [batidas em minutos]]], chapas: [...], ultimo }  batidas do banco de ponto (he_batidas) de um mês, para a conferência
//   POST /api/jornada { op, col, id, data }  → op "set" (substitui), "update" (mescla; chave com null é removida) ou "delete"
// Ver: qualquer pessoa com Horas Extras. Gravar a escala: qualquer pessoa com Horas Extras (gestor ou usuário, ex.: supervisores) e o administrador. O cadastro de colaboradores (he-base) continua só para gestor e administrador.
import { consulta, rota } from "./_lib/db.js";
import { comLogin, lerJSON, ok, erro } from "./_lib/auth.js";

const COLS = ["emps", "cic", "fer", "aj", "bh", "pt", "tp"];
const LIMITE = 300000;   // bytes de JSON por documento

export const GET = rota(comLogin(async (_req, q) => {
  if (q.get("batidas")) {
    const ym = String(q.get("batidas"));
    if (!/^\d{4}-\d{2}$/.test(ym)) return erro("Mês inválido.", 400);
    const [linhas, chapas, ult] = await Promise.all([
      consulta(`select chapa, to_char(data, 'YYYY-MM-DD') as d, batidas from he_batidas where to_char(data, 'YYYY-MM') = $1 and jsonb_array_length(batidas) > 0 order by chapa, data`, [ym]),
      consulta(`select distinct chapa from he_batidas where to_char(data, 'YYYY-MM') = $1`, [ym]),
      consulta(`select to_char(max(data), 'YYYY-MM-DD') as d from he_batidas`)]);
    return ok({ linhas: linhas.map(r => [r.chapa, r.d, r.batidas]), chapas: chapas.map(r => r.chapa), ultimo: ult[0] ? ult[0].d : null });
  }
  if (q.get("conferir")) {
    // Cadastro unificado de Horas Extras (he_base, vem do Gerenciador de Equipes). Operação entra pela equipe e tipo; administrativos (indiretos) pelo responsável.
    const colab = await consulta(`select b.chapa, b.nome, b.funcao, b.base, b.base as base_nome, null::text as sexo, coalesce(b.desligamento, '') = '' as ativo,
        case when b.grupo = 'Indireto' then coalesce(nullif(b.responsavel, ''), 'SEM RESPONSÁVEL') else b.equipe end as equipe,
        case when b.grupo = 'Indireto' then 'ADMINISTRATIVO' else b.tipo_equipe end as tipo,
        case when b.grupo = 'Indireto' then b.responsavel else b.supervisor end as supervisor, b.coordenador, b.setor, b.grupo, b.situacao
      from he_base b where b.grupo in ('Alocado', 'Indireto') order by b.chapa`);
    // Supervisor/coordenador às vezes chegam abreviados (ex.: "CLIMACO"): troca pelo nome completo quando só um nome completo o contém como palavra
    const norm = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().trim();
    const completos = [...new Set(colab.flatMap(r => [r.supervisor, r.coordenador]).filter(v => v && v.trim().split(/\s+/).length >= 2))];
    const cache = new Map();
    const completa = v => {
      if (!v || v.trim().split(/\s+/).length >= 2) return v;
      if (!cache.has(v)) { const k = norm(v), h = completos.filter(n => norm(n).split(/\s+/).includes(k)); cache.set(v, h.length === 1 ? h[0] : v); }
      return cache.get(v);
    };
    for (const r of colab) { r.supervisor = completa(r.supervisor); r.coordenador = completa(r.coordenador); }
    // Pendências: sem vínculo e não alocados (para vincular a uma equipe ou a um responsável dentro da Jornada)
    const semv = await consulta(`select chapa, nome, funcao, grupo, situacao, tipo_funcao, base, setor from he_base
      where grupo in ('Sem vínculo', 'Não alocado') and coalesce(desligamento, '') = '' order by grupo, nome`);
    return ok({ colab, semv });
  }
  const col = String(q.get("col") || "");
  if (!COLS.includes(col)) return erro("Coleção inválida.", 400);
  const meses = String(q.get("ym") || "").split(",").filter(m => /^\d{4}-\d{2}$/.test(m)).slice(0, 12);
  const porMes = col === "pt" && q.get("ym") !== null;
  const fmt = "YYYYMMDDHH24MISSUS";
  // Versão barata, para a tela só baixar de novo quando algo mudou: quantidade de documentos + última alteração
  if (q.get("ver")) {
    const [v] = porMes
      ? await consulta(`select count(*)::int as n, to_char(max(atualizado_em), '${fmt}') as m from jornada_docs where col = $1 and ym = any($2::text[])`, [col, meses])
      : await consulta(`select count(*)::int as n, to_char(max(atualizado_em), '${fmt}') as m from jornada_docs where col = $1`, [col]);
    return ok({ v: v.n + "|" + (v.m || "") });
  }
  const rows = porMes
    ? await consulta(`select id, data, to_char(atualizado_em, '${fmt}') as m from jornada_docs where col = $1 and ym = any($2::text[]) order by id`, [col, meses])
    : await consulta(`select id, data, to_char(atualizado_em, '${fmt}') as m from jornada_docs where col = $1 order by id`, [col]);
  const ult = rows.reduce((acc, r) => (r.m && r.m > acc ? r.m : acc), "");
  return ok({ docs: rows.map(r => ({ id: r.id, data: r.data })), v: rows.length + "|" + ult });
}, { modulo: "horas", perm: "horas.ver" }));

export const POST = rota(comLogin(async (request, _q, u) => {
  const c = await lerJSON(request);
  if (c && c.op === "setmany" && COLS.includes(c.col) && Array.isArray(c.docs)) {
    // Vários documentos de uma vez (alocação de equipes do cadastro): substitui cada um
    if (c.docs.length > 1000) return erro("Documentos demais de uma vez.", 413);
    const docs = c.docs.filter(d => d && /^[\w.-]{1,80}$/.test(String(d.id)) && d.data && typeof d.data === "object" && !Array.isArray(d.data)).map(d => ({ id: String(d.id), data: d.data }));
    const json = JSON.stringify(docs);
    if (json.length > 3000000) return erro("Documentos grandes demais.", 413);
    if (docs.length) await consulta(`insert into jornada_docs (col, id, data, atualizado_por)
        select $1, x.id, jsonb_strip_nulls(x.data), $3 from jsonb_to_recordset($2::jsonb) as x(id text, data jsonb)
        on conflict (col, id) do update set data = excluded.data, atualizado_por = excluded.atualizado_por, atualizado_em = now()`, [c.col, json, u.nome]);
    return ok({ ok: true, n: docs.length });
  }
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
}, { modulo: "horas", nivel: ["gestor", "usuario"], perm: "horas.editar", adminTambem: true }));
