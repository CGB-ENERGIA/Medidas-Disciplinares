// Grava tipo, seção, situação, admissão e rateio de cada colaborador a partir da aba "Colaboradores" do base-resumo, já convertida em JSON
// (lista de { chapa, nome, funcao, tipo_funcao, secao, situacao, admissao: AAAA-MM-DD, rateio }).
//   node --env-file=.env banco/colaboradores-dados.mjs caminho/colaboradores.json [--aplicar]
// Sem --aplicar só mostra o que mudaria. Atualiza quem já está no banco e acrescenta quem falta; ninguém é desativado nem apagado.
import pg from "pg";
import { readFileSync } from "node:fs";

const [arquivo, ...flags] = process.argv.slice(2), aplicar = flags.includes("--aplicar");
if (!arquivo) { console.error("Informe o JSON de colaboradores."); process.exit(1); }
if (!process.env.DATABASE_URL) { console.error("Falta a DATABASE_URL no arquivo .env."); process.exit(1); }
const lista = JSON.parse(readFileSync(arquivo, "utf8")).filter(x => x.chapa && x.nome);
const SECAO_BASE = { "BACABAL": "BCB", "SANTA INES": "STI", "PRES DUTRA": "PDT", "PEDREIRAS": "PDS", "ITAPECURU": "ITM", "BARRA DO CORDA": "BDC" };
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await db.connect();
  const existentes = new Set((await db.query("select chapa from colaboradores")).rows.map(r => r.chapa));
  const novos = lista.filter(x => !existentes.has(x.chapa)), atualizar = lista.filter(x => existentes.has(x.chapa));
  const naPlanilha = new Set(lista.map(x => x.chapa));
  const fora = [...existentes].filter(c => !naPlanilha.has(c)).length;
  console.log(`Planilha: ${lista.length} · já no banco: ${atualizar.length} · novos: ${novos.length} · no banco e fora da planilha: ${fora} (ficam como estão)`);
  if (!aplicar) { console.log("Nada foi gravado (falta --aplicar)."); process.exit(0); }
  await db.query("begin");
  for (const x of lista) {
    const base = SECAO_BASE[String(x.secao || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().trim()] || null;
    await db.query(`insert into colaboradores (chapa, nome, funcao, tipo_funcao, secao, situacao, admissao, rateio, base, ativo)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, true)
        on conflict (chapa) do update set tipo_funcao = excluded.tipo_funcao, secao = excluded.secao, situacao = excluded.situacao,
          admissao = excluded.admissao, rateio = excluded.rateio, atualizado_em = now()`,
      [x.chapa, x.nome, x.funcao || null, x.tipo_funcao || null, x.secao || null, x.situacao || null, x.admissao || null, x.rateio || null, base]);
  }
  await db.query("commit");
  console.log("Gravado.");
} catch (e) {
  await db.query("rollback").catch(() => {});
  console.error("Erro (nada foi gravado):", e.message);
  process.exitCode = 1;
} finally { await db.end().catch(() => {}); }
