// Registro de auditoria da administração e histórico de acessos. As tabelas não aceitam alteração nem exclusão (gatilho no banco).
// Se o registro falhar (por exemplo, o banco ainda sem as tabelas novas), o erro vai para o log da Vercel e a operação segue:
// quem administra não fica trancado por causa do registro. Rode "npm run db:schema" para criar as tabelas.
import { consulta } from "./db.js";
import { ipDe } from "./auth.js";

const agenteDe = request => ((request && request.headers.get("user-agent")) || "").slice(0, 300) || null;
const json = v => (v === undefined || v === null ? null : JSON.stringify(v));

// ator: usuário logado ({ id, nome, usuario }). alvo: { tipo: "usuario"|"perfil", id, nome }.
// antes/depois: só os campos que mudaram.
export async function auditar(request, ator, acao, alvo = {}, antes = null, depois = null, detalhe = null) {
  try {
    await consulta(`insert into auditoria (ator_id, ator_nome, ator_usuario, acao, alvo_tipo, alvo_id, alvo_nome, antes, depois, detalhe, ip, agente)
                    values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10, $11, $12)`,
      [ator ? ator.id : null, ator ? ator.nome : null, ator ? ator.usuario : null, acao, alvo.tipo || null, alvo.id ? String(alvo.id) : null, alvo.nome || null,
        json(antes), json(depois), detalhe ? String(detalhe).slice(0, 500) : null, ipDe(request), agenteDe(request)]);
  } catch (e) { console.error("auditoria falhou:", e && e.message); }
}

// evento: entrou · falhou · bloqueado · suspenso · inativo · pendente · saiu
export async function registrarAcesso(request, usuarioId, usuario, evento) {
  try {
    await consulta("insert into acessos_log (usuario_id, usuario, evento, ip, agente) values ($1, $2, $3, $4, $5)",
      [usuarioId || null, usuario ? String(usuario).slice(0, 80) : null, evento, ipDe(request), agenteDe(request)]);
  } catch (e) { console.error("registro de acesso falhou:", e && e.message); }
}
