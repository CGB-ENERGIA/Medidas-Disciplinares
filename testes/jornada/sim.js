(()=>{const {T,S,E,reset,put,P,A,ev}=window.__L;const dn=T.dn,ds=T.ds,wd=T.wd;
let seed=777;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const mm=t=>{const[h,m]=t.split(':').map(Number);return h*60+m};const tt=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const D0=dn('2026-12-16'),D1=dn('2028-01-15');
const TYPES=[
 {k:'Plantão 16h (4x2, 2 turnos)',ciclo:'PL16-4x2',n:6,off:[0,0,2,2,4,4],h:['07:00','11:00','11:00','15:00'],acion:0},
 {k:'Plantão 16h, ciclo de 6 semanas (proposta)',ciclo:'PL16-6S',n:6,off:[0,7,14,21,28,35],h:['07:00','11:00','11:00','15:00'],acion:0},
 {k:'Plantão 8h (2x1)',ciclo:'PL8-2x1',n:3,off:[0,1,2],h:['08:00','12:00','14:00','18:00'],acion:0},
 {k:'Comercial seg–sex (LN Multi, Corte e Religação, Seemoney, Plantão moto)',ciclo:'5x2-SD',n:8,off:[0,0,0,0,0,0,0,0],h:['07:00','12:00','14:00','17:24'],acion:0},
 {k:'Construção, linha viva, poda, TAT com emergências',ciclo:'5x2-SD',n:8,off:[0,0,0,0,0,0,0,0],h:['07:00','12:00','14:00','17:24'],acion:1}];
const res=[];
for(const reg of['CC','EQ'])for(const ty of TYPES){
 reset('2026-12-01');const emps=[];
 for(let i=0;i<ty.n;i++)emps.push(put(E({mat:String(i+1),nome:'P'+(i+1),ciclo:ty.ciclo,off:ty.off[i],regime:reg,h1:ty.h[0],h2:ty.h[1],h3:ty.h[2],h4:ty.h[3],equipe:'EQ'+Math.floor(i/2)})));
 const c=S.cic.find(x=>x.id===ty.ciclo);
 // 1) acionamentos de emergência (por dupla): 30% dos fins de semana, sábado ou domingo (10% os dois); 5% dos dias úteis após a jornada
 if(ty.acion)for(let pair=0;pair<ty.n/2;pair++)for(let n=D0;n<=D1;n++){const w=wd(n),m=[emps[pair*2],emps[pair*2+1]];
   if(w===5&&rnd()<.30){const both=rnd()<.10,day=both?[n,n+1]:[n+(rnd()<.5?0:1)];for(const d of day)if(d<=D1){const st=mm('07:00')+Math.floor(rnd()*6)*60,len=240+Math.floor(rnd()*5)*60;for(const e of m)P(e.mat,ds(d),tt(st),tt(st+len))}}
   if(w<5&&rnd()<.05){for(const e of m)(S.pt[e.mat]=S.pt[e.mat]||{})['x'+ds(n)]=1}}
 // 2) folgas: deixar o motor agendar com data de referência no passado
 T.setNH('2026-12-01');const fo={};for(const e of emps){const D=T.timeline(e,D0-35,D1+15);fo[e.mat]=new Set(Object.keys(D).filter(n=>D[n].c==='FO').map(Number))}
 // 3) batidas dos dias de trabalho, exceto as folgas obrigatórias
 for(const e of emps)for(let n=D0-35;n<=D1+15;n++){const s=ds(n),b=T.timeline?null:null;const k=(()=>{const L=c.p.length;return c.p[(((n-dn('2026-12-14'))+e.off)%L+L)%L]})();
   const night=S.pt[e.mat]&&S.pt[e.mat]['x'+s];if(night)delete S.pt[e.mat]['x'+s];
   if(k==='F'||fo[e.mat].has(n)||S.pt[e.mat]?.[s])continue;
   const isF=S.fer.some(f=>f.data===s&&(f.base==='Todas'||f.base===e.base));if(isF&&!c.ferT)continue;
   const late=rnd()<.2?Math.floor(rnd()*45):0;
   if(k==='A')P(e.mat,s,'07:00',tt(900+late));else if(k==='B')P(e.mat,s,'15:00',tt(1380+Math.min(late,30)));
   else P(e.mat,s,e.h1,e.h2,e.h3,night?'22:00':tt(mm(e.h4)+late));}
 // 4) apuração com todos os dias no passado
 T.setNH('2028-01-20');
 const agg={pm:0,dias:0,rep:0,repMin:99,domMes:0,h50:0,h100:0,fo:0,hdesc:0,hmes:0,v:{},a:{}};
 for(const e of emps)for(const ym of T.MESES){const o=ev(e,ym);const R=T.rng(ym);if(!R.full)continue;agg.pm++;agg.dias+=o.trab;agg.rep+=o.rep;agg.repMin=Math.min(agg.repMin,o.rep);agg.domMes+=o.dom;agg.h50+=o.he50;agg.h100+=o.he100;agg.hdesc+=o.hdesc;agg.hmes+=o.hmes;agg.hfer=(agg.hfer||0)+o.hfer;
   agg.fo+=Object.values(o.D).filter(d=>d.de!=null&&d.de>=R.a&&d.de<=R.b).length;
   for(const x of o.al){if(x.sev==='i')continue;const t=x.txt.replace(/\d+h\d+|\d+/g,'#').replace(/ \(.*$/,'').replace(/ até .*$/,'').replace(/: pagar.*$/,'');const B=x.sev==='v'?agg.v:agg.a;(B[t]=B[t]||{n:0,m:new Set()}).n++;B[t].m.add(ym)}}
 // cobertura dos plantões
 let cov=null;if(!ty.acion&&ty.ciclo.startsWith('PL')){cov={min:99,max:0,bad:0};for(let n=D0;n<=D1;n++){const cnt={A:0,B:0,T:0};for(const e of emps){const L=c.p.length,k=c.p[(((n-dn('2026-12-14'))+e.off)%L+L)%L];if(k!=='F')cnt[k]++}
   const need=ty.ciclo.startsWith('PL16')?(cnt.A===2&&cnt.B===2):(cnt.T===2);if(!need)cov.bad++}}
 const fmt=B=>Object.entries(B).map(([t,v])=>({t,n:v.n,meses:[...v.m].sort().map(x=>x.slice(5)+'/'+x.slice(2,4)).join(' ')}));
 res.push({tipo:ty.k,reg,pessoasMes:agg.pm,diasMes:(agg.dias/agg.pm).toFixed(1),repMes:(agg.rep/agg.pm).toFixed(1),repMin:agg.repMin,domMes:(agg.domMes/agg.pm).toFixed(2),hSem:(agg.hmes/agg.pm*7/30.42).toFixed(1),h50:agg.h50.toFixed(1),h100:agg.h100.toFixed(1),fo:agg.fo,hdesc:agg.hdesc,hfer:(agg.hfer||0).toFixed(1),cov,v:fmt(agg.v),a:fmt(agg.a)})}
return res})()
