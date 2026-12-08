// Uso:
//   npm run db:testar     → confere a conexão com o Neon
//   npm run db:schema     → cria as tabelas
//   npm run db:importar   → importa os CSVs da pasta dados/
//   npm run db:baixada    → cria só as tabelas do Controle de Baixada (do bloco dele até o fim do schema.sql)
//   npm run db:jornada    → cria só a tabela do Controle de Jornada (o último bloco do schema.sql)
//   npm run db:colabdados → acrescenta as colunas tipo, seção, situação, admissão e rateio em colaboradores
//   npm run db:basehe    → cria a tabela he_base (base-resumo completa, Horas Extras)
//   npm run db:gerencial  → cria só as colunas do Painel gerencial (o último bloco do schema.sql)
// A conexão vem de DATABASE_URL, no arquivo .env (nunca coloque a senha aqui no código).
import pg from "pg";
import { readFileSync } from "node:fs";
import { criarTabelas, importar, contar } from "./importar-core.mjs";

const acao = process.argv[2];
const url = process.env.DATABASE_URL;
if (!url || url.includes("COLE_AQUI")) {
  console.error("Falta a DATABASE_URL no arquivo .env (copie o .env.example para .env e cole a connection string do Neon).");
  process.exit(1);
}

const db = new pg.Client({ connectionString: url });
try {
  await db.connect();
  if (acao === "testar") {
    const { rows } = await db.query("select current_database() as banco, current_user as usuario, version() as versao");
    console.log(`Conectado ao banco "${rows[0].banco}" como ${rows[0].usuario}.`);
    console.log(rows[0].versao.split(",")[0]);
  } else if (acao === "schema") {
    await criarTabelas(db);
    console.log("Tabelas criadas (ou já existiam).");
  } else if (acao === "baixada") {
    const sch = readFileSync(new URL("./schema.sql", import.meta.url), "utf8"), i = sch.indexOf("-- ---------- Controle de Baixada");
    if (i < 0) throw new Error("Bloco do Controle de Baixada não encontrado no schema.sql.");
    await db.query(sch.slice(i));
    console.log("Tabelas do Controle de Baixada criadas (ou já existiam).");
  } else if (acao === "jornada") {
    const sch = readFileSync(new URL("./schema.sql", import.meta.url), "utf8"), i = sch.indexOf("-- ---------- Controle de Jornada");
    if (i < 0) throw new Error("Bloco do Controle de Jornada não encontrado no schema.sql.");
    await db.query(sch.slice(i));
    console.log("Tabela do Controle de Jornada criada (ou já existia).");
  } else if (acao === "colabdados") {
    const sch = readFileSync(new URL("./schema.sql", import.meta.url), "utf8"), i = sch.indexOf("-- ---------- Colaboradores: dados do cadastro");
    if (i < 0) throw new Error("Bloco dos dados de colaboradores não encontrado no schema.sql.");
    await db.query(sch.slice(i));
    console.log("Colunas de colaboradores criadas (ou já existiam).");
  } else if (acao === "basehe") {
    const sch = readFileSync(new URL("./schema.sql", import.meta.url), "utf8"), i = sch.indexOf("-- ---------- Base-resumo completa");
    if (i < 0) throw new Error("Bloco da base-resumo completa não encontrado no schema.sql.");
    await db.query(sch.slice(i));
    console.log("Tabela he_base criada (ou já existia).");
  } else if (acao === "gerencial") {
    const sch = readFileSync(new URL("./schema.sql", import.meta.url), "utf8"), i = sch.indexOf("-- ---------- Painel gerencial");
    if (i < 0) throw new Error("Bloco do Painel gerencial não encontrado no schema.sql.");
    await db.query(sch.slice(i));
    console.log("Colunas do Painel gerencial criadas (ou já existiam).");
  } else if (acao === "importar") {
    console.log("Importando…");
    await importar(db);
    console.log("\nTotal no banco:");
    for (const [t, n] of Object.entries(await contar(db))) console.log(`  ${t.padEnd(22)} ${String(n).padStart(5)}`);
  } else {
    console.error("Ação desconhecida. Use: testar, schema, baixada, jornada, colabdados, basehe, gerencial ou importar.");
    process.exitCode = 1;
  }
} catch (e) {
  console.error("Erro:", e.message);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
