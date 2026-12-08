// Cadastro unificado de colaboradores e filiação do módulo Horas Extras (tabela he_base, vinda do base-resumo).
//   GET  /api/he-base                    → { linhas: [...sem o "bruto"], ultima: {arquivo, quando, usuario} }   (quem vê Horas Extras)
//   GET  /api/he-base?chapa=13795        → { linha }  (com o "bruto": cada coluna original de cada aba)
//   POST { acao: "previa", linhas }      → { novas, alteradas, iguais }    compara com o que está no banco, sem gravar
//   POST { acao: "iniciar", arquivo }    → { carga }
//   POST { acao: "lote", carga, linhas } → { novas, alteradas, iguais, protegidas }   grava (linha editada à mão mantém o vínculo)
//   POST { acao: "concluir", carga }     → { ok }
//   POST { acao: "editar", chapa, campos } · { acao: "adicionar", ... } · { acao: "excluir", chapas }
// Só o nível "gestor" grava. Cada lote também mantém he_cadastro, que alimenta a análise de horas extras.
import { consulta, rota } from "./_lib/db.js";
import { padronizarBase } from "./_lib/bases.js";
import { auditar } from "./_lib/auditoria.js";
import { comLogin, lerJSON, ok, erro } from "./_lib/auth.js";

const GRUPOS = ["Alocado", "Indireto", "Não alocado", "Sem vínculo"];
const TEXTOS = ["nome", "funcao", "tipo_funcao", "secao", "situacao", "rateio", "grpccusto", "tipo_ccusto", "observacao", "afastado", "desligamento",
  "base", "equipe", "tipo_equipe", "funcao_vaga", "vaga", "setor", "supervisor", "coordenador", "subsetor", "funcao_setor",
  "chapa_responsavel", "responsavel", "chapa_chefe", "chefe_imediato", "alocado_por", "alocado_em", "fora_operacao", "justificativa", "justificado_por", "data_justificativa"];
const VINCULO = ["grupo", "base", "equipe", "tipo_equipe", "funcao_vaga", "vaga", "setor", "supervisor", "coordenador", "subsetor", "funcao_setor", "chapa_responsavel", "responsavel", "chapa_chefe", "chefe_imediato"];
const EDITAVEIS = ["base", "equipe", "tipo_equipe", "funcao_vaga", "vaga", "setor", "supervisor", "coordenador", "subsetor", "funcao_setor", "responsavel"];
const txt = (v, n = 200) => { const s = String(v ?? "").trim().slice(0, n); return s || null; };
const data = v => { const s = txt(v, 10); return s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) ? s : null; };
const MAX_LOTE = 400;
const OPCOES_GRAVAR = { modulo: "horas", nivel: ["gestor"], perm: "horas.editar" };

function normalizar(r) {
  if (!r || typeof r !== "object") return null;
  const chapa = txt(r.chapa, 20);
  if (!chapa) return null;
  const o = { chapa, grupo: GRUPOS.includes(r.grupo) ? r.grupo : "Sem vínculo", admissao: data(r.admissao) };
  for (const k of TEXTOS) o[k] = txt(r[k]);
  if (o.base) o.base = padronizarBase(o.base);
  o.bruto = r.bruto && typeof r.bruto === "object" && !Array.isArray(r.bruto) ? r.bruto : {};
  return o;
}
const CAMPOS_COMPARA = ["grupo", "admissao", ...TEXTOS];
const igual = (a, b) => CAMPOS_COMPARA.every(k => String(a[k] ?? "") === String(b[k] ?? ""));

// Mantém he_cadastro (usado pela análise) a partir de he_base, sem tocar no que foi editado à mão ali
const SINCRONIZAR = `
  insert into he_cadastro (chapa, grupo, base, setor, coord, sup, eq, teq, tf)
  select b.chapa, case b.grupo when 'Sem vínculo' then 'Só no cadastro geral' else b.grupo end,
         coalesce(nullif(b.base, ''), '—'), coalesce(nullif(b.setor, ''), '—'),
         case when b.grupo = 'Indireto' then '—' else coalesce(nullif(b.coordenador, ''), '—') end,
         case when b.grupo = 'Indireto' then coalesce(nullif(b.responsavel, ''), '—') else coalesce(nullif(b.supervisor, ''), '—') end,
         coalesce(nullif(b.equipe, ''), '—'), coalesce(nullif(b.tipo_equipe, ''), '—'), coalesce(nullif(b.tipo_funcao, ''), '—')
    from he_base b where b.chapa = any($1::text[])
  on conflict (chapa) do update set grupo = excluded.grupo, base = excluded.base, setor = excluded.setor, coord = excluded.coord,
    sup = excluded.sup, eq = excluded.eq, teq = excluded.teq, tf = excluded.tf, atualizado_em = now()
  where he_cadastro.manual is not true`;

