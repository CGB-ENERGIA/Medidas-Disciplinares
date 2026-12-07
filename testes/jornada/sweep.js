(()=>{const {T,S,E,reset,put,ev,out}=window.__L;const R=[];
for(const ciclo of['5x2-SD','DS-SEG','SS-ROD','SS-QZ'])for(const sexo of['M','F'])for(const regime of['CC','EQ'])for(const desloc of[0,1,2,3]){
 reset('2026-12-01');const e=put(E({ciclo,sexo,regime,desloc}));
 for(const m of T.MESES){const o=ev(e,m);for(const a of o.al.filter(x=>x.sev==='v'))R.push({ciclo,sexo,regime,desloc,m,txt:a.txt.replace(/\d+/g,'#'),raw:a.txt,rep:o.rep,min:o.min})}}
const agg={};for(const r of R){const k=[r.ciclo,r.sexo,r.regime,r.txt].join(' | ');(agg[k]=agg[k]||{n:0,meses:new Set()}).n++;agg[k].meses.add(r.m)}
return Object.entries(agg).map(([k,v])=>({k,n:v.n,meses:[...v.meses].sort().join(' ')}))})()
