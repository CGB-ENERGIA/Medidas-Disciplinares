// Permissões por módulo e ação (Ver, Incluir, Editar, Excluir, Aprovar, Exportar).
//
// COMO FUNCIONA
//   1. Cada pessoa continua tendo o nível de hoje em cada módulo (supervisor, coordenador, dp, usuario, gestor...). Isso é a BASE
//      e não mudou: quem tem acesso hoje continua com exatamente o mesmo acesso.
//   2. Um perfil personalizado (tabela perfis_acesso) pode SOMAR permissões; uma exceção da pessoa (usuario_permissoes) pode
//      SOMAR ("permitir") ou TIRAR ("negar"). A exceção da pessoa vale mais que o perfil, e o perfil vale mais que a base.
//   3. Permissão é condição NECESSÁRIA, nunca suficiente: as regras de negócio continuam valendo por cima (etapas do fluxo das
//      medidas, posse do solicitante em Contratações, ações restritas da Vanessa, escopo de cada coleção da Central...).
//      Liberar "Aprovar" para alguém não pula a etapa; "permitir" só funciona em módulo que a pessoa já tem.
//   4. O administrador tem acesso total; só se pode RETIRAR ações dele (nunca liberar). Células "fixas" são regras do sistema e não podem ser mexidas.
//   5. "Exportar" roda no navegador (Excel/Word saem da própria tela com dados que a pessoa já pode ler): o servidor não vê a
//      exportação, então ela é controlada só na tela.

export const ACOES = [["ver", "Ver"], ["incluir", "Incluir"], ["editar", "Editar"], ["excluir", "Excluir"], ["aprovar", "Aprovar"], ["exportar", "Exportar"]];
export const RESPONSAVEL_ACOES = "vanessa.oliveira";   // mesma regra de ct-docs.js e ct-links.js

const EXP = { d: "Exportar planilhas e documentos. Controlado só na tela: a exportação roda no navegador.", soTela: true };
const VANESSA = "Regra de 27/11: só a Vanessa Oliveira Ventura Mendes faz isto, inclusive no lugar de administradores.";

const area = (k, nome, extra = {}) => ({ k, nome, area: true, acoes: {
  ver: { d: `Ver os dados de ${nome}` },
  incluir: { d: "Lançar e cadastrar registros novos" },
  editar: { d: "Alterar lançamentos e cadastros" },
  excluir: { d: "Remover lançamentos e cadastros" },
  exportar: EXP, ...extra } });

export const MODULOS = [
  { k: "medidas", nome: "Medidas Disciplinares", acoes: {
    ver: { d: "Ver solicitações, histórico dos colaboradores e painel" },
    incluir: { d: "Abrir uma solicitação de medida" },
    editar: { d: "Editar e gerar o documento, aplicar a medida, corrigir o sexo do colaborador" },
    excluir: { d: "Cancelar solicitações (dentro das etapas em que o fluxo permite)" },
    aprovar: { d: "Aprovar ou recusar (coordenador) e concluir ou devolver a conferência (DP)" },
    exportar: EXP } },
  { k: "contratacoes", nome: "Contratações", acoes: {
    ver: { d: "Ver vagas, candidatos e links de inscrição (o solicitante vê só as dele)" },
    incluir: { d: "Abrir vagas e cadastrar candidatos" },
    editar: { d: "Alterar vagas, candidatos e links" },
    excluir: { d: "Excluir candidatos e restaurar da lixeira", fixa: VANESSA },
    aprovar: { d: "Concluir, encerrar, suspender e mover candidatos para o banco", fixa: VANESSA },
    exportar: EXP } },
  { k: "horas", nome: "Horas Extras", acoes: {
    ver: { d: "Analisar batidas, banco de horas e relatórios" },
    incluir: { d: "Carregar as bases de batidas, cadastro e banco" },
    editar: { d: "Editar os vínculos do cadastro (fica registrado antes e depois)" },
    exportar: EXP } },
  area("financeiro", "Financeiro"),
  area("patrimonio", "Patrimônio"),
  area("atendimento", "Atendimento"),
  area("ti", "Tecnologia (TI)")
];

export const ids = () => MODULOS.flatMap(m => Object.keys(m.acoes).map(a => `${m.k}.${a}`));
const acaoDe = id => { const [k, a] = String(id).split("."); const m = MODULOS.find(x => x.k === k); return m && m.acoes[a] ? m.acoes[a] : null; };
export const idValido = id => !!acaoDe(id);
export const idEditavel = id => { const a = acaoDe(id); return !!a && !a.fixa; };

// ---- BASE: o que cada nível já pode hoje (espelho das regras que as rotas aplicam)
// modulos = { medidas: {nivel, perfil}, contratacoes: {nivel}, horas: {nivel}, financeiro: {nivel}... } (saída de modulosDe)
export function baseDe(modulos) {
  const s = new Set(), m = modulos || {};
  if (m.medidas) {
    ["ver", "incluir", "excluir", "exportar"].forEach(a => s.add("medidas." + a));
    if (m.medidas.perfil === "dp") s.add("medidas.editar");
    if (m.medidas.perfil === "dp" || m.medidas.perfil === "coordenador") s.add("medidas.aprovar");
  }
  if (m.contratacoes) ["ver", "incluir", "editar", "exportar"].forEach(a => s.add("contratacoes." + a));
  if (m.horas) {
    ["ver", "exportar"].forEach(a => s.add("horas." + a));
    if (m.horas.nivel === "gestor") { s.add("horas.incluir"); s.add("horas.editar"); }
  }
  for (const k of ["financeiro", "patrimonio", "atendimento", "ti"]) if (m[k]) {
    ["ver", "exportar"].forEach(a => s.add(k + "." + a));
    if (m[k].nivel === "gestor") ["incluir", "editar", "excluir"].forEach(a => s.add(k + "." + a));
  }
  return s;
}

