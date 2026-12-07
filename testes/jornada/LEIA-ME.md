# Testes do Controle de Jornada

Cenários (`scen.js`, 46), 600 casos aleatórios (`prop.js`), varredura de ciclos (`sweep.js`), simulação (`sim.js`) e cadastro rápido (`cadastro_rapido.js`).
As regras vêm só do Termo Aditivo à CCT Civil SLZ (EC 141/2026).

Rodam dentro da página `site/jornada.html` (o motor é JavaScript da própria tela):
1. Carregue a página trocando a linha final de inicialização `opts();empForm(null);setView();connect();`
   por `opts();empForm(null);setView();window.__t={S,evalEmp,banco,timeline,rng,setNH:v=>{NH=dn(v)},dn,ds,wd,DEFC,DEFF,MESES};`
2. Execute `lib.js` e depois cada arquivo de teste no contexto da página (cada um devolve a lista de resultados).

Última execução (07/12/2026): cenários 92/92 ok, 600 casos / 25.114 checagens sem falhas, cadastro rápido ok.
