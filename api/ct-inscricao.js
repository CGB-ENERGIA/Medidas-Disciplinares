// Inscrição pública (sem login): a pessoa abre o link enviado pelo RH, preenche e envia.
//   GET  /api/ct-inscricao?c=CODIGO                 → { titulo, funcao, intro, curr, aceite, campos } (ou erro se encerrado)
//   POST /api/ct-inscricao?c=CODIGO   (JSON)        → { dados, aceite, arquivo?, hp }  grava a inscrição
//   POST /api/ct-inscricao?c=CODIGO&arq=1 (arquivo) → envia o currículo antes do formulário (só se o link pedir arquivo) → { id }
// Dados mínimos (LGPD): só os campos que o link pede; o aceite fica registrado com a data.
import { createHash } from "node:crypto";
import { consulta, rota, ok, erro } from "./_lib/db.js";
import { lerJSON, ipDe } from "./_lib/auth.js";
import { garantirTabelas, camposDoLink, validar, ACEITE, TIPOS_ARQ, limpa, soDig } from "./_lib/insc.js";

const MAX_HORA = 8;            // inscrições por hora vindas do mesmo aparelho/rede
const MAX_ARQ = 3_000_000;     // currículo: até 3 MB (a Vercel aceita 4,5 MB no corpo)
const tentativas = new Map();
const hashIp = req => createHash("sha256").update("ins|" + (ipDe(req) || "?")).digest("hex").slice(0, 24);
const excessoArq = req => {
  const k = hashIp(req), agora = Date.now(), l = (tentativas.get(k) || []).filter(t => agora - t < 600e3);
  l.push(agora); tentativas.set(k, l); if (tentativas.size > 5000) tentativas.clear();
  return l.length > 6;
};
const codigoOk = c => /^[a-z0-9]{5,12}$/.test(c);

async function achar(c) {
  if (!codigoOk(c)) return null;
  await garantirTabelas();
  const [l] = await consulta("select id, dados, ativo from ct_links where id = $1", [c]);
  return l || null;
}
// Situação do link para quem abre a página
function estado(l) {
  const d = l.dados || {}, hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  if (!l.ativo) return "Este link de inscrição foi encerrado.";
  if (d.abre && hoje < d.abre) return "As inscrições ainda não começaram.";
  if (d.encerra && hoje > d.encerra) return "As inscrições deste link foram encerradas.";
  return "";
}

export const GET = rota(async (_req, q) => {
  const l = await achar(q.get("c") || "");
  if (!l) return erro("Link não encontrado. Confira o endereço que o RH enviou.", 404);
  const msg = estado(l);
  if (msg) return erro(msg, 410);
  const d = l.dados;
  return ok({ titulo: d.titulo || "Inscrição", funcao: d.funcao || "", intro: d.intro || "", curr: d.curr || "nao", aceite: ACEITE, campos: camposDoLink(d) });
});

export const POST = rota(async (request, q) => {
  const l = await achar(q.get("c") || "");
  if (!l) return erro("Link não encontrado.", 404);
  const msg = estado(l); if (msg) return erro(msg, 410);
  const link = l.dados;

  if (q.get("arq")) {   // currículo em arquivo
    if (link.curr !== "arquivo") return erro("Este link não recebe currículo em arquivo.", 400);
    if (excessoArq(request)) return erro("Muitos envios seguidos. Espere alguns minutos.", 429);
    const tipo = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!TIPOS_ARQ.has(tipo)) return erro("Envie o currículo em PDF, Word ou foto (JPG ou PNG).", 415);
    const buf = Buffer.from(await request.arrayBuffer());
    if (!buf.length) return erro("Arquivo vazio.", 400);
    if (buf.length > MAX_ARQ) return erro("O arquivo passa de 3 MB. Envie uma versão menor.", 413);
    let nome = "curriculo"; try { nome = decodeURIComponent(request.headers.get("x-nome") || "curriculo"); } catch {}
    const [a] = await consulta("insert into ct_arquivos (nome, tipo, tamanho, conteudo, enviado_por) values ($1, $2, $3, $4, null) returning id",
      [limpa(nome, 150), tipo, buf.length, buf]);
    return ok({ id: a.id }, 201);
  }

  const c = await lerJSON(request); if (!c) return erro("Dados inválidos.", 400);
  if (c.hp) return ok({ recebido: true });                       // campo escondido preenchido: robô, finge que deu certo
  if (c.aceite !== true) return erro("Marque a autorização de uso dos dados para enviar.", 400);
  const v = validar(link, c.dados); if (v.erro) return erro(v.erro, 400);
  const dados = v.dados;
  if (link.curr === "link") {
    const u = limpa(c.dados && c.dados.curriculo_link, 300);
    if (u) { if (!/^https?:\/\/\S+\.\S+/i.test(u)) return erro("Confira o link do currículo (começa com https://).", 400); dados.curriculo_link = u; }
  }
  let arq = null;
  if (link.curr === "arquivo" && c.arquivo) { if (!/^[0-9a-f-]{36}$/.test(c.arquivo)) return erro("Currículo inválido.", 400); arq = c.arquivo; }

  const iph = hashIp(request);
  const [{ n }] = await consulta("select count(*)::int as n from ct_inscricoes where iph = $1 and criado_em > now() - interval '1 hour'", [iph]);
  if (n >= MAX_HORA) return erro("Muitas inscrições enviadas daqui. Tente de novo mais tarde.", 429);
  if (link.limite > 0) {
    const [{ t }] = await consulta("select count(*)::int as t from ct_inscricoes where link_id = $1", [l.id]);
    if (t >= link.limite) return erro("As vagas deste link foram preenchidas. Obrigado pelo interesse.", 410);
  }
  // Já inscrito neste link (mesmo telefone ou mesmo nome e nascimento): não duplica, mas responde como se tivesse recebido
  const tel = soDig(dados.tel);
  const [rep] = await consulta(`select id from ct_inscricoes where link_id = $1 and (
      ($2 <> '' and regexp_replace(coalesce(dados->>'tel',''), '\\D', '', 'g') = $2)
      or ($3 <> '' and upper(dados->>'nome') = $3 and dados->>'nasc' = $4)) limit 1`, [l.id, tel, String(dados.nome || "").toUpperCase(), dados.nasc || ""]);
  if (rep) return ok({ recebido: true, repetido: true });
  dados.nome = String(dados.nome || "").toUpperCase();
  dados.aceite_em = new Date().toISOString();
  await consulta("insert into ct_inscricoes (link_id, dados, arquivo_id, iph) values ($1, $2::jsonb, $3, $4)", [l.id, JSON.stringify(dados), arq, iph]);
  return ok({ recebido: true, obrigado: link.obrigado || "" }, 201);
});
