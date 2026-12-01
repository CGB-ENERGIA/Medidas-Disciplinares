// Links de inscrição (Contratações): catálogo de campos, modelos e validação.
// Uma só fonte para a página pública (site/inscricao.html), para a tela de quem gera os links e para o servidor.
// LGPD: CPF, RG, nome dos pais, naturalidade e raça/cor ficam no grupo "Dados para admissão" e NÃO vêm marcados em nenhum modelo.
import { consulta } from "./db.js";

export const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];
const SN = ["Sim", "Não"];
const ESCOLAR = ["Ensino fundamental incompleto", "Ensino fundamental completo", "Cursando o ensino médio", "Ensino médio completo", "Ensino técnico", "Cursando o ensino superior", "Ensino superior completo", "Pós-graduação"];

// t: texto | longo | data | tel | email | cpf | lista | simnao   ·   g: grupo na tela   ·   sens: dado sensível
export const CAMPOS = {
  nome:   { r: "Nome completo", t: "texto", g: "Pessoa", max: 120, palavras: 2 },
  nasc:   { r: "Data de nascimento", t: "data", g: "Pessoa" },
  tel:    { r: "Telefone / WhatsApp (com DDD)", t: "tel", g: "Pessoa" },
  email:  { r: "E-mail", t: "email", g: "Pessoa" },
  cidade: { r: "Cidade onde mora", t: "texto", g: "Pessoa", max: 80 },
  uf:     { r: "Estado", t: "lista", g: "Pessoa", o: UFS },
  pcd:    { r: "É pessoa com deficiência (PCD)?", t: "simnao", g: "Pessoa" },
  pcd_tipo: { r: "Tipo de deficiência", t: "lista", g: "Pessoa", o: ["Física", "Auditiva", "Visual", "Intelectual", "Psicossocial", "Múltipla", "Reabilitado (INSS)"] },
  escolaridade: { r: "Escolaridade", t: "lista", g: "Formação", o: ESCOLAR },
  curso:  { r: "Curso ou área de formação", t: "texto", g: "Formação", max: 100 },
  inst:   { r: "Instituição de ensino", t: "texto", g: "Formação", max: 100 },
  cnh:    { r: "CNH (categoria)", t: "lista", g: "Formação", o: ["Não possuo", "A", "B", "AB", "C", "D", "E", "AC", "AD", "AE"] },
  area:   { r: "Área de interesse profissional", t: "lista", g: "Interesse", o: ["Eletricista", "Linha viva", "Motorista e operador", "Administrativo", "Almoxarifado e logística", "Apoio operacional", "Liderança e técnico", "Poda e roçada", "Estágio", "Outra"] },
  funcao: { r: "Cargo ou função desejada", t: "texto", g: "Interesse", max: 100 },
  nivel:  { r: "Nível profissional", t: "lista", g: "Interesse", o: ["Ajudante / auxiliar", "Operacional", "Técnico", "Administrativo", "Liderança", "Superior"] },
  horario:{ r: "Disponibilidade de horários", t: "lista", g: "Interesse", o: ["Matutino", "Vespertino", "Matutino e vespertino", "Diurno"] },
  outras_cid: { r: "Tem disponibilidade para trabalhar em outras cidades?", t: "simnao", g: "Interesse" },
  quais_cid:  { r: "Para quais cidades?", t: "texto", g: "Interesse", max: 160 },
  pretensao:  { r: "Pretensão salarial", t: "texto", g: "Interesse", max: 40 },
  exp:    { r: "Tem experiência profissional na área desejada?", t: "simnao", g: "Experiência" },
  tempo:  { r: "Tempo de experiência na área", t: "lista", g: "Experiência", o: ["Menos de 1 ano", "1 a 2 anos", "3 a 5 anos", "Mais de 5 anos"] },
  ultima: { r: "Última empresa em que trabalhou", t: "texto", g: "Experiência", max: 100 },
  atividade: { r: "Principal atividade que exercia", t: "texto", g: "Experiência", max: 160 },
  hist:   { r: "Histórico profissional (empresas onde já trabalhou)", t: "longo", g: "Experiência", max: 1500, dica: "Se for o primeiro emprego, escreva isso." },
  resumo: { r: "Fale brevemente sobre a sua experiência", t: "longo", g: "Experiência", max: 1500 },
  trab_cgb: { r: "Já trabalhou na CGB?", t: "simnao", g: "Vínculo com a CGB" },
  parentes: { r: "Tem parentes ou amigos que trabalham na CGB?", t: "simnao", g: "Vínculo com a CGB" },
  dispensa: { r: "Possui dispensa do serviço militar? (mulheres: não se aplica)", t: "lista", g: "Vínculo com a CGB", o: ["Sim", "Não", "Não se aplica"] },
  cpf:    { r: "CPF (somente números)", t: "cpf", g: "Dados para admissão", sens: 1 },
  rg:     { r: "RG", t: "texto", g: "Dados para admissão", sens: 1, max: 20 },
  mae:    { r: "Nome da mãe", t: "texto", g: "Dados para admissão", sens: 1, max: 120 },
  pai:    { r: "Nome do pai (se não tiver ou não quiser informar, escreva \"Não declarado\")", t: "texto", g: "Dados para admissão", sens: 1, max: 120 },
  natural:{ r: "Naturalidade (cidade onde nasceu)", t: "texto", g: "Dados para admissão", sens: 1, max: 80 },
  raca:   { r: "Raça/cor (autodeclaração, opcional)", t: "lista", g: "Dados para admissão", sens: 1, o: ["Branca", "Preta", "Parda", "Amarela", "Indígena", "Prefiro não informar"] },
};
export const GRUPOS = ["Pessoa", "Formação", "Interesse", "Experiência", "Vínculo com a CGB", "Dados para admissão"];

