// Sincronização do cadastro de Horas Extras (he_base) com o Gerenciador de Equipes. Só de lá para cá: nada daqui volta para lá.
//   POST { acao: "previa" }                          → o que mudaria, sem gravar: { novas, alteradas, ausentes, iguais, total, gerado_em }
//   POST { acao: "aplicar", chapas, decisoes }       → grava só as chapas marcadas na conferência
//        decisoes: { "<chapa>": "sobrescrever" } para quem tem vínculo editado à mão aqui; sem decisão, o vínculo daqui é mantido
//        Quem está aqui e deixou de vir do Gerenciador ("ausentes") é tratado como EXCLUÍDO: se a chapa for marcada em `chapas`, sai de he_base e he_cadastro (como a ação excluir).
// Variáveis de ambiente: GERENCIADOR_URL (endereço do Gerenciador, sem a barra final) e GERENCIADOR_TOKEN (a chave da integração).
// O motivo de afastamento/desligamento não vem do Gerenciador (só a marca "fora de operação"); por isso justificativa, datas e
// afastado/desligamento e a observação do colaborador (texto livre, costuma trazer o motivo) nunca são lidos nem gravados aqui;
// o que já estiver guardado nessas colunas fica como está.
import { consulta, rota } from "./_lib/db.js";
import { auditar } from "./_lib/auditoria.js";
import { comLogin, lerJSON, ok, erro } from "./_lib/auth.js";
import { VINCULO, CAMPOS_SYNC, normalizar, mudancas, SINCRONIZAR, SINCRONIZAR_FORCADO } from "./_lib/he-base-lib.js";

const OPCOES = { modulo: "horas", nivel: ["gestor"], perm: "horas.editar", adminTambem: true };
const ARQUIVO = "Sincronização com o Gerenciador de Equipes";
const LOTE = 300;

async function buscarGerenciador() {
  const url = (process.env.GERENCIADOR_URL || "").replace(/\/+$/, ""), chave = process.env.GERENCIADOR_TOKEN || "";
  if (!url || !chave) { const e = new Error("A sincronização não está configurada: defina GERENCIADOR_URL e GERENCIADOR_TOKEN."); e.status = 503; throw e; }
  let r;
  try { r = await fetch(url + "/api/integracao/base-resumo", { headers: { authorization: "Bearer " + chave }, cache: "no-store", signal: AbortSignal.timeout(25_000) }); }
  catch { const e = new Error("Não consegui falar com o Gerenciador de Equipes. Tente de novo em instantes."); e.status = 502; throw e; }
  if (r.status === 401) { const e = new Error("O Gerenciador de Equipes recusou a chave da integração."); e.status = 502; throw e; }
  if (!r.ok) { const e = new Error("O Gerenciador de Equipes respondeu com erro " + r.status + "."); e.status = 502; throw e; }
  let d; try { d = await r.json(); } catch { d = null; }
  if (!d || !Array.isArray(d.linhas)) { const e = new Error("Resposta inesperada do Gerenciador de Equipes."); e.status = 502; throw e; }
  return { gerado_em: d.gerado_em || null, linhas: d.linhas.map(normalizar).filter(Boolean) };
}

const COLS_LEITURA = ["chapa", "manual", ...CAMPOS_SYNC.filter(k => k !== "admissao")].join(", ") + ", to_char(admissao, 'YYYY-MM-DD') as admissao";
const lerBanco = async () => new Map((await consulta(`select ${COLS_LEITURA} from he_base`)).map(r => [r.chapa, r]));

// Grava (insere ou atualiza) só as colunas da sincronização. "bruto" só entra em quem ainda não existia.
async function gravar(linhas, cargaId, soltarEdicao) {
  if (!linhas.length) return;
  const colunas = CAMPOS_SYNC.filter(k => k !== "admissao");
  const tipos = colunas.map(k => `${k} text`).join(", ");
  const sel = colunas.map(k => `r.${k}`).join(", ");
  const sets = [...colunas, "admissao"].map(k => `${k} = excluded.${k}`).join(", ") + (soltarEdicao ? ", manual = false, editado_por = null, editado_em = null" : "");
  for (let i = 0; i < linhas.length; i += LOTE) {
    await consulta(`insert into he_base (chapa, ${colunas.join(", ")}, admissao, bruto, carga_id)
        select r.chapa, ${sel}, r.admissao::date, coalesce(r.bruto, '{}'::jsonb), $2::bigint
          from jsonb_to_recordset($1::jsonb) as r(chapa text, ${tipos}, admissao text, bruto jsonb)
      on conflict (chapa) do update set ${sets}, carga_id = excluded.carga_id, atualizado_em = now()`,
      [JSON.stringify(linhas.slice(i, i + LOTE)), cargaId]);
  }
}

