// Controle de Folgas: toda a regra de cálculo num lugar só (função pura, sem banco).
// Status, dias e ação NÃO são gravados: são calculados a cada leitura, então mudam sozinhos com a passagem dos dias.
// Datas sempre "AAAA-MM-DD" (só a data, sem hora). Testes em testes/baixada.test.mjs.

export const PARAM_PADRAO = { ciclo_padrao: 60, folga_padrao: 7, limite_critico: 15, limite_atencao: 30, limite_planejar: 45 };

// Hoje no fuso de São Paulo (um acesso às 23h não vira o dia)
const FMT_SP = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
export const dataRefSP = (agora = new Date()) => FMT_SP.format(agora);

// Contas com datas, sem fuso: número do dia desde 1970
const dia = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const iso = n => new Date(n * 864e5).toISOString().slice(0, 10);
export const somaDias = (s, n) => iso(dia(s) + n);
export const difDias = (a, b) => dia(a) - dia(b);            // a − b, em dias
export const br = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "");
export function dataValida(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + "T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && s >= "1990-01-01" && s <= "2100-12-31" ? s : null;
}

export const STATUS = ["VENCIDO", "CRÍTICO", "ATENÇÃO", "PLANEJAR", "EM DIA", "EM FOLGA", "SEM DADOS", "NÃO CADASTRADO"];
export const PROG_SIT = { SEM: "SEM PROGRAMAÇÃO", VENCIDA: "PROGRAMAÇÃO VENCIDA", NO_PRAZO: "PROGRAMADA NO PRAZO", APOS: "PROGRAMADA APÓS VENCIMENTO" };

// A regra só vale para quem foi cadastrado no controle (decisão do usuário, 04/12/2026). cadastrado: false = só guarda os dados.
export const semRegra = colab => !!colab && colab.cadastrado === false;

// Escala efetiva: a individual, se houver; senão a padrão. Quem não está cadastrado não tem escala.
export function escalaDe(colab, p = PARAM_PADRAO) {
  const c = colab || {};
  if (semRegra(c)) return { ciclo: null, folga: null, individual: false, texto: "—" };
  const individual = c.ciclo_dias != null || c.folga_dias != null;
  const ciclo = c.ciclo_dias ?? p.ciclo_padrao, folga = c.folga_dias ?? p.folga_padrao;
  return { ciclo, folga, individual, texto: `${ciclo} x ${folga} (${individual ? "individual" : "padrão"})` };
}

// Limites de alerta proporcionais ao ciclo do colaborador (iguais aos globais no ciclo padrão)
export function limitesDe(ciclo, p = PARAM_PADRAO) {
  const f = x => (ciclo === p.ciclo_padrao ? x : Math.round(x * ciclo / p.ciclo_padrao));
  return { critico: f(p.limite_critico), atencao: f(p.limite_atencao), planejar: f(p.limite_planejar) };
}

// Retorno que vale para o cálculo: o confirmado; sem ele, o previsto (saída + folga)
// (sem escala, a folga sem retorno conta só o dia da saída ao conferir sobreposição)
export const retornoEfetivo = (h, folga) => h.data_retorno || somaDias(h.data_saida, folga ?? 1);

// Histórico com os campos calculados, em ordem de saída (a mais antiga primeiro)
export function historicoCalculado(historico, colab, p = PARAM_PADRAO) {
  const { ciclo, folga } = escalaDe(colab, p);
  const hs = [...(historico || [])].sort((a, b) => (a.data_saida < b.data_saida ? -1 : a.data_saida > b.data_saida ? 1 : 0));
  let anterior = colab && colab.data_inicio_ciclo ? colab.data_inicio_ciclo : null, primeira = true;
  if (semRegra(colab)) return hs.map(h => ({ ...h, retorno_efetivo: h.data_retorno || null, retorno_confirmado: !!h.data_retorno,
    dias_folga: h.data_retorno ? difDias(h.data_retorno, h.data_saida) : null, dias_trabalhados_antes: null, base_contagem: null, saiu_no_prazo: null, saiu_no_prazo_txt: "—" }));
  return hs.map(h => {
    const ret = retornoEfetivo(h, folga);
    const diasFolga = difDias(ret, h.data_saida);
    const diasAntes = anterior ? difDias(h.data_saida, anterior) : null;
    const noPrazo = diasAntes == null ? null : diasAntes <= ciclo;
    const out = { ...h, retorno_efetivo: ret, retorno_confirmado: !!h.data_retorno, dias_folga: diasFolga,
      dias_trabalhados_antes: diasAntes, base_contagem: primeira ? "inicio" : "retorno", saiu_no_prazo: noPrazo,
      saiu_no_prazo_txt: noPrazo == null ? "—" : noPrazo ? "SIM" : `NÃO (${diasAntes - ciclo} dia(s) de atraso)` };
    anterior = ret; primeira = false;
    return out;
  });
}

