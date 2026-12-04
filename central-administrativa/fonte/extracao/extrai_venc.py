# Vencimentos da locação a partir do BD Contas a Pagar e Baixados (sem nomes: só datas, ligadas ao locador codificado e ao imóvel).
#   py -3.13 extrai_venc.py <cp.xlsx> <central.html completo (com o bloco de dados)> <sal-locacao.txt> <saída.json>
# Saída: {"gerado":"AAAA-MM-DD","alu":{g:{"p":[datas pagas],"a":[vencimentos em aberto]}},"imv":{id:{"agu":{...},"ene":{...}}}}
#   alu  → por locador (g = código do locador, o mesmo do LOC.imv): todos os imóveis do locador usam o mesmo dia
#   agu  → por imóvel, ligado pela matrícula de água (MAT.) ou pelo nome do imóvel "(NOME/CT 127)" no histórico
#   ene  → por imóvel, ligado pela UC (nova ou antiga)
# "p" = dias em que a conta foi paga (baixa), os 6 mais recentes; "a" = vencimento real das contas ainda em aberto.
import sys,openpyxl,json,re,hashlib,unicodedata,datetime,collections
CP,HTML,SALP,OUT=sys.argv[1:5]
SAL=open(SALP,'rb').read()
def norm(s):s=unicodedata.normalize('NFKD',str(s or '')).encode('ascii','ignore').decode().upper();return re.sub(r'\s+',' ',re.sub(r'[^A-Z0-9 ]',' ',s)).strip()
def gid(nome):return hashlib.sha256(SAL+norm(nome).encode()).hexdigest()[:8]
dig=lambda s:re.sub(r'\D','',str(s or ''))
def dt(v):
  if not v:return None
  if isinstance(v,(datetime.datetime,datetime.date)):return v.strftime('%Y-%m-%d')
  m=re.match(r'(\d{1,2})[-/](\d{1,2})[-/](\d{4})',str(v));return '%s-%02d-%02d'%(m.group(3),int(m.group(2)),int(m.group(1))) if m else None
h=open(HTML,encoding='utf8').read();A='<script id="dados" type="application/json">';i=h.index(A)+len(A);D=json.loads(h[i:h.index('</script>',i)])
imv=[x for x in D['loc']['imv']]
ws=openpyxl.load_workbook(CP,data_only=True,read_only=True).worksheets[0];R=list(ws.iter_rows(values_only=True))
k=0
while R[k][0] is None:k+=1
hc=[norm(x).replace(' ','_') for x in R[k]];rows=[dict(zip(hc,r)) for r in R[k+1:] if any(r)]
ANA={'03 02 01 LOCACAO DE IMOVEIS':'alu','03 08 02 ENERGIA':'ene','03 08 01 AGUA':'agu'}
docs={}
for r in rows:
  t=ANA.get(norm(r.get('DESC_GER_ANALI')))
  if not t:continue
  hist=norm(r.get('HISTORICO'))
  if t=='alu' and 'CAU' in hist[:40]:continue          # caução não é aluguel
  bx=dt(r.get('BAIXA'));vc=None if bx else (dt(r.get('VENCIMENTO')) or dt(r.get('DATAPREVBAIXA')))
  if not bx and not vc:continue
  key=(t,r.get('DOCUMENTO'),r.get('REFERENCIA'))      # o mesmo documento vem rateado em vários centros de custo
  hr=unicodedata.normalize('NFKD',str(r.get('HISTORICO') or '')).encode('ascii','ignore').decode().upper()
  docs.setdefault(key,{'t':t,'h':hist,'hr':hr,'g':gid(r.get('FORNECEDOR')),'bx':bx,'vc':vc})
# ligações
porMat={};porUC={};porNome=collections.defaultdict(list)
for x in imv:
  m=dig(x.get('ucag'))
  if len(m)>=5:porMat[m]=x['id']
  for u in (x.get('ucn'),x.get('uca')):
    if len(dig(u))>=6:porUC[dig(u)]=x['id']
  porNome[re.sub(r'[^A-Z0-9]','',norm(x.get('im')))+'|'+dig(x.get('ct'))].append(x['id'])
def peloNome(hh):
  m=re.search(r'\(([^()]*?)\s*/\s*CT\s*(\d+)\s*\)',hh)
  if not m:return None
  c=porNome.get(re.sub(r'[^A-Z0-9]','',m.group(1))+'|'+m.group(2));return c[0] if c and len(c)==1 else None
def mat(hh):
  m=re.search(r'MAT\s*([\d ]{4,})',hh)
  if not m:return None
  md=dig(m.group(1))
  for k_,v in porMat.items():
    if md==k_ or (len(md)>=6 and (k_.startswith(md) or md.startswith(k_))):return v
alu=collections.defaultdict(lambda:{'p':set(),'a':set()});por=collections.defaultdict(lambda:collections.defaultdict(lambda:{'p':set(),'a':set()}))
for d in docs.values():
  if d['t']=='alu':alvo=alu[d['g']]
  elif d['t']=='agu':
    iid=mat(d['h']) or peloNome(d['hr'])
    if not iid:continue
    alvo=por[iid]['agu']
  else:
    iid=next((porUC[dig(u)] for u in re.findall(r'\d[\d ]{5,}\d',d['h']) if dig(u) in porUC),None) or peloNome(d['hr'])
    if not iid:continue
    alvo=por[iid]['ene']
  if d['bx']:alvo['p'].add(d['bx'])
  if d['vc']:alvo['a'].add(d['vc'])
fim=lambda o:{'p':sorted(o['p'])[-6:],'a':sorted(o['a'])[-3:]}
out={'gerado':datetime.date.today().isoformat(),'fonte':'BD Contas a Pagar e Baixados',
     'alu':{g:fim(o) for g,o in alu.items()},'imv':{i:{t:fim(o) for t,o in v.items()} for i,v in por.items()}}
json.dump(out,open(OUT,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
at=[x for x in imv if x.get('st')=='ATIVO'];gs={x.get('g') for x in at}
print('locadores com histórico:',sum(1 for g in gs if g in out['alu']),'de',len(gs),'| imóveis ativos com luz:',sum(1 for x in at if 'ene' in out['imv'].get(x['id'],{})),'| com água:',sum(1 for x in at if 'agu' in out['imv'].get(x['id'],{})),'| ativos:',len(at))
