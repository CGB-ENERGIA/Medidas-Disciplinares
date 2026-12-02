// POST /api/logout → encerra a sessão no banco e apaga o cookie
import { rota } from "./_lib/db.js";
import { encerrarSessao, usuarioDaSessao, comCookie, ok } from "./_lib/auth.js";
import { registrarAcesso } from "./_lib/auditoria.js";

export const POST = rota(async request => {
  const u = await usuarioDaSessao(request);
  if (u) await registrarAcesso(request, u.id, u.usuario, "saiu");
  return comCookie(ok({ saiu: true }), await encerrarSessao(request));
});