// "o" = obrigatório · "p" = opcional · (ausente) = não aparece
export const MODELOS = {
  aprendiz: { n: "Jovem Aprendiz", d: "Inscrição de jovens para o programa de aprendizagem", titulo: "Inscrição · Jovem Aprendiz", fixa: "Jovem Aprendiz", tag: "aprendiz",
    campos: { nome: "o", nasc: "o", tel: "o", email: "p", cidade: "o", escolaridade: "o", horario: "o", pcd: "o", parentes: "o", dispensa: "o" } },
  escola: { n: "Escola de Eletricista", d: "Formação de novos eletricistas", titulo: "Inscrição · Escola de Eletricista", fixa: "Escola de Eletricista", tag: "escola",
    campos: { nome: "o", nasc: "o", tel: "o", email: "p", cidade: "o", cnh: "p", hist: "o", trab_cgb: "o", pcd: "o" } },
  vaga: { n: "Vaga específica", d: "Candidatos a uma vaga aberta (informe a função)", titulo: "Inscrição para vaga", fixa: "", tag: "",
    campos: { nome: "o", nasc: "o", tel: "o", email: "p", cidade: "o", escolaridade: "p", cnh: "p", hist: "o", trab_cgb: "o", pcd: "o" } },
  banco: { n: "Banco de talentos", d: "Cadastro geral para futuras oportunidades", titulo: "Banco de talentos · CGB Energia", fixa: "", tag: "",
    campos: { nome: "o", email: "o", nasc: "o", tel: "o", cidade: "o", uf: "o", area: "o", funcao: "o", nivel: "p", escolaridade: "o", curso: "p", exp: "o", tempo: "p", ultima: "p", atividade: "p", outras_cid: "p", quais_cid: "p", cnh: "p", pcd: "o", pcd_tipo: "p", pretensao: "p", resumo: "p" } },
  livre: { n: "Personalizado", d: "Você escolhe todos os campos", titulo: "Inscrição · CGB", fixa: "", tag: "",
    campos: { nome: "o", tel: "o", email: "p", cidade: "o" } },
};