const SINCRONIZAR_MANUAL = SINCRONIZAR.replace("where he_cadastro.manual is not true", "")
  .replace("tf = excluded.tf, atualizado_em = now()", "tf = excluded.tf, manual = true, editado_em = now(), editado_por = $2, atualizado_em = now()");

export const GET = rota(comLogin(async (_req, q) => {
  const chapa = q.get("chapa");
  if (chapa) {
    const [linha] = await consulta("select *, to_char(admissao, 'YYYY-MM-DD') as admissao from he_base where chapa = $1", [chapa]);
    return linha ? ok({ linha }) : erro("Chapa não encontrada.", 404);
  }
  const linhas = await consulta(`select chapa, grupo, nome, funcao, tipo_funcao, secao, situacao, to_char(admissao, 'YYYY-MM-DD') as admissao, rateio, grpccusto, tipo_ccusto,
      observacao, afastado, desligamento, base, equipe, tipo_equipe, funcao_vaga, vaga, setor, supervisor, coordenador, subsetor, funcao_setor,
      chapa_responsavel, responsavel, chapa_chefe, chefe_imediato, alocado_por, alocado_em, fora_operacao, justificativa, justificado_por, data_justificativa, manual
    from he_base order by nome`);
  const [ultima] = await consulta("select arquivo, usuario_nome as usuario, concluida_em as quando, linhas from he_cargas where tipo = 'cadastro' and concluida_em is not null order by id desc limit 1");
  return ok({ linhas, ultima: ultima || null });
}, { modulo: "horas", perm: "horas.ver" }));