// ---- Exceções em vigor para uma pessoa: perfil soma, exceção individual manda mais. Administrador só pode ter "retirar" (já tem tudo).
export function excecoesEmVigor({ admin, perfilPerms, excecoes }) {
  if (admin) { const a = {}; for (const [id, ef] of Object.entries(excecoes || {})) if (idEditavel(id) && ef === "negar") a[id] = "negar"; return a; }   // administrador: só "retirar" vale
  const r = {};
  for (const id of Array.isArray(perfilPerms) ? perfilPerms : []) if (idEditavel(id)) r[id] = "permitir";
  for (const [id, ef] of Object.entries(excecoes || {})) if (idEditavel(id) && (ef === "permitir" || ef === "negar")) r[id] = ef;
  return r;
}

// ---- Uso nas rotas
export const negado = (u, id) => !!(u && u.perm && u.perm[id] === "negar");
export const concedido = (u, id) => !!(u && u.perm && u.perm[id] === "permitir");
// baseOk = o que a regra atual da rota já decide. Negar sempre vence; permitir soma (a rota só chama isto dentro do módulo da pessoa).
export const decide = (u, id, baseOk) => (negado(u, id) ? false : concedido(u, id) ? true : !!baseOk);
export const MSG_NEGADO = "O administrador retirou a sua permissão para esta ação.";

// ---- Matriz efetiva de uma pessoa, para a ficha dela: { "modulo.acao": { ativo, origem } }
// origem: total (administrador) · base (nível atual) · perfil · excecao-permitir · excecao-negar · fixa · sem-modulo · nenhuma
export function efetivas({ admin, usuario, modulos, perfilPerms, excecoes }) {
  const base = baseDe(modulos), ex = excecoesEmVigor({ admin, perfilPerms, excecoes }), perfil = new Set(Array.isArray(perfilPerms) ? perfilPerms : []);
  const out = {};
  for (const m of MODULOS) {
    const tem = !!(modulos && modulos[m.k]);
    for (const [a, def] of Object.entries(m.acoes)) {
      const id = `${m.k}.${a}`;
      if (def.fixa) { const eh = String(usuario || "").toLowerCase() === RESPONSAVEL_ACOES && tem; out[id] = { ativo: eh, origem: "fixa" }; continue; }
      if (!tem) { out[id] = { ativo: false, origem: ex[id] ? "excecao-" + ex[id] : "sem-modulo" }; continue; }
      if (admin) { out[id] = excecoes && excecoes[id] === "negar" ? { ativo: false, origem: "excecao-negar" } : { ativo: true, origem: "total" }; continue; }
      if (ex[id] === "negar") out[id] = { ativo: false, origem: "excecao-negar" };
      else if (excecoes && excecoes[id] === "permitir") out[id] = { ativo: true, origem: "excecao-permitir" };
      else if (perfil.has(id)) out[id] = { ativo: true, origem: "perfil" };
      else if (base.has(id)) out[id] = { ativo: true, origem: "base" };
      else out[id] = { ativo: false, origem: "nenhuma" };
    }
  }
  return out;
}

// Perfis do sistema (os níveis que já existiam), só para mostrar a matriz de cada um
export const PERFIS_SISTEMA = [
  { chave: "sys.supervisor", nome: "Supervisor", modulo: "medidas", descricao: "Medidas Disciplinares: abre solicitações da equipe e acompanha.", modulos: { medidas: { nivel: "usuario", perfil: "supervisor" } } },
  { chave: "sys.coordenador", nome: "Coordenador", modulo: "medidas", descricao: "Medidas Disciplinares: autoriza ou recusa o que o supervisor pediu.", modulos: { medidas: { nivel: "usuario", perfil: "coordenador" } } },
  { chave: "sys.dp", nome: "DP (gestor)", modulo: "medidas", descricao: "Medidas Disciplinares: elabora, aplica, confere e arquiva.", modulos: { medidas: { nivel: "gestor", perfil: "dp" } } },
  { chave: "sys.ct-usuario", nome: "Solicitante", modulo: "contratacoes", descricao: "Contratações: abre vagas em nome dele e anexa a RP assinada.", modulos: { contratacoes: { nivel: "usuario" } } },
  { chave: "sys.ct-gestor", nome: "Recrutamento (gestor)", modulo: "contratacoes", descricao: "Contratações: lê e grava tudo, menos as ações restritas.", modulos: { contratacoes: { nivel: "gestor" } } },
  { chave: "sys.he-usuario", nome: "Analista de Horas Extras", modulo: "horas", descricao: "Horas Extras: só analisa.", modulos: { horas: { nivel: "usuario" } } },
  { chave: "sys.he-gestor", nome: "Gestor de Horas Extras", modulo: "horas", descricao: "Horas Extras: analisa, carrega as bases e edita o cadastro.", modulos: { horas: { nivel: "gestor" } } },
  { chave: "sys.ca-usuario", nome: "Consulta (Central)", modulo: "central", descricao: "Central Administrativa: só vê a área.", modulos: Object.fromEntries(["financeiro", "patrimonio", "atendimento", "ti"].map(k => [k, { nivel: "usuario" }])) },
  { chave: "sys.ca-gestor", nome: "Gestor de área (Central)", modulo: "central", descricao: "Central Administrativa: lança e atualiza a área.", modulos: Object.fromEntries(["financeiro", "patrimonio", "atendimento", "ti"].map(k => [k, { nivel: "gestor" }])) }
];
export const permissoesDoPerfilSistema = p => [...baseDe(p.modulos)];
