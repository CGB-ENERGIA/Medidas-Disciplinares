// Controle de Baixada (ambiente próprio; quem tem a Gestão Administrativa tem acesso).
//   GET  /api/baixada                → lista com a situação de cada colaborador (calculada agora) + parâmetros + o que a pessoa pode fazer
//        ?inativos=1                 → inclui os colaboradores inativos
//        ?chapa=123                  → ficha: histórico calculado, programações e registro de alterações
//   POST /api/baixada { acao, ... }  → lançamentos (ver ACOES abaixo)
// Quem vê o quê: supervisor = só a equipe dele; coordenador = as equipes dos supervisores dele; DP (RH) e administrador = tudo.
// Quem faz o quê: supervisor e coordenador lançam e programam para a própria equipe; DP e administrador também mudam a escala
// individual, o início do 1º ciclo e importam a planilha; só o administrador muda os parâmetros.
import { consulta, rota } from "./_lib/db.js";
import { comLogin, lerJSON, ok, erro } from "./_lib/auth.js";
import { calcularSituacaoBaixada, historicoCalculado, escalaDe, retornoEfetivo, somaDias, sobrepoe, dataRefSP, dataValida, br, PARAM_PADRAO } from "./_lib/baixada.js";

const norm = s => String(s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().toUpperCase();
const txt = (v, n = 500) => String(v ?? "").trim().slice(0, n);
const DT = c => `to_char(${c}, 'YYYY-MM-DD')`;

// ---------- quem é a pessoa neste módulo e que equipe ela vê
async function escopoDe(u) {
  if (u.admin) return { papel: "admin", onde: "true", p: [] };
  if (u.perfil === "dp") return { papel: "rh", onde: "true", p: [] };
  const col = u.perfil === "coordenador" ? "coordenador" : "supervisor";
  const [v] = await consulta("select chave from bx_vinculo where usuario_id = $1", [u.id]);
  let chave = (v && v.chave) || u.chave_pessoa || null;
  if (!chave) {
    // Sem a chave gravada no usuário: liga pelo nome (o cadastro de equipes usa os primeiros nomes, ex.: "LUIS FILIPE")
    const nome = norm(u.nome);
    const porNome = (await consulta("select chave, nome from gestores")).filter(x => norm(x.nome) === nome);
    if (porNome.length === 1) chave = porNome[0].chave;
    if (!chave) {
      const ks = (await consulta(`select distinct ${col} as k from equipes where ${col} is not null and ${col} <> ''`)).map(x => x.k);
      const casa = ks.filter(k => { const n = norm(k); return n && (nome === n || nome.startsWith(n + " ")); });
      const maior = Math.max(0, ...casa.map(k => norm(k).length)), melhores = casa.filter(k => norm(k).length === maior);
      if (melhores.length === 1) chave = melhores[0];
    }
  }
  return { papel: u.perfil, col, chave, como: v ? "vinculo" : u.chave_pessoa ? "usuario" : chave ? "nome" : null, onde: chave ? `e.${col} = $1` : "false", p: chave ? [chave] : [] };
}
const pode = (esc, o) => ({
  lancar: ["admin", "rh", "supervisor", "coordenador"].includes(esc.papel),
  escala: ["admin", "rh"].includes(esc.papel),
  importar: ["admin", "rh"].includes(esc.papel),
  parametros: esc.papel === "admin",
  ...o
});

async function parametros() {
  const [p] = await consulta("select ciclo_padrao, folga_padrao, limite_critico, limite_atencao, limite_planejar, atualizado_por, atualizado_em from bx_parametros where id = 1");
  if (!p) return { ...PARAM_PADRAO };
  return { ciclo_padrao: +p.ciclo_padrao, folga_padrao: +p.folga_padrao, limite_critico: +p.limite_critico, limite_atencao: +p.limite_atencao,
    limite_planejar: +p.limite_planejar, atualizado_por: p.atualizado_por, atualizado_em: p.atualizado_em };
}

// Colaboradores do escopo, com o que o módulo guarda deles
async function colaboradores(esc, { inativos = false, chapa = null } = {}) {
  const p = [...esc.p], onde = [esc.onde];
  if (!inativos) onde.push("c.ativo");
  if (chapa) { p.push(chapa); onde.push(`c.chapa = $${p.length}`); }
  return consulta(`select c.chapa, c.nome, c.funcao, c.base, c.ativo, e.equipe, e.supervisor, e.coordenador,
                          ${DT("b.data_inicio_ciclo")} as data_inicio_ciclo, b.ciclo_dias, b.folga_dias, b.obs
                     from colaboradores c left join equipes e using (chapa) left join bx_colaborador b using (chapa)
                    where ${onde.join(" and ")} order by c.nome`, p);
}
const numOuNulo = v => (v === null || v === undefined || v === "" ? null : Number(v));
const colabDe = c => ({ data_inicio_ciclo: c.data_inicio_ciclo || null, ciclo_dias: numOuNulo(c.ciclo_dias), folga_dias: numOuNulo(c.folga_dias) });

async function historicos(chapas) {
  if (!chapas.length) return new Map();
  const linhas = await consulta(`select id::text as id, chapa, ${DT("data_saida")} as data_saida, ${DT("data_retorno")} as data_retorno, obs,
        criado_por, criado_em, atualizado_por, atualizado_em from bx_historico where chapa = any($1::text[])`, [chapas]);
  const m = new Map(); for (const h of linhas) { if (!m.has(h.chapa)) m.set(h.chapa, []); m.get(h.chapa).push(h); } return m;
}
async function programacoes(chapas, soAtivas = true) {
  if (!chapas.length) return new Map();
  const linhas = await consulta(`select id::text as id, chapa, ${DT("data_saida")} as data_saida, status, obs, historico_id::text as historico_id,
        criado_por, criado_em, atualizado_por, atualizado_em from bx_programacao where chapa = any($1::text[]) ${soAtivas ? "and status = 'ativa'" : ""}
        order by criado_em desc`, [chapas]);
  const m = new Map(); for (const x of linhas) { if (!m.has(x.chapa)) m.set(x.chapa, []); m.get(x.chapa).push(x); } return m;
}
async function nomesGestores() { return Object.fromEntries((await consulta("select chave, nome from gestores")).map(g => [g.chave, g.nome])); }

const linhaLista = (c, s, prog) => ({
  chapa: c.chapa, nome: c.nome, funcao: c.funcao, base: c.base, equipe: c.equipe, ativo: c.ativo !== false,
  supervisor: c.supervisor || null, coordenador: c.coordenador || null,
  escala: s.escala, individual: s.individual, ciclo: s.ciclo, folga: s.folga,
  ultima_saida: s.ultima_saida, ultimo_retorno: s.ultimo_retorno, ultimo_retorno_confirmado: s.ultimo_retorno_confirmado,
  inicio_ciclo: s.inicio_ciclo, dias_trabalhados: s.dias_trabalhados, progresso: s.progresso, vencimento: s.vencimento,
  dias_para_vencer: s.dias_para_vencer, prog_id: prog ? prog.id : null, prog_data: s.prog_data, prog_retorno: s.prog_retorno,
  status: s.status, prog_sit: s.prog_sit, prog_alerta: s.prog_alerta, acao: s.acao, retorno_pendente: !!s.retorno_pendente
});

export const GET = rota(comLogin(async (_req, q, u) => {
  const esc = await escopoDe(u), par = await parametros(), hoje = dataRefSP();
  const base = { data_ref: hoje, parametros: par, papel: esc.papel, chave: esc.chave || null, pode: pode(esc), gestores: await nomesGestores(),
    sem_equipe: (esc.papel === "supervisor" || esc.papel === "coordenador") && !esc.chave };
  if (q.get("vinculos") === "1") {
    if (esc.papel !== "admin") return erro("Só o administrador liga usuários às equipes.", 403);
    const us = await consulta(`select id, nome, usuario, perfil, chave_pessoa from usuarios where perfil in ('supervisor', 'coordenador') and ativo and excluido_em is null order by nome`);
    const out = [];
    for (const x of us) { const e = await escopoDe({ ...x, admin: false }); out.push({ id: x.id, nome: x.nome, usuario: x.usuario, perfil: x.perfil, chave: e.chave || null, como: e.como }); }
    const chaves = async c => (await consulta(`select ${c} as k, count(*)::int as n from colaboradores c join equipes e using (chapa) where c.ativo and ${c} is not null and ${c} <> '' group by 1 order by 1`));
    return ok({ ...base, usuarios: out, chaves: { supervisor: await chaves("e.supervisor"), coordenador: await chaves("e.coordenador") } });
  }
  const chapa = txt(q.get("chapa"), 20);
  if (chapa) {
    const [c] = await colaboradores(esc, { inativos: true, chapa });
    if (!c) return erro("Colaborador não encontrado ou fora da sua equipe.", 404);
    const hs = (await historicos([chapa])).get(chapa) || [], ps = (await programacoes([chapa], false)).get(chapa) || [];
    const ativa = ps.find(x => x.status === "ativa") || null, col = colabDe(c);
    const s = calcularSituacaoBaixada(col, hs, ativa, par, hoje);
    const log = await consulta(`select em, usuario, acao, alvo_id, antes, depois from bx_log where chapa = $1 order by em desc limit 60`, [chapa]);
    return ok({ ...base, colaborador: { ...linhaLista(c, s, ativa), data_inicio_ciclo: col.data_inicio_ciclo, ciclo_dias: col.ciclo_dias, folga_dias: col.folga_dias, obs: c.obs, limites: s.limites },
      historico: historicoCalculado(hs, col, par).reverse(), programacoes: ps.map(x => ({ ...x, retorno_previsto: somaDias(x.data_saida, s.folga) })), ativa, log });
  }
  const cs = await colaboradores(esc, { inativos: q.get("inativos") === "1" });
  const chapas = cs.map(c => c.chapa), hm = await historicos(chapas), pm = await programacoes(chapas);
  const lista = cs.map(c => { const prog = (pm.get(c.chapa) || [])[0] || null; return linhaLista(c, calcularSituacaoBaixada(colabDe(c), hm.get(c.chapa) || [], prog, par, hoje), prog); });
  return ok({ ...base, lista });
}, { modulo: "medidas", perm: "medidas.ver" }));

// ---------- lançamentos
async function registrar(u, acao, chapa, alvoId, antes, depois) {
  await consulta("insert into bx_log (usuario_id, usuario, acao, chapa, alvo_id, antes, depois) values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)",
    [u.id, u.nome, acao, chapa || null, alvoId == null ? null : String(alvoId), antes ? JSON.stringify(antes) : null, depois ? JSON.stringify(depois) : null]);
}
// Colaborador do escopo (para lançar) com a escala e o histórico
async function alvo(esc, chapa) {
  const [c] = await colaboradores(esc, { inativos: true, chapa: txt(chapa, 20) });
  if (!c) return null;
  return { c, col: colabDe(c), hs: (await historicos([c.chapa])).get(c.chapa) || [] };
}
// Confere uma baixada realizada (nova ou editada). Devolve { erro } ou { aviso }
function conferirBaixada(h, a, par, hoje) {
  if (!h.data_saida) return { erro: "Informe a data de saída (dd/mm/aaaa)." };
  if (h.data_retorno === undefined) return { erro: "Data de retorno inválida." };
  if (h.data_saida > hoje) return { erro: "A saída é futura: use Programar para datas que ainda não chegaram." };
  if (h.data_retorno && h.data_retorno < h.data_saida) return { erro: "O retorno não pode ser antes da saída." };
  const { folga } = escalaDe(a.col, par);
  const cruza = sobrepoe(h, a.hs, folga);
  if (cruza) return { erro: `Cruza com a baixada de ${br(cruza.data_saida)} a ${br(retornoEfetivo(cruza, folga))}. Corrija as datas.` };
  const prev = somaDias(h.data_saida, folga);
  return { aviso: h.data_retorno && h.data_retorno !== prev ? `O retorno informado (${br(h.data_retorno)}) é diferente de saída + ${folga} dias (${br(prev)}). Foi aceito assim.` : null };
}
const dataOuVazio = v => (v === null || v === undefined || v === "" ? null : dataValida(String(v)) || undefined);
const intEscala = v => { if (v === null || v === undefined || v === "") return null; const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 365 ? n : undefined; };

const ACOES = {
  // Registrar uma baixada realizada
  async "historico.criar"(c, u, esc, par, hoje) {
    const a = await alvo(esc, c.chapa); if (!a) return erro("Colaborador não encontrado ou fora da sua equipe.", 404);
    const h = { data_saida: dataValida(c.saida), data_retorno: dataOuVazio(c.retorno) };
    const v = conferirBaixada(h, a, par, hoje); if (v.erro) return erro(v.erro);
    const [n] = await consulta("insert into bx_historico (chapa, data_saida, data_retorno, obs, criado_por) values ($1, $2, $3, $4, $5) returning id::text as id",
      [a.c.chapa, h.data_saida, h.data_retorno, txt(c.obs) || null, u.nome]);
    await registrar(u, "historico.criar", a.c.chapa, n.id, null, { ...h, obs: txt(c.obs) || null });
    return ok({ ok: true, id: n.id, aviso: v.aviso });
  },
  async "historico.editar"(c, u, esc, par, hoje) {
    const [h0] = await consulta(`select id::text as id, chapa, ${DT("data_saida")} as data_saida, ${DT("data_retorno")} as data_retorno, obs from bx_historico where id = $1`, [txt(c.id, 20)]);
    if (!h0) return erro("Baixada não encontrada.", 404);
    const a = await alvo(esc, h0.chapa); if (!a) return erro("Colaborador fora da sua equipe.", 403);
    const h = { id: h0.id, data_saida: dataValida(c.saida), data_retorno: dataOuVazio(c.retorno) };
    const v = conferirBaixada(h, a, par, hoje); if (v.erro) return erro(v.erro);
    const obs = c.obs === undefined ? h0.obs : txt(c.obs) || null;
    await consulta("update bx_historico set data_saida = $2, data_retorno = $3, obs = $4, atualizado_por = $5, atualizado_em = now() where id = $1",
      [h0.id, h.data_saida, h.data_retorno, obs, u.nome]);
    await registrar(u, "historico.editar", h0.chapa, h0.id, { data_saida: h0.data_saida, data_retorno: h0.data_retorno, obs: h0.obs }, { data_saida: h.data_saida, data_retorno: h.data_retorno, obs });
    return ok({ ok: true, aviso: v.aviso });
  },
  async "historico.excluir"(c, u, esc) {
    const [h0] = await consulta(`select id::text as id, chapa, ${DT("data_saida")} as data_saida, ${DT("data_retorno")} as data_retorno, obs from bx_historico where id = $1`, [txt(c.id, 20)]);
    if (!h0) return erro("Baixada não encontrada.", 404);
    if (!(await alvo(esc, h0.chapa))) return erro("Colaborador fora da sua equipe.", 403);
    await consulta("delete from bx_historico where id = $1", [h0.id]);
    await registrar(u, "historico.excluir", h0.chapa, h0.id, h0, null);
    return ok({ ok: true });
  },
  // Programar a saída de um ou de vários colaboradores
  async programar(c, u, esc, par, hoje) {
    const data = dataValida(c.saida); if (!data) return erro("Informe a data de saída programada (dd/mm/aaaa).");
    if (data < hoje) return erro("Não dá para programar uma data que já passou. Se a baixada já aconteceu, lance-a como realizada.");
    const chapas = [...new Set((Array.isArray(c.chapas) ? c.chapas : [c.chapa]).map(x => txt(x, 20)).filter(Boolean))].slice(0, 500);
    if (!chapas.length) return erro("Escolha pelo menos um colaborador.");
    const feitos = [], erros = [];
    for (const ch of chapas) {
      const a = await alvo(esc, ch); if (!a) { erros.push({ chapa: ch, erro: "fora da sua equipe" }); continue; }
      const [n] = await consulta(`insert into bx_programacao (chapa, data_saida, obs, criado_por) values ($1, $2, $3, $4)
          on conflict (chapa) where status = 'ativa' do nothing returning id::text as id`, [a.c.chapa, data, txt(c.obs) || null, u.nome]);
      if (!n) { erros.push({ chapa: ch, nome: a.c.nome, erro: "já tem uma programação ativa (use Reprogramar)" }); continue; }
      await registrar(u, "programacao.criar", a.c.chapa, n.id, null, { data_saida: data, obs: txt(c.obs) || null });
      feitos.push(a.c.chapa);
    }
    return ok({ ok: !erros.length, feitos, erros });
  },
  async reprogramar(c, u, esc, par, hoje) {
    const p0 = await progAtiva(c.id, esc); if (p0.resp) return p0.resp;
    const data = dataValida(c.saida); if (!data) return erro("Informe a nova data de saída (dd/mm/aaaa).");
    if (data < hoje) return erro("Não dá para programar uma data que já passou. Se a baixada já aconteceu, confirme a realização.");
    const obs = c.obs === undefined ? p0.p.obs : txt(c.obs) || null;
    await consulta("update bx_programacao set data_saida = $2, obs = $3, atualizado_por = $4, atualizado_em = now() where id = $1", [p0.p.id, data, obs, u.nome]);
    await registrar(u, "programacao.reprogramar", p0.p.chapa, p0.p.id, { data_saida: p0.p.data_saida, obs: p0.p.obs }, { data_saida: data, obs });
    return ok({ ok: true });
  },
  async cancelar(c, u, esc) {
    const p0 = await progAtiva(c.id, esc); if (p0.resp) return p0.resp;
    const obs = txt(c.motivo) ? txt(`${p0.p.obs ? p0.p.obs + " · " : ""}Cancelada: ${txt(c.motivo)}`) : p0.p.obs;
    await consulta("update bx_programacao set status = 'cancelada', obs = $2, atualizado_por = $3, atualizado_em = now() where id = $1", [p0.p.id, obs, u.nome]);
    await registrar(u, "programacao.cancelar", p0.p.chapa, p0.p.id, { status: "ativa" }, { status: "cancelada", motivo: txt(c.motivo) || null });
    return ok({ ok: true });
  },
  // Confirmar a realização: vira histórico com as datas reais e a programação fica "realizada"
  async confirmar(c, u, esc, par, hoje) {
    const p0 = await progAtiva(c.id, esc); if (p0.resp) return p0.resp;
    const a = await alvo(esc, p0.p.chapa);
    const h = { data_saida: dataValida(c.saida || p0.p.data_saida), data_retorno: dataOuVazio(c.retorno) };
    const v = conferirBaixada(h, a, par, hoje); if (v.erro) return erro(v.erro);
    const [n] = await consulta(`with h as (
          insert into bx_historico (chapa, data_saida, data_retorno, obs, criado_por)
          select $2, $3, $4, $5, $6 where exists (select 1 from bx_programacao where id = $1 and status = 'ativa') returning id)
        update bx_programacao set status = 'realizada', historico_id = (select id from h), atualizado_por = $6, atualizado_em = now()
         where id = $1 and status = 'ativa' and exists (select 1 from h) returning historico_id::text as id`,
      [p0.p.id, p0.p.chapa, h.data_saida, h.data_retorno, txt(c.obs) || p0.p.obs || null, u.nome]);
    if (!n) return erro("A programação mudou enquanto você confirmava. Atualize a tela.", 409);
    await registrar(u, "programacao.confirmar", p0.p.chapa, p0.p.id, { status: "ativa", data_programada: p0.p.data_saida }, { status: "realizada", historico_id: n.id, ...h });
    return ok({ ok: true, historico_id: n.id, aviso: v.aviso });
  },
  // Escala individual, início do 1º ciclo e observação (DP e administrador)
  async escala(c, u, esc) {
    if (!pode(esc).escala) return erro("Só o DP (RH) e o administrador mudam a escala e o início do ciclo.", 403);
    const a = await alvo(esc, c.chapa); if (!a) return erro("Colaborador não encontrado.", 404);
    const ciclo = intEscala(c.ciclo), folga = intEscala(c.folga), ini = dataOuVazio(c.inicio);
    if (ciclo === undefined || folga === undefined) return erro("Ciclo e folga individuais: número inteiro de 1 a 365 (vazio volta para o padrão).");
    if (ini === undefined) return erro("Data de início do 1º ciclo inválida.");
    const obs = c.obs === undefined ? a.c.obs : txt(c.obs) || null;
    const antes = { data_inicio_ciclo: a.col.data_inicio_ciclo, ciclo_dias: a.col.ciclo_dias, folga_dias: a.col.folga_dias, obs: a.c.obs || null };
    const depois = { data_inicio_ciclo: ini, ciclo_dias: ciclo, folga_dias: folga, obs };
    if (JSON.stringify(antes) === JSON.stringify(depois)) return ok({ ok: true, mudou: false });
    await consulta(`insert into bx_colaborador (chapa, data_inicio_ciclo, ciclo_dias, folga_dias, obs, atualizado_por) values ($1, $2, $3, $4, $5, $6)
        on conflict (chapa) do update set data_inicio_ciclo = excluded.data_inicio_ciclo, ciclo_dias = excluded.ciclo_dias, folga_dias = excluded.folga_dias,
          obs = excluded.obs, atualizado_por = excluded.atualizado_por, atualizado_em = now()`, [a.c.chapa, ini, ciclo, folga, obs, u.nome]);
    await registrar(u, "escala", a.c.chapa, null, antes, depois);
    return ok({ ok: true, mudou: true });
  },
  async parametros(c, u, esc) {
    if (!pode(esc).parametros) return erro("Só o administrador muda os parâmetros.", 403);
    const k = ["ciclo_padrao", "folga_padrao", "limite_critico", "limite_atencao", "limite_planejar"], v = {};
    for (const x of k) { const n = Number(c[x]); if (!Number.isInteger(n) || n < (x.startsWith("limite") ? 0 : 1) || n > 365) return erro("Os valores devem ser números inteiros de 1 a 365 (limites a partir de 0)."); v[x] = n; }
    if (!(v.limite_critico <= v.limite_atencao && v.limite_atencao <= v.limite_planejar)) return erro("Os limites devem seguir a ordem: crítico ≤ atenção ≤ planejar.");
    const antes = await parametros();
    await consulta(`update bx_parametros set ciclo_padrao = $1, folga_padrao = $2, limite_critico = $3, limite_atencao = $4, limite_planejar = $5,
        atualizado_por = $6, atualizado_em = now() where id = 1`, [...k.map(x => v[x]), u.nome]);
    await registrar(u, "parametros", null, null, Object.fromEntries(k.map(x => [x, antes[x]])), v);
    return ok({ ok: true });
  },
  // Ligação de um supervisor/coordenador à chave dele no cadastro de equipes (só o administrador). chave vazia = tira a ligação.
  async vinculo(c, u, esc) {
    if (esc.papel !== "admin") return erro("Só o administrador liga usuários às equipes.", 403);
    const [x] = await consulta("select id, nome, perfil from usuarios where id::text = $1 and perfil in ('supervisor', 'coordenador') and excluido_em is null", [txt(c.usuario_id, 60)]);
    if (!x) return erro("Usuário não encontrado (precisa ser supervisor ou coordenador na Gestão Administrativa).", 404);
    const chave = txt(c.chave, 120), col = x.perfil === "coordenador" ? "coordenador" : "supervisor";
    const [antes] = await consulta("select chave from bx_vinculo where usuario_id = $1", [x.id]);
    if (chave) {
      const [existe] = await consulta(`select 1 from equipes where ${col} = $1 limit 1`, [chave]);
      if (!existe) return erro(`"${chave}" não é ${col} no cadastro de equipes.`);
      await consulta(`insert into bx_vinculo (usuario_id, chave, por) values ($1, $2, $3)
          on conflict (usuario_id) do update set chave = excluded.chave, por = excluded.por, em = now()`, [x.id, chave, u.nome]);
    } else await consulta("delete from bx_vinculo where usuario_id = $1", [x.id]);
    await registrar(u, "vinculo", null, x.id, { usuario: x.nome, chave: antes ? antes.chave : null }, { usuario: x.nome, chave: chave || null });
    return ok({ ok: true });
  },
  // Importação inicial (planilha lida no navegador). gravar: false = só a prévia; true = grava as linhas sem erro.
  async importar(c, u, esc, par, hoje) {
    if (!pode(esc).importar) return erro("Só o DP (RH) e o administrador importam a planilha.", 403);
    const COL = (Array.isArray(c.colaboradores) ? c.colaboradores : []).slice(0, 5000), HIS = (Array.isArray(c.historico) ? c.historico : []).slice(0, 20000);
    const chapas = [...new Set([...COL, ...HIS].map(r => txt(r.matricula, 20)).filter(Boolean))];
    const cad = new Map((chapas.length ? await consulta(`select c.chapa, c.nome, e.supervisor, e.coordenador, c.base, ${DT("b.data_inicio_ciclo")} as data_inicio_ciclo, b.ciclo_dias, b.folga_dias
        from colaboradores c left join equipes e using (chapa) left join bx_colaborador b using (chapa) where c.chapa = any($1::text[])`, [chapas]) : []).map(x => [x.chapa, x]));
    const hm = await historicos(chapas);
    const rc = [], rh = [];
    // Colaboradores: só o que o módulo guarda (início, ciclo, folga). Nome, supervisor, coordenador e base vêm do cadastro do sistema.
    const novaEscala = new Map();
    COL.forEach((r, i) => {
      const linha = r.linha || i + 2, ch = txt(r.matricula, 20), x = cad.get(ch), avisos = [];
      if (!ch) return rc.push({ linha, erro: "sem matrícula" });
      if (!x) return rc.push({ linha, matricula: ch, nome: txt(r.nome, 80), erro: "matrícula não encontrada no cadastro de colaboradores" });
      const ini = dataOuVazio(r.inicio), ciclo = intEscala(r.ciclo), folga = intEscala(r.folga);
      if (ini === undefined) return rc.push({ linha, matricula: ch, nome: x.nome, erro: "início do 1º ciclo inválido" });
      if (ciclo === undefined || folga === undefined) return rc.push({ linha, matricula: ch, nome: x.nome, erro: "ciclo/folga devem ser inteiros de 1 a 365" });
      if (r.nome && norm(r.nome) !== norm(x.nome)) avisos.push(`nome na planilha "${txt(r.nome, 60)}" ≠ cadastro "${x.nome}"`);
      if (r.supervisor && x.supervisor && !norm(r.supervisor).startsWith(norm(x.supervisor)) && !norm(x.supervisor).startsWith(norm(r.supervisor))) avisos.push(`supervisor na planilha "${txt(r.supervisor, 60)}", no sistema "${x.supervisor}" (vale o do sistema)`);
      const col = { data_inicio_ciclo: ini ?? x.data_inicio_ciclo ?? null, ciclo_dias: ciclo, folga_dias: folga };
      novaEscala.set(ch, col);
      rc.push({ linha, matricula: ch, nome: x.nome, ok: true, inicio: col.data_inicio_ciclo, escala: escalaDe(col, par).texto, aviso: avisos.join(" · ") || null });
    });
    // Histórico: confere datas, sobreposição com o que já está no banco e dentro da própria planilha
    const noArquivo = new Map();
    HIS.forEach((r, i) => {
      const linha = r.linha || i + 2, ch = txt(r.matricula, 20), x = cad.get(ch);
      if (!ch) return rh.push({ linha, erro: "sem matrícula" });
      if (!x) return rh.push({ linha, matricula: ch, erro: "matrícula não encontrada no cadastro de colaboradores" });
      const h = { data_saida: dataValida(String(r.saida || "")), data_retorno: dataOuVazio(r.retorno), obs: txt(r.obs) || null };
      if (!h.data_saida) return rh.push({ linha, matricula: ch, nome: x.nome, erro: "data de saída inválida" });
      if (h.data_retorno === undefined) return rh.push({ linha, matricula: ch, nome: x.nome, erro: "data de retorno inválida" });
      if (h.data_retorno && h.data_retorno < h.data_saida) return rh.push({ linha, matricula: ch, nome: x.nome, erro: "retorno antes da saída" });
      if (h.data_saida > hoje) return rh.push({ linha, matricula: ch, nome: x.nome, erro: "saída futura (use Programar)" });
      const col = novaEscala.get(ch) || colabDe(x), { folga } = escalaDe(col, par);
      const ja = (hm.get(ch) || []).find(o => o.data_saida === h.data_saida);
      if (ja) return rh.push({ linha, matricula: ch, nome: x.nome, ignorada: true, erro: `já lançada (saída ${br(h.data_saida)})` });
      const cruza = sobrepoe(h, [...(hm.get(ch) || []), ...(noArquivo.get(ch) || [])], folga);
      if (cruza) return rh.push({ linha, matricula: ch, nome: x.nome, erro: `cruza com a baixada de ${br(cruza.data_saida)}` });
      if (!noArquivo.has(ch)) noArquivo.set(ch, []); noArquivo.get(ch).push(h);
      const prev = somaDias(h.data_saida, folga);
      rh.push({ linha, matricula: ch, nome: x.nome, ok: true, saida: h.data_saida, retorno: h.data_retorno, _h: h,
        aviso: h.data_retorno && h.data_retorno !== prev ? `retorno diferente de saída + ${folga} dias (${br(prev)})` : null });
    });
    const resumo = { colaboradores: { ok: rc.filter(r => r.ok).length, erros: rc.filter(r => !r.ok).length },
      historico: { ok: rh.filter(r => r.ok).length, erros: rh.filter(r => !r.ok && !r.ignorada).length, ignoradas: rh.filter(r => r.ignorada).length } };
    if (c.gravar) {
      for (const [ch, col] of novaEscala) {
        await consulta(`insert into bx_colaborador (chapa, data_inicio_ciclo, ciclo_dias, folga_dias, atualizado_por) values ($1, $2, $3, $4, $5)
            on conflict (chapa) do update set data_inicio_ciclo = excluded.data_inicio_ciclo, ciclo_dias = excluded.ciclo_dias, folga_dias = excluded.folga_dias,
              atualizado_por = excluded.atualizado_por, atualizado_em = now()`, [ch, col.data_inicio_ciclo, col.ciclo_dias, col.folga_dias, u.nome]);
      }
      const hok = rh.filter(r => r.ok);
      for (let i = 0; i < hok.length; i += 200) {
        const lote = hok.slice(i, i + 200), p = [];
        const vals = lote.map(r => { p.push(r.matricula, r._h.data_saida, r._h.data_retorno, r._h.obs, u.nome); const k = p.length; return `($${k - 4}, $${k - 3}::date, $${k - 2}::date, $${k - 1}, $${k})`; });
        await consulta(`insert into bx_historico (chapa, data_saida, data_retorno, obs, criado_por) values ${vals.join(", ")}`, p);
      }
      await registrar(u, "importacao", null, null, null, { arquivo: txt(c.arquivo, 120) || null, ...resumo });
    }
    rh.forEach(r => delete r._h);
    return ok({ gravado: !!c.gravar, resumo, colaboradores: rc, historico: rh });
  }
};
async function progAtiva(id, esc) {
  const [p] = await consulta(`select id::text as id, chapa, ${DT("data_saida")} as data_saida, status, obs from bx_programacao where id = $1`, [txt(id, 20)]);
  if (!p) return { resp: erro("Programação não encontrada.", 404) };
  if (p.status !== "ativa") return { resp: erro(`Esta programação já está ${p.status}.`, 409) };
  const [c] = await colaboradores(esc, { inativos: true, chapa: p.chapa });
  if (!c) return { resp: erro("Colaborador fora da sua equipe.", 403) };
  return { p };
}

export const POST = rota(comLogin(async (request, _q, u) => {
  const c = await lerJSON(request);
  if (!c || typeof c.acao !== "string" || !Object.hasOwn(ACOES, c.acao)) return erro("Ação inválida.");
  const esc = await escopoDe(u);
  if (!pode(esc).lancar) return erro("Seu perfil não lança no Controle de Baixada.", 403);
  return ACOES[c.acao](c, u, esc, await parametros(), dataRefSP());
}, { modulo: "medidas", perm: "medidas.ver" }));
