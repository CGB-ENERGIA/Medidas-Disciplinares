(()=>{const {T,S,E,reset,put,P,A:AJ,ev}=window.__L;const dn=T.dn,ds=T.ds,wd=T.wd;
let seed=12345;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;const pick=a=>a[Math.floor(rnd()*a.length)];
const mm=t=>{const[h,m]=t.split(':').map(Number);return h*60+m};const tt=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const WORK=new Set(['T','AR','TF']),REST=new Set(['F','SA','FC','FO']),AUS=new Set(['FER','AF','FJ','FI','SB']);
const eomI=n=>{const s=ds(n);const[y,m]=s.split('-').map(Number);return Date.UTC(y,m,0)/864e5};
const fails={};const F=(k,d)=>{(fails[k]=fails[k]||[]).push(d)};let checks=0,cases=0;const counts={};const C_=k=>counts[k]=(counts[k]||0)+1;
for(let it=0;it<600;it++){
 const ym=pick(T.MESES);const[y,m]=ym.split('-').map(Number);const ma=Date.UTC(y,m-1,1)/864e5,mb=Date.UTC(y,m,0)/864e5;
 const ref=ds(ma+Math.floor(rnd()*(mb-ma+20)));reset(ref);
 const h1=pick(['07:00','08:00','06:30']),len=pick([504,480,510,540,600]);const h2=tt(mm(h1)+300),h3=tt(mm(h1)+300+pick([60,120,30])),h4=tt(mm(h3)+len-300);
 const e=put(E({ciclo:pick(['5x2-SD','DS-SEG','SS-ROD','SS-QZ']),sexo:pick(['M','F']),regime:pick(['CC','EQ']),desloc:Math.floor(rnd()*4),h1,h2,h3,h4,dest:pick(['pagar','banco']),base:pick(['Bacabal','Pedreiras'])}));
 if(rnd()<.3)S.fer.push({id:'m',data:ds(ma+Math.floor(rnd()*28)),desc:'mun',base:'Bacabal'});
 const A0=Math.max(ma,dn('2026-12-16'))-35,B0=mb+15;const noPunch=rnd()<.1;
 const baseI=n=>{const c=S.cic.find(x=>x.id===e.ciclo);const i=(((n-dn('2026-12-14'))+7*e.desloc)%28+28)%28;const k=c.p[i]==='T'?'T':'F';const s=ds(n);return k==='T'&&S.fer.some(f=>f.data===s&&(f.base==='Todas'||f.base===e.base))?'FE':k};
 for(let n=A0;n<=B0;n++){const s=ds(n);
  if(rnd()<.04)AJ("1",s,{c:pick(['FER','AF','FJ','FI','SA','FC','T','F']),t:1,em:rnd()<.3});else if(rnd()<.03)AJ("1",s,{em:true});
  if(noPunch)continue;const b=baseI(n);const r=rnd();
  if(b==='T'){if(r<.85){const j=Math.floor(rnd()*40)-20;P('1',s,tt(mm(h1)+Math.floor(rnd()*10)),h2,h3,tt(Math.min(1430,mm(h4)+j)))}else if(r<.92){P('1',s,h1,h2,h3,tt(Math.min(1430,mm(h4)+60+Math.floor(rnd()*300))))}else if(r<.94){P('1',s,h1,tt(mm(h1)+30+Math.floor(rnd()*600)))}else if(r<.95)P('1',s,h1,h2,h3)}
  else if(r<.15){const st=360+Math.floor(rnd()*600);P('1',s,tt(st),tt(Math.min(1439,st+60+Math.floor(rnd()*600))))}}
 const o=ev(e,ym);cases++;
 // independent model
 const R={a:Math.max(ma,dn('2026-12-16')),b:Math.min(mb,dn('2028-01-15'))};const full=ma>=dn('2026-12-16')&&mb<=dn('2028-01-15');const A=R.a-35,B=mb+15,NH=dn(ref);
 const D={};let any=false;
 for(let n=A;n<=B;n++){const s=ds(n),aj=S.aj['1']?.[s],b=baseI(n),pc=aj&&aj.c?aj.c:b,p=(S.pt['1']?.[s]||[]).map(mm).sort((x,y)=>x-y);D[n]={s,aj,b,pc,p,wk:p.length>0};if(p.length)any=true}
 for(let n=A;n<=B;n++){const d=D[n];d.c=d.wk?(REST.has(d.pc)?'AR':d.pc==='FE'?'TF':'T'):(d.pc==='T'&&n<NH&&any?'SB':d.pc)}
 const used=new Set();
 for(let n=A;n<=B;n++){const d=D[n];if(d.c!=='AR')continue;const pz=e.regime==='EQ'?n+10:eomI(n);d.pz=pz;let f=null;
  const st=e.regime==='EQ'?n+1:dn(d.s.slice(0,8)+'01');
  for(let k=Math.max(A,st);k<=Math.min(B,pz);k++){const x=D[k];if(!used.has(k)&&x.aj&&x.aj.c==='FC'&&!x.wk){f=k;break}}
  if(f===null)for(let k=n+1;k<=Math.min(B,pz);k++){const x=D[k];if(!used.has(k)&&!x.wk&&(x.c==='T'||x.c==='SB')){f=k;x.c=k>=NH?'FO':'FC';break}}
  if(f!==null){used.add(f);d.f=f}}
 const c=n=>D[n].c;
 // 1 codes
 for(let n=ma;n<=mb;n++){checks++;if(o.codes[n]!==c(n))F('codigos',{it,ym,ref,dia:ds(n),motor:o.codes[n],modelo:c(n)})}
 // 2 seven consecutive
 let run=0;const sev=new Set();for(let n=A;n<=R.b;n++){run=WORK.has(c(n))?run+1:0;if(n>=R.a&&run===7)sev.add(n)}
 const es=new Set(o.al.filter(x=>x.txt.includes('7º dia')).map(x=>x.dia));checks++;if(sev.size!==es.size||[...sev].some(n=>!es.has(n)))F('7dias',{it,ym,sev:[...sev].map(ds),es:[...es].map(ds)});if(sev.size)C_('7 dias seguidos');
 // 3 weeks zero rest / sunday rule / sobreaviso
 const N=e.sexo==='F'?2:4;let worksSun=false;for(let n=A;n<=R.b;n++)if(wd(n)===6&&WORK.has(c(n)))worksSun=true;
 let wz=0,ds_=0,sa_=0;for(let mo=R.a-wd(R.a);mo<=R.b;mo+=7){const su=mo+6;if(su<R.a||su>R.b)continue;let r=0,w=0,sa=0,lv=0;for(let k=mo;k<=su;k++){const x=c(k);if(REST.has(x))r++;if(WORK.has(x))w++;if(x==='SA')sa++;if(x==='FER'||x==='AF')lv++}
  if(r===0&&w>0&&!lv)wz++;if(sa>0&&r-sa<1)sa_++;if(worksSun&&WORK.has(c(su))){let okk=false;for(let j=0;j<N;j++)if(!WORK.has(c(su-7*j)))okk=true;if(!okk)ds_++}}
 checks+=3;if(wz!==o.al.filter(x=>x.txt==='Semana sem nenhum repouso').length)F('semana sem repouso',{it,ym,wz});if(wz)C_('semana sem repouso');
 if(ds_!==o.al.filter(x=>x.txt.startsWith('Sem domingo')).length)F('domingo',{it,ym,ds_,motor:o.al.filter(x=>x.txt.startsWith('Sem domingo')).length});if(ds_)C_('regra do domingo');
 if(sa_!==o.al.filter(x=>x.txt.startsWith('Sobreaviso em todos')).length)F('sobreaviso',{it,ym,sa_});if(sa_)C_('sobreaviso');
 // 4 daily: >10h, interjornada, 100%, 50%
 const H={ent:mm(e.h1),pm:mm(e.h2)-mm(e.h1)+mm(e.h4)-mm(e.h3)};let d10=0,ij=0,h100=0,h50=0,n100=0,bh={},hm_=0;
 for(let n=R.a;n<=R.b;n++){const d=D[n];if(!d.wk)continue;let w=0;for(let i=0;i+1<d.p.length;i+=2)w+=d.p[i+1]-d.p[i];
  if(w>600)d10++;
  if(d.c==='T'||d.c==='TF')hm_+=w/60;
  if(d.c==='T'&&e.regime!=='EQ'){const df=w-H.pm;if(df>0){if(e.dest==='banco')bh[d.s]=df/60;else h50+=df/60}else if(df<0&&e.dest==='banco')bh[d.s]=df/60}
  if(d.c==='AR'){if(d.f!=null)h50+=Math.max(0,w-H.pm)/60;else{h100+=w/60;n100++}}
  const nd=D[n+1];if(nd){let ns=nd.wk?nd.p[0]+1440:nd.c==='T'?H.ent+1440:null;if(ns!=null&&ns-d.p[d.p.length-1]<660)ij++}}
 if(e.regime==='EQ'&&full){const nd=mb-ma+1,lim=nd<=29?168:nd===30?176:184;if(hm_>lim)h50+=hm_-lim}
 checks+=5;if(d10!==o.al.filter(x=>x.txt.includes('(limite 10h)')).length)F('limite 10h',{it,ym,d10});if(d10)C_('dia acima de 10h');
 if(ij!==o.al.filter(x=>x.txt.startsWith('Interjornada')).length)F('interjornada',{it,ym,ij,motor:o.al.filter(x=>x.txt.startsWith('Interjornada')).map(x=>x.quando)});if(ij)C_('interjornada');
 if(Math.abs(h100-o.he100)>1e-6||n100!==o.al.filter(x=>x.txt.includes('com 100%')).length)F('100%',{it,ym,h100,m:o.he100});if(n100)C_('repouso sem folga (100%)');
 if(Math.abs(h50-o.he50)>1e-6)F('HE 50%',{it,ym,h50,m:o.he50});if(h50)C_('horas extras 50%');
 if(JSON.stringify(Object.keys(bh).sort().map(k=>[k,bh[k].toFixed(4)]))!==JSON.stringify(Object.keys(o.bh).sort().map(k=>[k,o.bh[k].toFixed(4)])))F('banco',{it,ym});if(Object.keys(bh).length)C_('banco de horas');
 // 5 monthly minimum
 let rep=0,aus=0,comp=false;for(let n=R.a;n<=R.b;n++){const x=c(n);if(REST.has(x))rep++;if(AUS.has(x))aus++;if(x==='AR'||x==='FC'||x==='FO')comp=true}
 for(let mo=R.a-wd(R.a);mo<=R.b;mo+=7){const su=mo+6;if(su<R.a||su>R.b)continue;let r=0,w=0,au=0;for(let k=mo;k<=su;k++){const x=c(k);if(REST.has(x))r++;if(WORK.has(x))w++;if(AUS.has(x))au++}if(r<2&&w>0&&!au)comp=true}
 const min=Math.ceil(2*(R.b-R.a+1)/7);const expV=full&&rep<min&&(e.regime==='EQ'||comp)&&aus===0,expA=full&&rep<min&&(e.regime==='EQ'||comp)&&aus>0;
 const gotV=o.al.some(x=>x.sev==='v'&&x.txt.includes('repousos no mês')),gotA=o.al.some(x=>x.sev==='a'&&x.txt.includes('mínimos'));checks++;
 if(expV!==gotV||expA!==gotA||rep!==o.rep)F('mínimo mensal',{it,ym,rep,orep:o.rep,min,expV,gotV,expA,gotA});if(expV)C_('mínimo mensal (violação)');if(expA)C_('mínimo mensal (atenção)');
 // 6 folga invariants
 for(let n=R.a;n<=R.b;n++){const d=o.D[n];if(d.c!=='AR'||d.folga==null)continue;checks++;const f=d.folga,fd=o.D[f];
  if(!(f<=d.prazo&&!fd.wk&&(fd.c==='FO'||fd.c==='FC')&&(e.regime==='EQ'?f>n:true)))F('folga válida',{it,ym,ar:ds(n),f:ds(f)});C_('folga obrigatória agendada')}
 const fs=Object.values(o.D).filter(d=>d.folga!=null).map(d=>d.folga);checks++;if(new Set(fs).size!==fs.length)F('folga duplicada',{it,ym});
}
return{cases,checks,counts,fails:Object.fromEntries(Object.entries(fails).map(([k,v])=>[k,{n:v.length,ex:v.slice(0,3)}]))}})()
