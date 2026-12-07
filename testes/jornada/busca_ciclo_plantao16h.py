import random,itertools
random.seed(3)
cols=sorted(set(itertools.permutations('AABBFF')))
def viol(p):
    L=42;s=p+p;v=0
    for i in range(L):
        if s[i]=='B' and s[i+1]=='A':v+=1
    run=0
    for ch in s:
        run=0 if ch=='F' else run+1
        if run>6:v+=1
    for w in range(6):
        if p[7*w:7*w+7].count('F')<2:v+=2
    sun=[p[7*w+6] for w in range(6)]*2;r=0
    for ch in sun:
        r=0 if ch=='F' else r+1
        if r>3:v+=1
    for i in range(42):
        for Ln,mn in ((28,8),(30,9),(31,9)):
            if (s+s)[i:i+Ln].count('F')<mn:v+=1
    return v
def score(p):
    s=p+p;sc=0
    for i in range(42):
        if s[i]=='F' and s[i+1]=='F':sc+=2
        if s[i] in 'AB' and s[i+1] in 'AB' and s[i]!=s[i+1]:sc-=1
    return sc
mk=lambda g:''.join(g[j][w] for w in range(6) for j in range(7))
sols=set()
for rest in range(300):
    g=[random.choice(cols) for j in range(7)]
    for it in range(4000):
        j=random.randrange(7);old=g[j];g[j]=random.choice(cols)
        if viol(mk(g))>viol(mk([*g[:j],old,*g[j+1:]])):g[j]=old
        if viol(mk(g))==0:sols.add(mk(g));break
print('sols',len(sols))
best=max(sols,key=score) if sols else None
print(best,score(best) if best else '')
if best:
    for w in range(6):print(best[7*w:7*w+7])
import math
bestall=None
for rest in range(60):
    g=[random.choice(cols) for j in range(7)];T=3.0
    cur=-100*viol(mk(g))+score(mk(g))
    for it in range(20000):
        j=random.randrange(7);old=g[j];g[j]=random.choice(cols);new=-100*viol(mk(g))+score(mk(g))
        if new>=cur or random.random()<math.exp((new-cur)/T):cur=new
        else:g[j]=old
        T=max(0.05,T*0.9997)
    p=mk(g)
    if viol(p)==0 and (bestall is None or score(p)>score(bestall)):bestall=p
print('BEST',bestall,score(bestall))
for w in range(6):print(bestall[7*w:7*w+7])
