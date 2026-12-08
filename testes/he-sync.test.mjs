// Regras da sincronização do cadastro de Horas Extras com o Gerenciador de Equipes. Rodar: npm run teste:hesync
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAMPOS_SYNC, SENSIVEIS, VINCULO, mudancas, normalizar } from "../api/_lib/he-base-lib.js";

const feed = (o = {}) => normalizar({ chapa: "100", grupo: "Alocado", nome: "ANA", base: "BACABAL", equipe: "BCB-01", setor: "GOMAN", supervisor: "SUP UM", coordenador: "COORD UM", ...o });
const banco = (o = {}) => ({ ...feed(), admissao: null, manual: false, ...o });

test("linha igual não tem mudança", () => assert.deepEqual(mudancas(feed(), banco()), []));

test("mudança de equipe aparece com antes e depois", () => {
  const m = mudancas(feed({ equipe: "BCB-02" }), banco());
  assert.deepEqual(m, [{ campo: "equipe", antes: "BCB-01", depois: "BCB-02" }]);
});

test("a base chega padronizada (sigla vira nome), então BCB e BACABAL são a mesma", () => {
  assert.deepEqual(mudancas(feed({ base: "BCB" }), banco()), []);
});

test("fora de operação é só uma marca: qualquer texto conta como marcado", () => {
  assert.deepEqual(mudancas(feed({ fora_operacao: "FORA DE OPERAÇÃO" }), banco({ fora_operacao: "AFASTADO" })), []);
  assert.deepEqual(mudancas(feed({ fora_operacao: "FORA DE OPERAÇÃO" }), banco()), [{ campo: "fora_operacao", antes: null, depois: "SIM" }]);
  assert.deepEqual(mudancas(feed(), banco({ fora_operacao: "AFASTADO" })), [{ campo: "fora_operacao", antes: "SIM", depois: null }]);
});

test("o motivo nunca entra na comparação nem na gravação", () => {
  for (const k of SENSIVEIS) assert.ok(!CAMPOS_SYNC.includes(k), k);
  // mesmo que o outro lado mandasse justificativa/datas, a diferença nelas não vira mudança
  const x = feed({ justificativa: "LICENÇA", desligamento: "2026-12-01", afastado: "SIM", data_justificativa: "2026-12-02", justificado_por: "FULANO" });
  assert.deepEqual(mudancas(x, banco()), []);
});

test("quem não está marcado como editado à mão não gera conflito; o conflito é só de vínculo", () => {
  const m = mudancas(feed({ equipe: "BCB-02", nome: "ANA MARIA" }), banco({ manual: true }));
  const campos = m.map(d => d.campo);
  assert.ok(campos.includes("equipe") && campos.includes("nome"));
  assert.ok(m.some(d => VINCULO.includes(d.campo)));                       // equipe é vínculo → conflito
  assert.ok(!mudancas(feed({ nome: "ANA MARIA" }), banco({ manual: true })).some(d => VINCULO.includes(d.campo)));   // só o nome: sem conflito
});

test("chapa em branco é descartada; grupo desconhecido vira Sem vínculo", () => {
  assert.equal(normalizar({ chapa: "" }), null);
  assert.equal(normalizar({ chapa: "1", grupo: "xyz" }).grupo, "Sem vínculo");
});

// Os textos fixos têm acento ("Não alocado", "Sem vínculo"). Se o arquivo for regravado em outra codificação, a comparação com o que vem do
// Gerenciador (UTF-8) deixa de bater e a chapa cairia em "Sem vínculo". Os escapes abaixo não dependem da codificação deste arquivo de teste.
import { GRUPOS } from "../api/_lib/he-base-lib.js";
test("os grupos têm os acentos certos (UTF-8)", () => {
  assert.deepEqual(GRUPOS, ["Alocado", "Indireto", "N\u00e3o alocado", "Sem v\u00ednculo"]);
  assert.equal(normalizar({ chapa: "1", grupo: "N\u00e3o alocado" }).grupo, "N\u00e3o alocado");
});