// A situação do colaborador na data de referência.
//   colab: { data_inicio_ciclo, ciclo_dias, folga_dias }   historico: [{ data_saida, data_retorno }]
//   programacao: a programação ATIVA ({ data_saida }) ou null   parametros: PARAM_PADRAO   dataRef: "AAAA-MM-DD"
export function calcularSituacaoBaixada(colab, historico, programacao, parametros = PARAM_PADRAO, dataRef = dataRefSP()) {
  const p = { ...PARAM_PADRAO, ...(parametros || {}) };
  if (semRegra(colab)) {
    const u = historicoCalculado(historico, colab, p).pop() || null;
    return { escala: "—", ciclo: null, folga: null, individual: false, limites: null,
      ultima_saida: u ? u.data_saida : null, ultimo_retorno: u ? u.retorno_efetivo : null, ultimo_retorno_confirmado: u ? u.retorno_confirmado : null,
      prog_data: (programacao && programacao.data_saida) || null, prog_retorno: null, status: "NÃO CADASTRADO", inicio_ciclo: null,
      dias_trabalhados: null, progresso: null, vencimento: null, dias_para_vencer: null, prog_sit: null, prog_alerta: false,
      acao: "Sem regra: cadastrar para controlar o vencimento", retorno_pendente: false };
  }
  const esc = escalaDe(colab, p), lim = limitesDe(esc.ciclo, p);
  const hs = historicoCalculado(historico, colab, p);
  // A folga que manda no ciclo atual é a de retorno mais recente (lançamentos fora de ordem são aceitos)
  const ultima = hs.reduce((m, h) => (!m || h.retorno_efetivo > m.retorno_efetivo ? h : m), null);
  const emFolga = hs.find(h => h.data_saida <= dataRef && dataRef < h.retorno_efetivo) || null;
  const inicio = ultima ? ultima.retorno_efetivo : (colab && colab.data_inicio_ciclo) || null;
  const progData = programacao && programacao.data_saida ? programacao.data_saida : null;
  const base = {
    escala: esc.texto, ciclo: esc.ciclo, folga: esc.folga, individual: esc.individual, limites: lim,
    ultima_saida: ultima ? ultima.data_saida : null, ultimo_retorno: ultima ? ultima.retorno_efetivo : null,
    ultimo_retorno_confirmado: ultima ? ultima.retorno_confirmado : null,
    prog_data: progData, prog_retorno: progData ? somaDias(progData, esc.folga) : null
  };
  if (!inicio) return { ...base, status: "SEM DADOS", inicio_ciclo: null, dias_trabalhados: null, progresso: null, vencimento: null,
    dias_para_vencer: null, prog_sit: null, prog_alerta: false, acao: "Preencher início do ciclo" };

  const vencimento = somaDias(inicio, esc.ciclo);
  const diasVencer = difDias(vencimento, dataRef);
  const diasTrab = Math.max(0, difDias(dataRef, inicio));
  let status;
  if (emFolga) status = "EM FOLGA";
  else if (diasVencer < 0) status = "VENCIDO";
  else if (diasVencer <= lim.critico) status = "CRÍTICO";
  else if (diasVencer <= lim.atencao) status = "ATENÇÃO";
  else if (diasVencer <= lim.planejar) status = "PLANEJAR";
  else status = "EM DIA";

  let sit = null;
  if (status !== "EM FOLGA") sit = !progData ? "SEM" : progData < dataRef ? "VENCIDA" : progData <= vencimento ? "NO_PRAZO" : "APOS";
  const alerta = sit === "SEM" && ["ATENÇÃO", "CRÍTICO", "VENCIDO"].includes(status);

  let acao;
  if (status === "EM FOLGA") acao = `Em folga, retorno em ${br(emFolga.retorno_efetivo)}`;
  else if (status === "VENCIDO" && sit === "NO_PRAZO") acao = "Vencido: confirmar saída programada";
  else if (status === "VENCIDO") acao = `Vencido há ${-diasVencer} dia(s): liberar folga imediatamente`;
  else if (sit === "APOS") acao = `Antecipar a programação para até ${br(vencimento)}`;
  else if (sit === "VENCIDA") acao = "Data programada passou: lançar a folga ou reprogramar";
  else if (status === "CRÍTICO" && sit === "SEM") acao = `Programar com urgência (vence em ${diasVencer} dia(s))`;
  else if (status === "CRÍTICO") acao = "Confirmar saída programada";
  else if (status === "ATENÇÃO" && sit === "SEM") acao = "Programar a folga";
  else if (status === "ATENÇÃO") acao = "Acompanhar programação";
  else if (status === "PLANEJAR") acao = "Incluir no planejamento";
  else acao = "Sem ação";

  return { ...base, status, inicio_ciclo: inicio, dias_trabalhados: diasTrab, progresso: diasTrab / esc.ciclo,
    vencimento, dias_para_vencer: diasVencer, prog_sit: sit, prog_alerta: alerta, acao,
    em_folga_retorno: emFolga ? emFolga.retorno_efetivo : null,
    retorno_pendente: !!(ultima && !ultima.retorno_confirmado && ultima.retorno_efetivo <= dataRef) };
}

// Sobreposição: [saída, retorno) de uma folga não pode cruzar outra do mesmo colaborador
export function sobrepoe(nova, outras, folga) {
  const a1 = nova.data_saida, a2 = retornoEfetivo(nova, folga);
  // (só ignora a própria folga quando ela está sendo editada; duas novas, ainda sem id, são folgas diferentes)
  return (outras || []).find(h => (nova.id == null || h.id !== nova.id) && a1 < retornoEfetivo(h, folga) && h.data_saida < a2) || null;
}
