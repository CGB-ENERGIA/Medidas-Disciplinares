// Marca quem é o ADMINISTRADOR PRINCIPAL do site (uma pessoa só). Rode uma vez, depois do npm run db:schema:
//   npm run usuario:principal -- --usuario seu.login
// O principal é o único que cria, altera, suspende, desativa ou exclui outros administradores; ninguém altera a conta dele.
// Para passar o cargo a outra pessoa, rode de novo com o login dela (a anterior continua administradora, só deixa de ser a principal).
// Enquanto ninguém estiver marcado, o site funciona como antes (qualquer administrador gerencia administradores).
import pg from "pg";
import { parseArgs } from "node:util";
import { normalizarUsuario } from "../api/_lib/senha.js";

const { values: a } = parseArgs({ options: { usuario: { type: "string" } } });
const usuario = normalizarUsuario(a.usuario);
const falha = m => { console.error("Erro:", m); process.exit(1); };
if (!usuario) falha("Informe --usuario seu.login");
if (!process.env.DATABASE_URL) falha("Falta a DATABASE_URL no arquivo .env.");

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await db.connect();
  const { rows: [u] } = await db.query("select id, nome, admin, ativo from usuarios where usuario = $1 and excluido_em is null", [usuario]);
  if (!u) falha(`Usuário "${usuario}" não encontrado.`);
  if (!u.ativo) falha("Este usuário está desativado.");
  if (!u.admin) falha("Este usuário não é administrador. Marque como administrador na tela Usuários antes.");
  await db.query("begin");
  const { rows: ant } = await db.query("select id, usuario, nome from usuarios where principal and id <> $1", [u.id]);
  await db.query("update usuarios set principal = false where principal and id <> $1", [u.id]);
  await db.query("update usuarios set principal = true where id = $1", [u.id]);
  await db.query(`insert into auditoria (ator_nome, ator_usuario, acao, alvo_tipo, alvo_id, alvo_nome, antes, depois, detalhe)
                  values ('Linha de comando', null, 'admin.principal', 'usuario', $1, $2, $3::jsonb, $4::jsonb, 'Definido por npm run usuario:principal')`,
    [u.id, `${u.nome} (@${usuario})`, JSON.stringify({ principal: ant.map(x => x.usuario) }), JSON.stringify({ principal: usuario })]);
  await db.query("commit");
  console.log(`\n${u.nome} (@${usuario}) agora é o administrador principal.`);
  if (ant.length) console.log(`Antes era: ${ant.map(x => "@" + x.usuario).join(", ")}.`);
  console.log("");
} catch (e) {
  await db.query("rollback").catch(() => {});
  falha(e.message);
} finally {
  await db.end().catch(() => {});
}