export const POST = rota(comLogin(async (request, _q, u) => {
  const c = await lerJSON(request);
  if (!c) return erro("Envie os dados em JSON.", 400);
  try {
    if (c.acao === "previa") {
      const feed = await buscarGerenciador(), banco = await lerBanco();
      const novas = [], alteradas = [], vistos = new Set();
      let iguais = 0;
      for (const x of feed.linhas) {
        vistos.add(x.chapa);
        const a = banco.get(x.chapa);
        if (!a) { novas.push({ chapa: x.chapa, nome: x.nome, grupo: x.grupo, base: x.base, equipe: x.equipe }); continue; }
        const m = mudancas(x, a);
        if (!m.length) { iguais++; continue; }
        // vínculo editado à mão aqui e diferente no Gerenciador: o usuário escolhe qual vale
        const conflito = !!a.manual && m.some(d => VINCULO.includes(d.campo));
        alteradas.push({ chapa: x.chapa, nome: x.nome || a.nome, grupo: x.grupo, manual: !!a.manual, conflito, mudancas: m });
      }
      const ausentes = [...banco.values()].filter(a => !vistos.has(a.chapa)).map(a => ({ chapa: a.chapa, nome: a.nome, grupo: a.grupo, manual: !!a.manual }));
      return ok({ gerado_em: feed.gerado_em, total: feed.linhas.length, iguais, novas, alteradas, ausentes });
    }

    if (c.acao === "aplicar") {
      const escolhidas = new Set((Array.isArray(c.chapas) ? c.chapas : []).map(x => String(x).trim()).filter(Boolean));
      if (!escolhidas.size) return erro("Marque ao menos uma mudança para aplicar.", 400);
      const decisoes = c.decisoes && typeof c.decisoes === "object" ? c.decisoes : {};
      const feed = await buscarGerenciador(), banco = await lerBanco();
      const comuns = [], substituir = [], cadastroComum = [], cadastroForcado = [], log = [];
      let novas = 0, alteradas = 0, mantidas = 0;
      for (const x of feed.linhas) {
        if (!escolhidas.has(x.chapa)) continue;
        const a = banco.get(x.chapa);
        if (!a) { comuns.push(x); cadastroComum.push(x.chapa); novas++; continue; }
        const m = mudancas(x, a);
        if (!m.length) continue;
        if (a.manual && m.some(d => VINCULO.includes(d.campo))) {
          if (decisoes[x.chapa] === "sobrescrever") {
            substituir.push(x); cadastroForcado.push(x.chapa); alteradas++;
            const campos = m.filter(d => VINCULO.includes(d.campo)).map(d => d.campo);
            log.push([x.chapa, campos, Object.fromEntries(campos.map(k => [k, a[k] ?? null])), Object.fromEntries(campos.map(k => [k, x[k] ?? null]))]);
          } else {
            // fica com o vínculo daqui; o resto (nome, função, situação…) é atualizado
            comuns.push({ ...x, ...Object.fromEntries(VINCULO.map(k => [k, a[k] ?? null])) }); mantidas++; alteradas++;
          }
        } else { comuns.push(x); cadastroComum.push(x.chapa); alteradas++; }
      }
      const [carga] = await consulta("insert into he_cargas (tipo, arquivo, usuario_id, usuario_nome) values ('cadastro', $1, $2, $3) returning id", [ARQUIVO, u.id, u.nome]);
      await gravar(comuns, Number(carga.id), false);
      await gravar(substituir, Number(carga.id), true);
      if (cadastroComum.length) await consulta(SINCRONIZAR, [cadastroComum]);
      if (cadastroForcado.length) await consulta(SINCRONIZAR_FORCADO, [cadastroForcado]);
      for (const [chapa, campos, antes, depois] of log)
        await consulta("insert into he_cadastro_log (chapa, usuario, campos, antes, depois) values ($1, $2, $3, $4::jsonb, $5::jsonb)", [chapa, u.nome + " (sincronização)", campos, JSON.stringify(antes), JSON.stringify(depois)]);
      // Ausentes do Gerenciador = excluídos. Trava de segurança: se o retorno veio muito menor que o banco (resposta cortada), não exclui ninguém.
      const noFeed = new Set(feed.linhas.map(x => x.chapa));
      const ausentes = [...banco.values()].filter(a => !noFeed.has(a.chapa) && escolhidas.has(a.chapa));
      let excluidas = 0, bloqueadas = 0;
      if (ausentes.length) {
        if (feed.linhas.length < banco.size * 0.5) bloqueadas = ausentes.length;
        else {
          const chapas = ausentes.map(a => a.chapa);
          await consulta("delete from he_base where chapa = any($1::text[])", [chapas]);
          await consulta("delete from he_cadastro where chapa = any($1::text[])", [chapas]);
          for (const a of ausentes) await auditar(request, u, "he.base.excluir", { tipo: "colaborador", id: a.chapa, nome: a.nome }, null, { motivo: "ausente da sincronização com o Gerenciador de Equipes" });
          excluidas = chapas.length;
        }
      }
      const iguais = Math.max(0, feed.linhas.length - novas - alteradas);
      await consulta("update he_cargas set concluida_em = now(), linhas = $2, novas = $3, alteradas = $4, iguais = $5 where id = $1", [Number(carga.id), feed.linhas.length, novas, alteradas, iguais]);
      await auditar(request, u, "he.base.sincronizar", { tipo: "cadastro", id: String(carga.id) }, null, { novas, alteradas, vinculos_mantidos: mantidas, vinculos_substituidos: substituir.length });
      return ok({ ok: true, novas, alteradas, mantidas, substituidas: substituir.length, excluidas, bloqueadas });
    }
    return erro("Ação inválida.", 400);
  } catch (e) {
    if (e && e.status) return erro(e.message, e.status);
    throw e;
  }
}, OPCOES));