export const ACEITE = "Autorizo a CGB Energia a usar os meus dados pessoais, informados neste formulário, apenas para processos seletivos, conforme a Lei Geral de Proteção de Dados (LGPD). Posso pedir a atualização ou a exclusão dos meus dados a qualquer momento.";
export const SITUACOES = ["nova", "analise", "chamado", "banco", "descartado"];
export const TIPOS_ARQ = new Set(["application/pdf", "image/jpeg", "image/png", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);

export const limpa = (s, n) => String(s ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, n);
export const soDig = s => String(s || "").replace(/\D/g, "");
const cpfOk = c => {
  if (!/^\d{11}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  for (const n of [9, 10]) { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const d = (s * 10) % 11 % 10; if (d !== +c[n]) return false; }
  return true;
};

// Os campos que o link mostra, na ordem do catálogo, já com rótulo e opções para a página pública
export function camposDoLink(link) {
  const L = link.campos || {};
  return Object.keys(CAMPOS).filter(k => L[k] === "o" || L[k] === "p").map(k => {
    const c = CAMPOS[k];
    return { k, r: c.r, t: c.t, g: c.g, o: c.o || null, obr: L[k] === "o", dica: c.dica || "", max: c.max || 0 };
  });
}

// Confere as respostas de uma inscrição contra os campos do link. Devolve { dados } ou { erro }
export function validar(link, bruto) {
  const dados = {}, L = link.campos || {};
  bruto = bruto && typeof bruto === "object" ? bruto : {};
  for (const k of Object.keys(CAMPOS)) {
    if (L[k] !== "o" && L[k] !== "p") continue;
    const c = CAMPOS[k], obr = L[k] === "o";
    // "Tipo de deficiência" e "Quais cidades" só se aplicam quando a pergunta anterior é "Sim"
    if (k === "pcd_tipo" && dados.pcd !== "Sim") continue;
    if (k === "quais_cid" && dados.outras_cid !== "Sim") continue;
    let v = limpa(bruto[k], c.t === "longo" ? 1500 : 200);
    if (!v) { if (obr && k !== "pcd_tipo" && k !== "quais_cid") return { erro: `Preencha: ${c.r}.` }; continue; }
    if (c.t === "texto" || c.t === "longo") {
      v = limpa(v, c.max || 200);
      if (c.palavras && v.split(/\s+/).length < c.palavras) return { erro: "Escreva o nome completo, com sobrenome." };
    } else if (c.t === "tel") {
      let d = soDig(v).replace(/^55(?=\d{10,11}$)/, "");
      if (d.length < 10 || d.length > 11) return { erro: "O telefone precisa ter DDD e número." };
      v = d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    } else if (c.t === "email") {
      v = v.toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || v.length > 120) return { erro: "Confira o e-mail." };
    } else if (c.t === "data") {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v); const d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
      if (!d || d.getUTCMonth() !== +m[2] - 1) return { erro: "Confira a data de nascimento." };
      const anos = (Date.now() - d.getTime()) / 31557600000;
      if (anos < 14 || anos > 85) return { erro: "Confira a data de nascimento." };
    } else if (c.t === "cpf") {
      v = soDig(v); if (!cpfOk(v)) return { erro: "Confira o CPF (só números)." };
    } else if (c.t === "lista") {
      if (!c.o.includes(v)) return { erro: `Escolha uma opção em: ${c.r}.` };
    } else if (c.t === "simnao") {
      if (!["Sim", "Não"].includes(v)) return { erro: `Responda Sim ou Não: ${c.r}.` };
    }
    dados[k] = v;
  }
  return { dados };
}

// Cria as tabelas na primeira chamada (não precisa rodar SQL à mão)
let _pronto;
export function garantirTabelas() {
  return _pronto || (_pronto = (async () => {
    await consulta(`create table if not exists ct_links (
      id text primary key, dados jsonb not null, ativo boolean not null default true,
      criado_por uuid references usuarios (id), criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now())`);
    await consulta(`create table if not exists ct_inscricoes (
      id uuid primary key default gen_random_uuid(), link_id text not null references ct_links (id),
      dados jsonb not null, st text not null default 'nova', obs text not null default '',
      arquivo_id uuid references ct_arquivos (id) on delete set null, iph text,
      criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now())`);
    await consulta("create index if not exists ct_inscricoes_link_idx on ct_inscricoes (link_id, criado_em desc)");
  })().catch(e => { _pronto = null; throw e; }));
}
