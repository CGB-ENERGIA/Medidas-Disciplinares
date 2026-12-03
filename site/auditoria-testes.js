// Tela "Auditoria e Testes" (menu Administração). Usa as funções da página principal: api, esc, state, render, toast, salvar, icones e XLSX.
const AT_ST = { aprovado: ["Aprovado", "ok"], reprovado: ["Reprovado", "bad"], pendente: ["Pendente", "warn"], na: ["Não se aplica", "off"] };
const AT_CAMPOS = [["modulo", "Módulo ou página", 1], ["indicador", "Indicador ou funcionalidade"], ["item", "Item testado", 1], ["esperado", "Resultado esperado", 0, 1], ["obtido", "Resultado encontrado", 0, 1],
  ["problema", "Descrição do problema", 0, 1], ["correcao", "Como corrigir ou correção feita", 0, 1], ["evidencia", "Evidência ou observação", 0, 1], ["responsavel", "Responsável pelo teste"]];
const at = () => state.at || (state.at = { aba: "painel", q: "", modulo: "", status: "", resp: "", de: "", ate: "", dados: null, ed: null });
const AT_VAZIO = () => ({ q: "", modulo: "", status: "", resp: "", de: "", ate: "" });
async function atCarregar() {
  const a = at(); if (a.lendo) return; a.lendo = true;
  try { a.dados = await api("/api/testes"); a.erro = ""; } catch (e) { a.dados = { itens: [] }; a.erro = e.message; }
  a.lendo = false; if (state.tab === "auditoria-testes") render();
}
const atNorm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
function atFiltrados() {
  const a = at(), q = atNorm(a.q).trim();
  return a.dados.itens.filter(x => (!a.modulo || x.modulo === a.modulo) && (!a.status || x.status === a.status) && (!a.resp || x.responsavel === a.resp) &&
    (!a.de || (x.data_teste && x.data_teste >= a.de)) && (!a.ate || (x.data_teste && x.data_teste <= a.ate)) &&
    (!q || atNorm(Object.values(x).join(" ")).includes(q)));
}
// "Não se aplica" conta como concluído e sai da base das taxas de aprovado e reprovado
function atResumo(l) {
  const n = k => l.filter(x => x.status === k).length, r = { total: l.length, aprovado: n("aprovado"), reprovado: n("reprovado"), pendente: n("pendente"), na: n("na") };
  const p = (x, b) => b ? Math.round(x / b * 1000) / 10 : 0, base = r.total - r.na;
  return { ...r, pConc: p(r.total - r.pendente, r.total), pAprov: p(r.aprovado, base), pRep: p(r.reprovado, base), pPend: p(r.pendente, base) };
}
const atPct = v => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
const atData = d => d ? d.split("-").reverse().join("/") : "—";
const atSt = k => `<span class="usu-sit ${AT_ST[k][1]}">${AT_ST[k][0]}</span>`;
function atFiltros() {
  const a = at(), I = a.dados.itens, op = (l, v, t) => `<option value="">${t}</option>` + l.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join(""), un = k => [...new Set(I.map(x => x[k]).filter(Boolean))].sort((x, y) => x.localeCompare(y, "pt-BR"));
  const ativo = ["q", "modulo", "status", "resp", "de", "ate"].some(k => a[k]);
  return `<form class="gu-barra" data-at-form><label class="hub-busca gu-busca">${guIco(GU_I.busca)}<input name="q" type="search" placeholder="Buscar teste, problema ou correção" value="${esc(a.q)}" aria-label="Buscar nos testes"></label>
    <select name="modulo" aria-label="Módulo">${op(un("modulo"), a.modulo, "Todos os módulos")}</select>
    <select name="status" aria-label="Situação"><option value="">Todas as situações</option>${Object.entries(AT_ST).map(([k, [t]]) => `<option value="${k}" ${a.status === k ? "selected" : ""}>${t}</option>`).join("")}</select>
    <select name="resp" aria-label="Responsável">${op(un("responsavel"), a.resp, "Todos os responsáveis")}</select>
    <label class="gu-data">De <input name="de" type="date" value="${esc(a.de)}"></label><label class="gu-data">Até <input name="ate" type="date" value="${esc(a.ate)}"></label>
    <button class="btn" type="submit">Filtrar</button>${ativo ? `<button class="btn" type="button" data-at="limpar">Limpar</button>` : ""}</form>`;
}
function atLista(l, vazio) {
  if (!l.length) return `<p class="muted gu-vazio">${vazio}</p>`;
  return l.map(x => `<details class="at-item"><summary>${atSt(x.status)}<span class="at-t"><b>${esc(x.item)}</b><small>${esc(x.modulo)}${x.indicador ? " · " + esc(x.indicador) : ""}</small></span><span class="at-d">${atData(x.data_teste)}</span></summary>
    <dl>${AT_CAMPOS.slice(3).filter(([k]) => x[k]).map(([k, t]) => `<dt>${t}</dt><dd>${esc(x[k])}</dd>`).join("")}</dl>
    ${at().dados.semTabelas ? "" : `<div class="actions"><button type="button" class="btn" data-at="editar" data-id="${x.id}">Registrar ou editar</button><button type="button" class="btn" data-at="hist" data-id="${x.id}">Histórico</button></div><div class="at-hist" id="at-h${x.id}"></div>`}</details>`).join("");
}
function atForm() {
  const a = at(), x = a.ed, mods = [...new Set(a.dados.itens.map(i => i.modulo))].sort();
  return `<section class="panel"><div class="usu-cab"><h3>${x.id ? "Editar teste" : "Novo teste"}</h3></div><form data-at-ed class="at-form">
    <datalist id="at-mods">${mods.map(m => `<option value="${esc(m)}">`).join("")}</datalist>
    ${AT_CAMPOS.map(([k, t, ob, longo]) => `<label class="${longo ? "lg" : ""}">${t}${ob ? " *" : ""}${longo ? `<textarea name="${k}" rows="3">${esc(x[k] || "")}</textarea>` : `<input name="${k}" type="text" ${k === "modulo" ? 'list="at-mods"' : ""} ${ob ? "required" : ""} value="${esc(x[k] || "")}">`}</label>`).join("")}
    <label>Situação *<select name="status" required>${Object.entries(AT_ST).map(([k, [t]]) => `<option value="${k}" ${x.status === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <label>Data do teste<input name="data_teste" type="date" max="${HOJE}" value="${esc(x.data_teste || "")}"></label>
    <p class="note warn" id="at-erro" hidden></p>
    <div class="actions lg"><button class="btn primary" type="submit">Salvar teste</button><button class="btn" type="button" data-at="cancelar">Cancelar</button></div></form></section>`;
}
function atPainel(l) {
  const r = atResumo(l), mods = [...new Set(l.map(x => x.modulo))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return `<div class="gu-kpis">${[["Testes concluídos", atPct(r.pConc), `${r.total - r.pendente} de ${r.total}`, ""], ["Aprovados", atPct(r.pAprov), `${r.aprovado} testes`, ""], ["Reprovados", atPct(r.pRep), `${r.reprovado} testes`, r.reprovado ? "alerta" : ""], ["Pendentes", atPct(r.pPend), `${r.pendente} testes`, ""]]
      .map(([t, v, s, c]) => `<div class="gu-kpi ${c}"><b>${v}</b><span>${t}</span><small class="muted">${s}</small></div>`).join("")}</div>
    <section class="panel"><div class="usu-cab"><h3>Resultado por módulo</h3><span class="muted" style="font-size:13px">${r.na} não se aplica${r.na === 1 ? "" : "m"} (fora da taxa de aprovação)</span></div>
    <div class="gu-tab-wrap"><table class="gu-tab at-mod"><thead><tr><th>Módulo</th><th>Testes</th><th>Aprovados</th><th>Reprovados</th><th>Pendentes</th><th>Concluídos</th></tr></thead><tbody>
    ${mods.map(m => { const x = atResumo(l.filter(i => i.modulo === m)); return `<tr><td><button type="button" class="at-link" data-at="mod" data-m="${esc(m)}">${esc(m)}</button></td><td>${x.total}</td><td>${x.aprovado}</td><td>${x.reprovado}</td><td>${x.pendente}</td><td>${atPct(x.pConc)}</td></tr>`; }).join("")}
    </tbody></table></div>${l.length ? "" : `<p class="muted gu-vazio">Nenhum teste com esses filtros.</p>`}</section>`;
}
function viewAuditoriaTestes() {
  const a = at();
  if (!state.user.admin) return `<section class="panel"><p>Só o administrador tem acesso.</p></section>`;
  if (!a.dados) { atCarregar(); return `<section class="panel"><p class="muted" style="margin:0">Carregando…</p></section>`; }
  const l = atFiltrados(), pend = l.filter(x => x.status === "reprovado" || x.status === "pendente");
  return `<div class="at-pg"><div class="painel-cab at-cab"><div><h2>Auditoria e Testes</h2><p class="muted">O que foi testado no site, o resultado e o que falta resolver</p></div>
      <div class="actions"><button class="btn" data-at="excel">Exportar Excel</button>${a.dados.semTabelas ? "" : `<button class="btn primary" data-at="novo">Novo teste</button>`}</div></div>
    ${a.erro ? `<p class="note warn">${esc(a.erro)}</p>` : ""}
    ${a.dados.semTabelas ? `<p class="note warn">Só leitura: o banco ainda não tem as tabelas desta área. Rode <code>npm run db:schema</code> na pasta do site para registrar e editar testes.</p>` : ""}
    ${a.dados.faltam ? `<p class="note">A auditoria trouxe ${a.dados.faltam} testes ainda não gravados. <button class="btn" data-at="importar">Trazer para a lista</button></p>` : ""}
    <div class="gu-abas" role="tablist">${[["painel", "Painel"], ["testes", `Testes (${l.length})`], ["pend", `Pendências (${pend.length})`]].map(([k, t]) => `<button type="button" role="tab" aria-selected="${a.aba === k}" class="${a.aba === k ? "on" : ""}" data-at="aba" data-k="${k}">${t}</button>`).join("")}</div>
    ${a.ed ? atForm() : `${atFiltros()}${a.aba === "painel" ? atPainel(l) : `<section class="panel">${a.aba === "testes" ? atLista(l, "Nenhum teste com esses filtros.") : atLista(pend, "Nenhuma pendência com esses filtros.")}</section>`}`}</div>`;
}
async function atExcel() {
  if (typeof XLSX === "undefined") { toast("Não consegui carregar o gerador de Excel."); return; }
  const l = atFiltrados(), wb = XLSX.utils.book_new(), seg = v => (/^[=+\-@]/.test(String(v || "")) ? "'" + v : v || "");
  const linha = x => ({ "Módulo/página": seg(x.modulo), "Indicador ou funcionalidade": seg(x.indicador), "Item testado": seg(x.item), "Resultado esperado": seg(x.esperado), "Resultado encontrado": seg(x.obtido), "Status": AT_ST[x.status][0], "Descrição do problema": seg(x.problema), "Correção": seg(x.correcao), "Evidência ou observação": seg(x.evidencia), "Responsável": seg(x.responsavel), "Data do teste": x.data_teste ? atData(x.data_teste) : "" });
  const resumo = [["Todos", l], ...[...new Set(l.map(x => x.modulo))].sort().map(m => [m, l.filter(x => x.modulo === m)])].map(([m, y]) => { const r = atResumo(y); return { "Módulo": m, "Testes": r.total, "Aprovados": r.aprovado, "Reprovados": r.reprovado, "Pendentes": r.pendente, "Não se aplica": r.na, "% concluídos": r.pConc, "% aprovados": r.pAprov, "% reprovados": r.pRep, "% pendentes": r.pPend }; });
  const pend = l.filter(x => x.status === "reprovado" || x.status === "pendente");
  const aba = (rows, nome) => { const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ "Aviso": "Sem registros" }]); ws["!cols"] = Object.keys(rows[0] || { A: 1 }).map(k => ({ wch: /Resultado|Descri|Corre|Evid|Item/.test(k) ? 48 : 18 })); XLSX.utils.book_append_sheet(wb, ws, nome); };
  aba(resumo, "Resumo"); aba(l.map(linha), "Testes"); aba(pend.map(linha), "Pendências");
  await salvar(`auditoria_e_testes_${hojeArquivo()}.xlsx`, XLSX.write(wb, { type: "array", bookType: "xlsx" }));
}
document.addEventListener("click", async e => {
  const b = e.target.closest && e.target.closest("[data-at]"); if (!b || state.tab !== "auditoria-testes") return;
  const a = at(), k = b.dataset.at;
  if (k === "aba") { a.aba = b.dataset.k; a.ed = null; render(); }
  else if (k === "limpar") { Object.assign(a, AT_VAZIO()); render(); }
  else if (k === "mod") { a.modulo = b.dataset.m; a.aba = "testes"; render(); }
  else if (k === "novo") { a.ed = { status: "pendente", responsavel: state.user.nome, data_teste: HOJE }; render(); }
  else if (k === "editar") { a.ed = { ...a.dados.itens.find(x => x.id === +b.dataset.id) }; render(); window.scrollTo(0, 0); }
  else if (k === "cancelar") { a.ed = null; render(); }
  else if (k === "excel") atExcel();
  else if (k === "importar") { b.disabled = true; try { const r = await api("/api/testes", "POST", { acao: "importar" }); toast(`${r.importados} testes gravados.`); } catch (x) { toast(x.message); } await atCarregar(); }
  else if (k === "hist") { const alvo = document.getElementById("at-h" + b.dataset.id); try { const h = (await api("/api/testes?id=" + b.dataset.id)).historico; alvo.innerHTML = `<ul class="gu-hist">${h.map(x => `<li><b>${esc(x.acao)}</b> <span class="muted">${esc(x.usuario_nome || "")} · ${guQuando(x.em)}</span>${x.antes ? guDiff(x) : ""}</li>`).join("")}</ul>`; } catch (x) { toast(x.message); } }
});
document.addEventListener("submit", async e => {
  const f = e.target; if (!f.matches || state.tab !== "auditoria-testes") return;
  if (f.matches("[data-at-form]")) { e.preventDefault(); Object.assign(at(), Object.fromEntries(new FormData(f))); render(); return; }
  if (!f.matches("[data-at-ed]")) return;
  e.preventDefault(); const a = at(), item = Object.fromEntries(new FormData(f)), er = f.querySelector("#at-erro"), bt = f.querySelector("[type=submit]");
  bt.disabled = true; er.hidden = true;
  try { if (a.ed.id) await api("/api/testes", "PATCH", { id: a.ed.id, versao: a.ed.versao, item }); else await api("/api/testes", "POST", { item }); a.ed = null; toast("Teste salvo."); await atCarregar(); }
  catch (x) { er.textContent = x.message; er.hidden = false; bt.disabled = false; }
});
document.addEventListener("change", e => { const f = e.target.closest && e.target.closest("[data-at-form]"); if (f && e.target.matches("select")) { Object.assign(at(), Object.fromEntries(new FormData(f))); render(); } });
