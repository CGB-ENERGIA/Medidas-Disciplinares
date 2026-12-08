(async()=>{const T=__t,S=T.S,R={};
const dat=await (await fetch('/_tmp/cad.json')).json();
T.setCAD(new Map(dat.colab.map(c=>[T.chp(c.chapa),c])));S.emps.length=0;T.opts();
const mes='2026-12',rg=T.rng(mes),dias=[];for(let n=Math.max(rg.a,T.dn('2026-12-16'));n<=rg.b;n++)dias.push(n);
R.emps=S.emps.length;
const cnt=(a,f)=>a.reduce((m,x)=>{const k=f(x);m[k]=(m[k]||0)+1;return m},{});
R.tipoXciclo=cnt(S.emps,e=>e.tpe+' → '+e.ciclo);
R.semCiclo=S.emps.filter(e=>!S.cic.find(c=>c.id===e.ciclo)).length;
R.chapaDuplicada=Object.entries(cnt(S.emps,e=>T.chp(e.mat))).filter(([k,v])=>v>1).length;
R.equipeVazia=S.emps.filter(e=>!e.equipe||/SEM EQUIPE/.test(e.equipe)).length;
// grupos
const G=new Map();for(const e of S.emps){const k=T.gk(e);(G.get(k)||G.set(k,[]).get(k)).push(e)}
R.grupos=G.size;
const cob=(L,cod)=>dias.filter(n=>!L.some(e=>T.base(e,n)===cod||(cod==='T'&&['T','TF'].includes(T.base(e,n))))).length;
const pl16=[...G].filter(([k,L])=>L[0].ciclo==='PL16-4x2'&&!T.ehFolg(L[0].equipe)),pl8=[...G].filter(([k,L])=>L[0].ciclo==='PL8-2x1'&&!T.ehFolg(L[0].equipe));
R.pl16={grupos:pl16.length,tamanhos:cnt(pl16,([k,L])=>L.length),semManhaEmAlgumDia:pl16.filter(([k,L])=>cob(L,'A')>0).length,semTardeEmAlgumDia:pl16.filter(([k,L])=>cob(L,'B')>0).length,exemploRuim:pl16.filter(([k,L])=>cob(L,'A')>0||cob(L,'B')>0).slice(0,4).map(([k,L])=>k+' ('+L.length+')')};
R.pl8={grupos:pl8.length,tamanhos:cnt(pl8,([k,L])=>L.length),semTrabalhoEmAlgumDia:pl8.filter(([k,L])=>cob(L,'T')>0).length};
const fol=[...G].filter(([k,L])=>T.ehFolg(L[0].equipe));R.folguistas={grupos:fol.length,tamanhos:fol.map(([k,L])=>k.replace(/^.* · /,'')+':'+L.length).slice(0,12)};
// feriados
const fer=['2026-12-25','2027-01-01'].map(d=>({d,...cnt(S.emps,e=>T.base(e,T.dn(d)))}));R.feriados=fer;
// avaliação do mês
const EVs=S.emps.map(e=>T.evalEmp(e,mes));
R.sev=cnt(EVs,o=>o.sev||'-');
const txt={};for(const o of EVs)for(const a of o.al){const k=a.sev+' '+a.txt.replace(/\d+/g,'N').slice(0,90);txt[k]=(txt[k]||0)+1}
R.alertas=Object.entries(txt).sort((a,b)=>b[1]-a[1]).slice(0,12);
R.violPorTipo=cnt(EVs.filter(o=>o.sev==='v'),o=>o.e.tpe+' '+o.e.ciclo);
return R})()
