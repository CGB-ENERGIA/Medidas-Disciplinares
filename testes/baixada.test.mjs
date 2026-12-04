// Testes da regra do Controle de Folgas (seção 10 do pedido). Rodar: npm run teste:baixada
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularSituacaoBaixada, historicoCalculado, dataRefSP, somaDias, difDias, sobrepoe, limitesDe, PARAM_PADRAO } from "../api/_lib/baixada.js";

const REF = "2026-12-04";
const ret = r => [{ data_saida: somaDias(r, -7), data_retorno: r }];   // uma folga de 7 dias que voltou em r
const CASOS = [
  ["1", {}, ret("2026-09-30"), null, "2026-11-29", -5, "VENCIDO", "SEM", true, "Vencido há 5 dia(s): liberar folga imediatamente"],
  ["2", {}, ret("2026-10-13"), null, "2026-12-12", 8, "CRÍTICO", "SEM", true, "Programar com urgência (vence em 8 dia(s))"],
  ["3", {}, ret("2026-10-17"), "2026-12-14", "2026-12-16", 12, "CRÍTICO", "NO_PRAZO", false, "Confirmar saída programada"],
  ["4", {}, ret("2026-10-27"), "2026-12-29", "2026-12-26", 22, "ATENÇÃO", "APOS", false, "Antecipar a programação para até 26/12/2026"],
  ["5", {}, ret("2026-11-12"), null, "2027-01-11", 38, "PLANEJAR", "SEM", false, "Incluir no planejamento"],
  ["6", {}, ret("2026-11-29"), null, "2027-01-28", 55, "EM DIA", "SEM", false, "Sem ação"],
  ["7", {}, [{ data_saida: "2026-12-01", data_retorno: "2026-12-08" }], null, "2027-02-06", 64, "EM FOLGA", null, false, "Em folga, retorno em 08/12/2026"],
  ["8", { ciclo_dias: 45, folga_dias: 4 }, [{ data_saida: "2026-10-28", data_retorno: "2026-11-01" }], "2026-12-24", "2026-12-16", 12, "ATENÇÃO", "APOS", false, "Antecipar a programação para até 16/12/2026"],
  ["9", { data_inicio_ciclo: "2026-11-01" }, [], "2026-12-24", "2026-12-31", 27, "ATENÇÃO", "NO_PRAZO", false, "Acompanhar programação"],
];
for (const [n, colab, hist, prog, venc, dias, status, sit, alerta, acao] of CASOS) {
  test(`caso ${n}: ${status}`, () => {
    const r = calcularSituacaoBaixada(colab, hist, prog ? { data_saida: prog } : null, PARAM_PADRAO, REF);
    assert.equal(r.vencimento, venc); assert.equal(r.dias_para_vencer, dias); assert.equal(r.status, status);
    assert.equal(r.prog_sit, sit); assert.equal(r.prog_alerta, alerta); assert.equal(r.acao, acao);
  });
}
test("caso 8: limites proporcionais ao ciclo de 45 (11/23/34) e escala individual", () => {
  assert.deepEqual(limitesDe(45), { critico: 11, atencao: 23, planejar: 34 });
  const r = calcularSituacaoBaixada({ ciclo_dias: 45, folga_dias: 4 }, [], null, PARAM_PADRAO, REF);
  assert.equal(r.escala, "45 x 4 (individual)");
  assert.equal(calcularSituacaoBaixada({}, [], null, PARAM_PADRAO, REF).escala, "60 x 7 (padrão)");
});
test("caso 10: sem histórico e sem início → SEM DADOS", () => {
  const r = calcularSituacaoBaixada({}, [], null, PARAM_PADRAO, REF);
  assert.equal(r.status, "SEM DADOS"); assert.equal(r.vencimento, null); assert.equal(r.acao, "Preencher início do ciclo");
});
test("histórico: 61 dias depois do retorno anterior → NÃO (1 dia(s) de atraso)", () => {
  const h = historicoCalculado([{ data_saida: "2026-07-17", data_retorno: "2026-07-24" }, { data_saida: "2026-09-23", data_retorno: "2026-09-30" }], {});
  assert.equal(h[1].dias_trabalhados_antes, 61); assert.equal(h[1].saiu_no_prazo_txt, "NÃO (1 dia(s) de atraso)");
});
test("histórico: primeira saída 60 dias depois do início do 1º ciclo → SIM", () => {
  const h = historicoCalculado([{ data_saida: "2026-07-17", data_retorno: "2026-07-24" }], { data_inicio_ciclo: "2026-05-18" });
  assert.equal(h[0].dias_trabalhados_antes, 60); assert.equal(h[0].saiu_no_prazo_txt, "SIM");
});
test("progresso passa de 100% quando vencido", () => {
  const r = calcularSituacaoBaixada({}, ret("2026-09-30"), null, PARAM_PADRAO, REF);
  assert.equal(r.dias_trabalhados, 65); assert.ok(r.progresso > 1);
});
test("lançamento fora de ordem: vale o retorno mais recente", () => {
  const r = calcularSituacaoBaixada({}, [{ data_saida: "2026-11-05", data_retorno: "2026-11-12" }, { data_saida: "2026-09-01", data_retorno: "2026-09-08" }], null, PARAM_PADRAO, REF);
  assert.equal(r.inicio_ciclo, "2026-11-12"); assert.equal(r.ultima_saida, "2026-11-05");
});
test("retorno vazio: em folga a partir da saída, usando o retorno previsto", () => {
  const r = calcularSituacaoBaixada({}, [{ data_saida: "2026-12-02", data_retorno: null }], null, PARAM_PADRAO, REF);
  assert.equal(r.status, "EM FOLGA"); assert.equal(r.ultimo_retorno, "2026-12-09"); assert.equal(r.acao, "Em folga, retorno em 09/12/2026");
});
test("programação que já passou → PROGRAMAÇÃO VENCIDA", () => {
  const r = calcularSituacaoBaixada({}, ret("2026-11-12"), { data_saida: "2026-12-01" }, PARAM_PADRAO, REF);
  assert.equal(r.prog_sit, "VENCIDA"); assert.equal(r.acao, "Data programada passou: lançar a folga ou reprogramar");
});
test("virada de mês e de ano", () => {
  assert.equal(somaDias("2026-12-28", 7), "2027-01-04"); assert.equal(somaDias("2027-01-31", 1), "2027-02-01");
  assert.equal(somaDias("2028-02-28", 1), "2028-02-29"); assert.equal(difDias("2027-01-01", "2026-12-31"), 1);
  const r = calcularSituacaoBaixada({}, ret("2026-11-29"), null, PARAM_PADRAO, "2027-01-02");
  assert.equal(r.vencimento, "2027-01-28"); assert.equal(r.dias_para_vencer, 26);
});
test("fuso: 23h em São Paulo não vira o dia", () => {
  assert.equal(dataRefSP(new Date("2026-12-05T02:30:00Z")), "2026-12-04");   // 23h30 de 04/12 em São Paulo
  assert.equal(dataRefSP(new Date("2026-12-05T03:00:00Z")), "2026-12-05");   // meia-noite em São Paulo
  assert.equal(dataRefSP(new Date("2026-12-31T23:59:00-03:00")), "2026-12-31");
});
test("sobreposição de folgas do mesmo colaborador", () => {
  const h = [{ id: 1, data_saida: "2026-11-01", data_retorno: "2026-11-08" }];
  assert.ok(sobrepoe({ data_saida: "2026-11-05", data_retorno: "2026-11-10" }, h, 7));
  assert.equal(sobrepoe({ data_saida: "2026-11-08", data_retorno: "2026-11-15" }, h, 7), null);   // volta num dia, sai no mesmo dia: não cruza
  assert.equal(sobrepoe({ id: 1, data_saida: "2026-11-02", data_retorno: "2026-11-09" }, h, 7), null);   // editando a própria
  assert.ok(sobrepoe({ data_saida: "2026-10-03", data_retorno: "2026-10-10" }, [{ data_saida: "2026-09-29", data_retorno: "2026-10-06" }], 7));   // duas novas (sem id) que se cruzam
});

test("não cadastrado: guarda o histórico, mas a regra não se aplica", () => {
  const r = calcularSituacaoBaixada({ cadastrado: false }, ret("2026-09-30"), null, PARAM_PADRAO, REF);
  assert.equal(r.status, "NÃO CADASTRADO"); assert.equal(r.escala, "—"); assert.equal(r.vencimento, null);
  assert.equal(r.ultimo_retorno, "2026-09-30"); assert.equal(r.prog_alerta, false);
});
test("não cadastrado sem retorno: não inventa data de volta", () => {
  const h = historicoCalculado([{ data_saida: "2026-12-02", data_retorno: null }], { cadastrado: false });
  assert.equal(h[0].retorno_efetivo, null); assert.equal(h[0].dias_folga, null);
});
test("cadastrado sem escala própria: usa o padrão", () => {
  assert.equal(calcularSituacaoBaixada({ cadastrado: true }, [], null, PARAM_PADRAO, REF).escala, "60 x 7 (padrão)");
});