export const POST = rota(comLogin(async (request, _q, u) => {
  const c = await lerJSON(request);
  if (!c) return erro("Envie os dados em JSON.", 400);

  if (c.acao === "previa" || c.acao === "lote") {
    const L = (Array.isArray(c.linhas) ? c.linhas : []).map(normalizar).filter(Boolean);
    if (!L.length || L.length > MAX_LOTE) return erro("Envie de 1 a " + MAX_LOTE + " linhas por vez.", 400);
    const antes = new Map((await consulta("select *, to_char(admissao, 'YYYY-MM-DD') as admissao from he_base where chapa = any($1::text[])", [L.map(x => x.chapa)])).map(r => [r.chapa, r]));
    let novas = 0, alteradas = 0, iguais = 0, protegidas = 0;
    const gravar = [];
    for (const x of L) {
      const a = antes.get(x.chapa);
      if (!a) { novas++; gravar.push(x); continue; }
      const y = a.manual ? { ...x, ...Object.fromEntries(VINCULO.map(k => [k, a[k]])) } : x;   // vínculo editado à mão é mantido
      if (a.manual && VINCULO.some(k => String(x[k] ?? "") !== String(a[k] ?? ""))) protegidas++;
      if (igual(y, a) && JSON.stringify(a.bruto) === JSON.stringify(x.bruto)) iguais++; else { alteradas++; gravar.push(y); }
    }
    if (c.acao === "previa") return ok({ novas, alteradas, iguais, protegidas });
    if (!Number.isFinite(Number(c.carga))) return erro("Carga inválida.", 400);
    if (gravar.length) {
      await consulta(`insert into he_base (chapa, grupo, nome, funcao, tipo_funcao, secao, situacao, admissao, rateio, grpccusto, tipo_ccusto, observacao, afastado, desligamento,
          base, equipe, tipo_equipe, funcao_vaga, vaga, setor, supervisor, coordenador, subsetor, funcao_setor, chapa_responsavel, responsavel, chapa_chefe, chefe_imediato,
          alocado_por, alocado_em, fora_operacao, justificativa, justificado_por, data_justificativa, bruto, carga_id)
        select r.chapa, r.grupo, r.nome, r.funcao, r.tipo_funcao, r.secao, r.situacao, r.admissao::date, r.rateio, r.grpccusto, r.tipo_ccusto, r.observacao, r.afastado, r.desligamento,
          r.base, r.equipe, r.tipo_equipe, r.funcao_vaga, r.vaga, r.setor, r.supervisor, r.coordenador, r.subsetor, r.funcao_setor, r.chapa_responsavel, r.responsavel, r.chapa_chefe, r.chefe_imediato,
          r.alocado_por, r.alocado_em, r.fora_operacao, r.justificativa, r.justificado_por, r.data_justificativa, coalesce(r.bruto, '{}'::jsonb), $2::bigint
          from jsonb_to_recordset($1::jsonb) as r(chapa text, grupo text, nome text, funcao text, tipo_funcao text, secao text, situacao text, admissao text, rateio text, grpccusto text, tipo_ccusto text,
            observacao text, afastado text, desligamento text, base text, equipe text, tipo_equipe text, funcao_vaga text, vaga text, setor text, supervisor text, coordenador text, subsetor text,
            funcao_setor text, chapa_responsavel text, responsavel text, chapa_chefe text, chefe_imediato text, alocado_por text, alocado_em text, fora_operacao text, justificativa text,
            justificado_por text, data_justificativa text, bruto jsonb)
        on conflict (chapa) do update set grupo = excluded.grupo, nome = excluded.nome, funcao = excluded.funcao, tipo_funcao = excluded.tipo_funcao, secao = excluded.secao,
          situacao = excluded.situacao, admissao = excluded.admissao, rateio = excluded.rateio, grpccusto = excluded.grpccusto, tipo_ccusto = excluded.tipo_ccusto,
          observacao = excluded.observacao, afastado = excluded.afastado, desligamento = excluded.desligamento, base = excluded.base, equipe = excluded.equipe,
          tipo_equipe = excluded.tipo_equipe, funcao_vaga = excluded.funcao_vaga, vaga = excluded.vaga, setor = excluded.setor, supervisor = excluded.supervisor,
          coordenador = excluded.coordenador, subsetor = excluded.subsetor, funcao_setor = excluded.funcao_setor, chapa_responsavel = excluded.chapa_responsavel,
          responsavel = excluded.responsavel, chapa_chefe = excluded.chapa_chefe, chefe_imediato = excluded.chefe_imediato, alocado_por = excluded.alocado_por,
          alocado_em = excluded.alocado_em, fora_operacao = excluded.fora_operacao, justificativa = excluded.justificativa, justificado_por = excluded.justificado_por,
          data_justificativa = excluded.data_justificativa, bruto = excluded.bruto, carga_id = excluded.carga_id, atualizado_em = now()`,
        [JSON.stringify(gravar), Number(c.carga) || null]);
      await consulta(SINCRONIZAR, [gravar.map(x => x.chapa)]);
    }
    return ok({ novas, alteradas, iguais, protegidas });
  }

  if (c.acao === "iniciar") {
    const [r] = await consulta("insert into he_cargas (tipo, arquivo, usuario_id, usuario_nome) values ('cadastro', $1, $2, $3) returning id", [txt(c.arquivo, 200), u.id, u.nome]);
    return ok({ carga: Number(r.id) });
  }
  if (c.acao === "concluir") {
    const n = k => Math.max(0, Math.min(1e6, Number(c[k]) || 0));
    await consulta("update he_cargas set concluida_em = now(), linhas = $2, novas = $3, alteradas = $4, iguais = $5 where id = $1 and tipo = 'cadastro'", [Number(c.carga), n("linhas"), n("novas"), n("alteradas"), n("iguais")]);
    return ok({ ok: true });
  }

  if (c.acao === "editar") {
    const chapa = txt(c.chapa, 20), campos = c.campos && typeof c.campos === "object" ? c.campos : {};
    if (!chapa) return erro("Informe a chapa.", 400);
    const [antes] = await consulta("select * from he_base where chapa = $1", [chapa]);
    if (!antes) return erro("Chapa não encontrada.", 404);
    const novo = {};
    for (const k of EDITAVEIS) if (k in campos) novo[k] = k === "base" ? txt(padronizarBase(campos[k]), 80) : txt(campos[k], k === "setor" || k === "subsetor" ? 80 : 120);
    // Quem estava sem vínculo passa a Alocado (ganhou equipe) ou Indireto (ganhou responsável ou subsetor)
    const eq = "equipe" in novo ? novo.equipe : antes.equipe, resp = "responsavel" in novo ? novo.responsavel : antes.responsavel, sub = "subsetor" in novo ? novo.subsetor : antes.subsetor;
    if (antes.grupo === "Sem vínculo") novo.grupo = eq ? "Alocado" : (resp || sub) ? "Indireto" : antes.grupo;
    const mudou = Object.keys(novo).filter(k => String(antes[k] ?? "") !== String(novo[k] ?? ""));
    if (!mudou.length) return ok({ ok: true, campos: [] });
    const set = mudou.map((k, i) => `${k} = $${i + 3}`).join(", ");
    await consulta(`update he_base set ${set}, manual = true, editado_em = now(), editado_por = $2, atualizado_em = now() where chapa = $1`, [chapa, u.nome, ...mudou.map(k => novo[k])]);
    await consulta(SINCRONIZAR_MANUAL, [[chapa], u.nome]);
    const pega = o => Object.fromEntries(mudou.map(k => [k, o[k] ?? null]));
    await consulta("insert into he_cadastro_log (chapa, usuario, campos, antes, depois) values ($1, $2, $3, $4::jsonb, $5::jsonb)", [chapa, u.nome, mudou, JSON.stringify(pega(antes)), JSON.stringify(pega(novo))]);
    return ok({ ok: true, campos: mudou, grupo: novo.grupo || antes.grupo });
  }

  if (c.acao === "adicionar") {
    const chapa = txt(c.chapa, 20), nome = txt(c.nome, 120);
    if (!chapa || !/^[\w-]+$/.test(chapa)) return erro("Informe a chapa (letras, números e hífen).", 400);
    if (!nome) return erro("Informe o nome.", 400);
    const tipo = txt(c.tipo_funcao, 10) && String(c.tipo_funcao).toUpperCase();
    if (tipo && !["DIRETO", "INDIRETO"].includes(tipo)) return erro("Tipo deve ser DIRETO ou INDIRETO.", 400);
    const adm = data(c.admissao);
    if (c.admissao && !adm) return erro("Data de admissão inválida.", 400);
    const r = await consulta(`insert into he_base (chapa, grupo, nome, funcao, tipo_funcao, secao, situacao, admissao, rateio, manual, editado_em, editado_por)
        values ($1, 'Sem vínculo', $2, $3, $4, $5, $6, $7, $8, true, now(), $9) on conflict (chapa) do nothing returning chapa`,
      [chapa, nome, txt(c.funcao, 120), tipo, txt(c.secao, 80), txt(c.situacao, 40) || "ATIVO", adm, txt(c.rateio, 40), u.nome]);
    if (!r.length) return erro("Já existe um colaborador com esta chapa.", 409);
    await consulta(SINCRONIZAR, [[chapa]]);
    await auditar(request, u, "he.base.adicionar", { tipo: "colaborador", id: chapa, nome }, null, { chapa, nome, tipo_funcao: tipo });
    return ok({ ok: true });
  }

  if (c.acao === "excluir") {
    const chapas = [...new Set((Array.isArray(c.chapas) ? c.chapas : []).map(x => String(x).trim()).filter(Boolean))].slice(0, 300);
    if (!chapas.length) return erro("Escolha ao menos um colaborador.", 400);
    const r = await consulta("delete from he_base where chapa = any($1::text[]) returning chapa, nome", [chapas]);
    await consulta("delete from he_cadastro where chapa = any($1::text[])", [chapas]);
    for (const x of r) await auditar(request, u, "he.base.excluir", { tipo: "colaborador", id: x.chapa, nome: x.nome });
    return ok({ ok: true, excluidos: r.map(x => x.chapa) });
  }
  return erro("Ação inválida.", 400);
}, OPCOES_GRAVAR));
