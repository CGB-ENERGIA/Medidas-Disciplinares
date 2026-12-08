(()=>{const {T,S,E,reset,put,P,A,ev,code,al,ok,out}=window.__L;
const dn=T.dn,ds=T.ds,wd=T.wd;
const N4=['07:00','12:00','14:00','17:24'];
const fill=(e,a,b,h)=>{for(let n=dn(a);n<=dn(b);n++){const o=T.evalEmp?null:null;const base=baseOf(e,n);if(base==='T')P(e.mat,ds(n),...(h||[e.h1,e.h2,e.h3,e.h4]))}};
const baseOf=(e,n)=>{const c=S.cic.find(x=>x.id===e.ciclo);const i=(((n-dn('2026-12-14'))+7*(+e.desloc||0))%28+28)%28;const k=c.p[i]==='T'?'T':'F';const s=ds(n);return k==='T'&&S.fer.some(f=>f.data===s&&(f.base==='Todas'||f.base===e.base))?'FE':k};
let e,o;
// S01 João: domingo trabalhado -> folga obrigatória na segunda
reset('2027-01-01');e=put(E({h1:'08:00',h4:'18:00'}));P('1','2027-01-10','08:00','12:00','13:00','16:00');o=ev(e,'2027-01');
ok('S01','Domingo trabalhado vira AR e agenda FO na segunda',code(o,'2027-01-10')==='AR'&&code(o,'2027-01-11')==='FO'&&al(o,'Folga obrigatória em seg 11/01').length===1&&o.he100===0,{c:[code(o,'2027-01-10'),code(o,'2027-01-11')],al:o.al});
// S02 folga no passado sem batida = concedida
reset('2027-01-20');e=put(E({h1:'08:00',h4:'18:00'}));fill(e,'2027-01-01','2027-01-19',['08:00','12:00','14:00','18:00']);delete S.pt['1']['2027-01-11'];P('1','2027-01-10','08:00','12:00');o=ev(e,'2027-01');
ok('S02','Segunda já passada e sem batida conta como folga concedida (FC)',code(o,'2027-01-11')==='FC'&&al(o,'Sem batida').length===0,{c:code(o,'2027-01-11'),al:o.al});
// S03 bateu ponto também na FO -> folga vai para terça
reset('2027-01-01');e=put(E());P('1','2027-01-10',...N4);P('1','2027-01-11',...N4);o=ev(e,'2027-01');
ok('S03','Trabalhou na segunda da FO: folga remarcada para terça',code(o,'2027-01-11')==='T'&&code(o,'2027-01-12')==='FO',{c:[code(o,'2027-01-11'),code(o,'2027-01-12')]});
// S04 sábado e domingo trabalhados
reset('2027-01-01');e=put(E());P('1','2027-01-09',...N4);P('1','2027-01-10',...N4);o=ev(e,'2027-01');
ok('S04a','Sáb+dom trabalhados: duas FO em dias distintos (seg e ter)',code(o,'2027-01-11')==='FO'&&code(o,'2027-01-12')==='FO',{c:[code(o,'2027-01-11'),code(o,'2027-01-12')]});
ok('S04b','Semana sem repouso é violação',al(o,'Semana sem nenhum repouso','v').length===1,o.al);
ok('S04c','7 dias seguidos (seg a dom) é violação',al(o,'7º dia consecutivo','v').length===1,o.al);
// S05 fim de mês sem dia disponível (Construção)
reset('2027-01-01');e=put(E());P('1','2027-01-30',...N4);P('1','2027-01-31',...N4);o=ev(e,'2027-01');
ok('S05','AR em 30 e 31/01 sem dia útil no mês: horas a 100%',Math.abs(o.he100-16.8)<1e-6&&al(o,'100%','v').length===2,{he100:o.he100,al:o.al});
// S06 Equatorial: prazo de 10 dias pode cruzar o mês
reset('2027-01-01');e=put(E({regime:'EQ'}));P('1','2027-01-30',...N4);P('1','2027-01-31',...N4);o=ev(e,'2027-01');const o2=ev(e,'2027-02');
ok('S06','Equatorial: folgas em 01 e 02/02 (até 10 dias), sem 100%',o.he100===0&&code(o2,'2027-02-01')==='FO'&&code(o2,'2027-02-02')==='FO',{he:o.he100,c:[code(o2,'2027-02-01'),code(o2,'2027-02-02')]});
// S07 gestor escolhe folga (FC manual) na quinta
reset('2027-01-01');e=put(E());P('1','2027-01-10',...N4);A('1','2027-01-14',{c:'FC',t:1});o=ev(e,'2027-01');
ok('S07','FC marcada pelo gestor na quinta substitui a FO automática',code(o,'2027-01-14')==='FC'&&code(o,'2027-01-11')==='T'&&o.D[dn('2027-01-10')].folga===dn('2027-01-14'),{c:[code(o,'2027-01-11'),code(o,'2027-01-14')]});
// S08 FC manual no mês seguinte não vale para Construção
reset('2027-01-01');e=put(E());P('1','2027-01-10',...N4);A('1','2027-02-03',{c:'FC',t:1});o=ev(e,'2027-01');
ok('S08','FC em outro mês não compensa (Construção): mantém FO em 11/01',code(o,'2027-01-11')==='FO',{c:code(o,'2027-01-11')});
// S09 convocação 48h
reset('2027-01-01');e=put(E());P('1','2027-01-10',...N4);o=ev(e,'2027-01');
const a1=al(o,'convocação com 48h').length;A('1','2027-01-10',{em:true});o=ev(e,'2027-01');const a2=al(o,'convocação com 48h').length;
reset('2027-01-01');e=put(E({regime:'EQ'}));P('1','2027-01-10',...N4);o=ev(e,'2027-01');const a3=al(o,'convocação com 48h').length;
ok('S09','Pede confirmação de 48h/emergência só na Construção sem marcação de emergência',a1===1&&a2===0&&a3===0,[a1,a2,a3]);
// S10 horas em repouso acima da jornada = 50%
reset('2027-01-01');e=put(E());P('1','2027-01-10','07:00','12:00','14:00','19:00');o=ev(e,'2027-01');
ok('S10','AR de 10h com folga: 1h36 excedente a 50%, sem 100%, sem alerta de 10h',Math.abs(o.he50-1.6)<1e-6&&o.he100===0&&al(o,'limite 10h').length===0,{he50:o.he50,al:o.al});
// S11 trabalho em feriado em dia de trabalho
reset('2027-01-01');e=put(E());P('1','2027-01-01',...N4);o=ev(e,'2027-01');
ok('S11','Trabalho no feriado 01/01 (sexta) vira TF e soma horas de feriado',code(o,'2027-01-01')==='TF'&&Math.abs(o.hfer-8.4)<1e-6,{c:code(o,'2027-01-01'),h:o.hfer});
// S12 feriado em dia de repouso trabalhado = AR
reset('2027-04-01');e=put(E());P('1','2027-05-01',...N4);o=ev(e,'2027-05');
ok('S12','Feriado 01/05 cai no sábado (repouso): trabalho nele é AR com folga, não TF',code(o,'2027-05-01')==='AR'&&code(o,'2027-05-03')==='FO',{c:[code(o,'2027-05-01'),code(o,'2027-05-03')]});
// S13 7 dias seguidos atravessando o mês
reset('2027-01-01');e=put(E());P('1','2027-01-31',...N4);P('1','2027-02-06',...N4);o=ev(e,'2027-02');
ok('S13','7 dias seguidos de 31/01 a 06/02 detectados na apuração de fevereiro',al(o,'7º dia consecutivo','v').some(x=>x.quando==='06/02'),o.al);
// S14 semana com 1 repouso
reset('2027-01-01');e=put(E());P('1','2027-01-10',...N4);o=ev(e,'2027-01');
ok('S14','Semana com 1 repouso gera atenção de compensação',al(o,'Semana com 1 repouso','a').length===1,o.al);
// S15 domingos
const sweepDom=(ciclo,sexo)=>{reset('2026-12-01');const e=put(E({ciclo,sexo}));let n=0;for(const m of ['2027-01','2027-02','2027-03','2027-04','2027-05','2027-06','2027-07','2027-08','2027-09','2027-10','2027-11','2027-12'])n+=al(ev(e,m),'domingo de repouso').length;return n};
ok('S15a','Ciclo SS-ROD homem: nenhum alerta de domingo em 2027',sweepDom('SS-ROD','M')===0,sweepDom('SS-ROD','M'));
ok('S15b','Ciclo SS-ROD empregada: alertas de domingo (regra quinzenal)',sweepDom('SS-ROD','F')>0,sweepDom('SS-ROD','F'));
ok('S15c','Ciclo SS-QZ empregada: nenhum alerta de domingo',sweepDom('SS-QZ','F')===0,sweepDom('SS-QZ','F'));
reset('2027-01-01');e=put(E({sexo:'F'}));P('1','2027-01-10',...N4);P('1','2027-01-17',...N4);o=ev(e,'2027-01');
ok('S15d','Empregada 5x2 que trabalha dois domingos seguidos: alerta na 2ª semana',al(o,'domingo de repouso','v').length===1&&al(o,'domingo de repouso')[0].quando.includes('17/01'),o.al);
reset('2027-01-01');e=put(E({sexo:'M'}));P('1','2027-01-10',...N4);P('1','2027-01-17',...N4);o=ev(e,'2027-01');
ok('S15e','Homem 5x2 com dois domingos seguidos: sem alerta (limite 4 semanas)',al(o,'domingo de repouso').length===0,o.al);
// S16 mínimo mensal
reset('2026-12-01');e=put(E({regime:'EQ'}));o=ev(e,'2027-03');
ok('S16a','Equatorial 5x2 em março/2027: 8 repousos < 9 (feriado não conta) → violação',o.rep===8&&al(o,'repousos no mês','v').length===1,{rep:o.rep,al:o.al});
reset('2026-12-01');e=put(E());o=ev(e,'2027-03');
ok('S16b','Construção 5x2 em março/2027 sem compensação: 2 repousos toda semana, sem alerta mensal',al(o,'repousos no mês').length===0,o.al);
reset('2027-03-01');e=put(E());P('1','2027-03-14',...N4);o=ev(e,'2027-03');
ok('S16c','Construção em março com compensação de repouso: exige 9 → violação',al(o,'repousos no mês','v').length===1,{rep:o.rep,al:o.al});
reset('2026-12-01');e=put(E({regime:'EQ'}));o=ev(e,'2027-02');
ok('S16d','Fevereiro/2027: mínimo 8, 5x2 tem 8 → sem alerta',o.min===8&&al(o,'repousos no mês').length===0,{min:o.min,rep:o.rep});
// S17 férias
reset('2026-12-01');e=put(E({regime:'EQ'}));for(let d=1;d<=12;d++)A('1','2027-03-'+String(d).padStart(2,'0'),{c:'FER',t:1});o=ev(e,'2027-03');
ok('S17','Férias no mês: mínimo de repousos vira atenção, não violação',al(o,'repousos','v').length===0&&al(o,'ausência','a').length===1,o.al);
// S18 limite 10h
reset('2027-01-01');e=put(E());P('1','2027-01-12','07:00','12:00','14:00','20:30');o=ev(e,'2027-01');const v18=al(o,'limite 10h','v').length;
A('1','2027-01-12',{em:true});o=ev(e,'2027-01');
ok('S18','11h30 no dia: violação; com emergência marcada vira atenção',v18===1&&al(o,'limite 10h','a').length===1,{v18,al:o.al});
// S19 intervalo
reset('2027-01-01');e=put(E());P('1','2027-01-12','07:00','12:00','12:30','16:24');P('1','2027-01-13','07:00','15:00');P('1','2027-01-14','07:00','12:00');o=ev(e,'2027-01');
ok('S19','Intervalo de 30 min: violação; 8h sem intervalo: atenção; 5h sem intervalo: nada',al(o,'Intervalo de 30 min','v').length===1&&al(o,'sem registro de intervalo','a').length===1&&!o.al.some(x=>x.quando==='14/01'&&x.txt.includes('ntervalo')),o.al);
// S20 batidas ímpares
reset('2027-01-01');e=put(E());P('1','2027-01-12','07:00','12:00','14:00');o=ev(e,'2027-01');
ok('S20','Número ímpar de batidas: atenção',al(o,'Batidas incompletas','a').length===1,o.al);
// S21 interjornada
reset('2027-01-01');e=put(E());P('1','2027-01-12','07:00','12:00','14:00','22:00');o=ev(e,'2027-01');const i1=al(o,'Interjornada de 9h00','v').length;
P('1','2027-01-15','07:00','12:00','14:00','21:00');P('1','2027-01-16',...N4);o=ev(e,'2027-01');
ok('S21','Interjornada: 22:00→07:00 (9h) violação; antes do sábado de repouso trabalhado (10h) também',i1===1&&al(o,'Interjornada de 10h00','v').length===1,o.al);
// S22 virada de meia-noite
reset('2027-01-01');e=put(E());P('1','2027-01-09','22:00');P('1','2027-01-10','02:00');o=ev(e,'2027-01');
ok('S22a','Acionamento sáb 22:00 → dom 02:00 fica no sábado (AR de 4h); domingo segue repouso',code(o,'2027-01-09')==='AR'&&code(o,'2027-01-10')==='F'&&o.days.find(r=>r.k==='AR').w===240,{c:[code(o,'2027-01-09'),code(o,'2027-01-10')]});
reset('2027-01-01');e=put(E());P('1','2027-01-11','07:00','12:00','14:00');P('1','2027-01-12','01:00','07:00','12:00','14:00','17:24');o=ev(e,'2027-01');
ok('S22b','Hora extra até 01:00: dia com 16h (violação) e interjornada até as 07:00 de 6h (violação)',al(o,'Dia com 16h00','v').length===1&&al(o,'Interjornada de 6h00','v').length===1,o.al);
// S23 horas extras e débitos
reset('2027-01-01');e=put(E());P('1','2027-01-12','07:00','12:00','14:00','19:24');P('1','2027-01-13','07:00','12:00','14:00','16:24');o=ev(e,'2027-01');
ok('S23a','+2h pagas a 50% e −1h registrada como débito',Math.abs(o.he50-2)<1e-6&&Math.abs(o.deb-1)<1e-6,{he50:o.he50,deb:o.deb});
reset('2027-01-01');e=put(E({dest:'banco'}));P('1','2027-01-12','07:00','12:00','14:00','19:24');P('1','2027-01-13','07:00','12:00','14:00','16:24');o=ev(e,'2027-01');
ok('S23b','Destino banco: +2h e −1h vão para o banco, nada pago',o.he50===0&&Math.abs(o.bh['2027-01-12']-2)<1e-6&&Math.abs(o.bh['2027-01-13']+1)<1e-6,o.bh);
// S24 dia sem batida
reset('2027-02-15');e=put(E());P('1','2027-01-12',...N4);o=ev(e,'2027-01');
ok('S24a','Com ponto importado, dia de trabalho passado sem batida vira SB (atenção)',code(o,'2027-01-13')==='SB'&&al(o,'sem batida','a').length>0,{c:code(o,'2027-01-13')});
reset('2027-02-15');e=put(E());o=ev(e,'2027-01');
ok('S24b','Sem nenhum ponto importado não marca SB (não acusa falta em massa)',!Object.values(o.codes).includes('SB'),o.codes);
// S25 sobreaviso
reset('2027-01-01');e=put(E({regime:'EQ'}));A('1','2027-01-09',{c:'SA',t:1});A('1','2027-01-10',{c:'SA',t:1});o=ev(e,'2027-01');const s1=al(o,'Sobreaviso','v').length;
reset('2027-01-01');e=put(E({regime:'EQ'}));A('1','2027-01-10',{c:'SA',t:1});o=ev(e,'2027-01');
ok('S25','Sobreaviso nos 2 repousos da semana: violação; em 1 só: ok e conta como repouso',s1===1&&al(o,'Sobreaviso').length===0&&code(o,'2027-01-10')==='SA',{s1,al:o.al});
reset('2027-01-01');e=put(E({regime:'EQ'}));A('1','2027-01-10',{c:'SA',t:1});P('1','2027-01-10','02:00','05:00');o=ev(e,'2027-01');
ok('S25b','Acionado no sobreaviso: vira AR com folga em até 10 dias',code(o,'2027-01-10')==='AR'&&code(o,'2027-01-11')==='FO',{c:[code(o,'2027-01-10'),code(o,'2027-01-11')]});
// S26 limite de dias Equatorial
reset('2026-12-01');e=put(E({regime:'EQ'}));for(const d of['2027-01-09','2027-01-16','2027-01-23'])A('1',d,{c:'T',t:1});o=ev(e,'2027-01');
ok('S26','Equatorial com 23 dias de trabalho em janeiro (31 dias): acima de 22 → violação',al(o,'máximo 22','v').length===1,o.al);
// S27 mudança de escala < 48h
reset('2027-01-01');e=put(E());A('1','2027-01-16',{c:'T',t:new Date(2027,0,15,12,0).getTime()});o=ev(e,'2027-01');const m1=al(o,'menos de 48h').length;
A('1','2027-01-16',{c:'T',t:new Date(2027,0,15,12,0).getTime(),em:true});o=ev(e,'2027-01');const m2=al(o,'menos de 48h').length;
A('1','2027-01-16',{c:'T',t:new Date(2027,0,5,12,0).getTime()});o=ev(e,'2027-01');const m3=al(o,'menos de 48h').length;
ok('S27','Escala mudada 19h antes: atenção; com emergência ou 11 dias antes: sem alerta',m1===1&&m2===0&&m3===0,[m1,m2,m3]);
// S28 falta injustificada
reset('2027-01-01');e=put(E());A('1','2027-01-13',{c:'FI',t:1});o=ev(e,'2027-01');
ok('S28','Falta injustificada: aviso de perda do repouso remunerado da semana',al(o,'Falta injustificada','i').length===1,o.al);
// S29 meses parciais
reset('2026-12-01');e=put(E({regime:'EQ'}));o=ev(e,'2026-12');const o29=ev(e,'2028-01');
ok('S29','Dez/2026 e jan/2028 (parciais): sem cobrança do mínimo mensal, com aviso',al(o,'repousos no mês').length===0&&al(o,'Mês parcial').length===1&&al(o29,'Mês parcial').length===1,o.al);
// S30 banco de horas
reset('2027-07-11');e=put(E());S.bh={'2027-01':{x:{mat:'1',data:'2027-01-10',h:2}}};let b=T.banco(e);
ok('S30a','Crédito de 10/01 vence em 10/07: em 11/07 aparece vencido (pagar 50%)',Math.abs(b.venc-2)<1e-6,b);
reset('2027-09-11');e=put(E());S.bh={'2027-01':{x:{mat:'1',data:'2027-01-10',h:2}},'2027-03':{y:{mat:'1',data:'2027-03-10',h:3}},'2027-04':{z:{mat:'1',data:'2027-04-01',h:-4}}};b=T.banco(e);
ok('S30b','Compensação consome o crédito mais antigo: sobra 1h de 10/03, vencida em 11/09',Math.abs(b.saldo-1)<1e-6&&Math.abs(b.venc-1)<1e-6,b);
// S31 jornada padrão
reset('2027-01-01');e=put(E({h4:'18:30'}));o=ev(e,'2027-01');const j1=al(o,'por dia (máximo 9h').length;
e.h4='17:45';o=ev(e,'2027-01');const j2=al(o,'por semana (máximo 42h)').length;
e.h1='08:00';e.h4='18:00';o=ev(e,'2027-01');const j3=al(o,'Jornada padrão').length;
ok('S31','Cadastro: 9h30/dia viola 9h; 8h45×5 = 43h45 viola 42h; 8h×5 ok',j1===1&&j2===1&&j3===0,[j1,j2,j3]);
// S32 feriado municipal por base
reset('2027-01-01');S.fer.push({id:'m',data:'2027-01-11',desc:'Municipal',base:'Bacabal'});e=put(E());const e2=put(E({mat:'2',base:'Pedreiras'}));P('1','2027-01-10',...N4);P('2','2027-01-10',...N4);o=ev(e,'2027-01');const o3=ev(e2,'2027-01');
ok('S32','Feriado municipal só vale para a base: em Bacabal a FO pula para terça, em Pedreiras fica na segunda',code(o,'2027-01-11')==='FE'&&code(o,'2027-01-12')==='FO'&&code(o3,'2027-01-11')==='FO',[code(o,'2027-01-11'),code(o,'2027-01-12'),code(o3,'2027-01-11')]);
// S33 empregada trabalhando no repouso de domingo e FO
// S34 dez/2026 parcial: sábado trabalhado deixa 3 repousos em 16 dias; mínimo proporcional 4 (Cl. 16 §5; Cl. 5ª I)
{reset('2026-12-08');const e=put(E({mat:'34',nome:'ADM',ciclo:'5x2-SD',equipe:'ADM-34'}));const n=ev(e,'2026-12');A('34','2026-12-26',{c:'T',t:1});const o=ev(e,'2026-12');
ok('S34','Dez/2026: escala padrão não gera violação; sábado trabalhado fica abaixo do mínimo proporcional de repousos',al(n,'Só ','v').length===0&&al(o,'mínimo proporcional','v').length===1&&o.rep===3&&o.minP===4,[n.rep,o.rep,o.minP]);}
return out})()
