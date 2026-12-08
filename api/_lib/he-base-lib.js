// Regras do cadastro unificado do módulo Horas Extras (tabela he_base), compartilhadas entre a importação da
// planilha (api/he-base.js) e a sincronização com o Gerenciador de Equipes (api/he-sync.js).
import { padronizarBase } from "./bases.js";

export const GRUPOS = ["Alocado", "Indireto", "Não alocado", "Sem vínculo"];
export const TEXTOS = ["nome", "funcao", "tipo_funcao", "secao", "situacao", "rateio", "grpccusto", "tipo_ccusto", "observacao", "afastado", "desligamento",
  "base", "equipe", "tipo_equipe", "funcao_vaga", "vaga", "setor", "supervisor", "coordenador", "subsetor", "funcao_setor",
  "chapa_responsavel", "responsavel", "chapa_chefe", "chefe_imediato", "alocado_por", "alocado_em", "fora_operacao", "justificativa", "justificado_por", "data_justificativa"];
export const VINCULO = ["grupo", "base", "equipe", "tipo_equipe", "funcao_vaga", "vaga", "setor", "supervisor", "coordenador", "subsetor", "funcao_setor", "chapa_responsavel", "responsavel", "chapa_chefe", "chefe_imediato"];
export const EDITAVEIS = ["base", "equipe", "tipo_equipe", "funcao_vaga", "vaga", "setor", "supervisor", "coordenador", "subsetor", "funcao_setor", "responsavel"];

export const txt = (v, n = 200) => { const s = String(v ?? "").trim().slice(0, n); return s || null; };
export const data = v => { const s = txt(v, 10); return s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) ? s : null; };

export function normalizar(r) {
  if (!r || typeof r !== "object") return null;
  const chapa = txt(r.chapa, 20);
  if (!chapa) return null;
  const o = { chapa, grupo: GRUPOS.includes(r.grupo) ? r.grupo : "Sem vínculo", admissao: data(r.admissao) };
  for (const k of TEXTOS) o[k] = txt(r[k]);
  if (o.base) o.base = padronizarBase(o.base);
  o.bruto = r.bruto && typeof r.bruto === "object" && !Array.isArray(r.bruto) ? r.bruto : {};
  return o;
}

export const CAMPOS_COMPARA = ["grupo", "admissao", ...TEXTOS];
export const igual = (a, b) => CAMPOS_COMPARA.every(k => String(a[k] ?? "") === String(b[k] ?? ""));

// ---- Sincronização com o Gerenciador de Equipes
// O motivo de afastamento/desligamento não vem do Gerenciador (só a marca "fora de operação"): estas colunas nunca são lidas nem gravadas
// pela sincronização, e o que já estiver guardado nelas fica como está. A observação do colaborador também não vem: é texto livre do
// Banco de Dados e costuma trazer o motivo ("AFASTADO - ATESTADO"), inclusive dado de saúde.
export const SENSIVEIS = ["afastado", "desligamento", "justificativa", "justificado_por", "data_justificativa", "observacao"];
// colunas que a sincronização lê e grava (o grupo e a admissão entram além dos textos)
export const CAMPOS_SYNC = ["grupo", "admissao", ...TEXTOS.filter(k => !SENSIVEIS.includes(k))];

// Valor comparável de um campo. "Fora de operação" é só uma marca: qualquer texto conta como marcado.
const valor = (o, k) => k === "fora_operacao" ? (o[k] ? "SIM" : "") : String(o[k] ?? "");

// Compara a linha vinda do Gerenciador (x) com a que está em he_base (a): lista dos campos que mudariam
export function mudancas(x, a) {
  return CAMPOS_SYNC.filter(k => valor(x, k) !== valor(a, k)).map(k => ({ campo: k, antes: valor(a, k) || null, depois: valor(x, k) || null }));
}

// Mantém he_cadastro (usado pela análise) a partir de he_base, sem tocar no que foi editado à mão ali
export const SINCRONIZAR = `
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

export const SINCRONIZAR_MANUAL = SINCRONIZAR.replace("where he_cadastro.manual is not true", "")
  .replace("tf = excluded.tf, atualizado_em = now()", "tf = excluded.tf, manual = true, editado_em = now(), editado_por = $2, atualizado_em = now()");

// Quando o vínculo editado à mão é substituído pelo do Gerenciador de Equipes: grava por cima e tira a marca de "editado"
export const SINCRONIZAR_FORCADO = SINCRONIZAR.replace("where he_cadastro.manual is not true", "")
  .replace("tf = excluded.tf, atualizado_em = now()", "tf = excluded.tf, manual = false, atualizado_em = now()");
