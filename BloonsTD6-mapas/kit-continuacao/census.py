import json,glob,os,collections
G=json.load(open('/home/claude/bloonstd6/BloonsTD6-mapas/dados-gerais.json'))['macacos_e_herois']
Z='/home/claude/z1/Towers'
def T(x): return x.get('$type','').split(',')[0].split('.')[-1] if isinstance(x,dict) else ''
cnt=collections.Counter(); where=collections.defaultdict(set)
def files(m):
    b=m['id']
    if m['categoria']=='heroi':
        return [f'{Z}/{b}/{b}.json']+[f'{Z}/{b}/{b} {i}.json' for i in range(2,21)]
    out=[f'{Z}/{b}/{b}.json']
    for p in range(3):
        for t in range(1,6):
            c=[0,0,0]; c[p]=t; out.append(f'{Z}/{b}/{b}-{"".join(map(str,c))}.json')
    return out
def walk(x,ctx,f):
    if isinstance(x,dict):
        t=T(x)
        if t: cnt[(ctx,t)]+=1; where[(ctx,t)].add(os.path.basename(f))
        for k,v in x.items():
            if k=='behaviors': nctx=t or ctx
            else: nctx=ctx
            walk(v,nctx if k=='behaviors' else ctx,f)
    elif isinstance(x,list):
        for e in x: walk(e,ctx,f)
missing=[]
for m in G:
    for f in files(m):
        if not os.path.exists(f): missing.append(f); continue
        walk(json.load(open(f)),'Tower',f)
print('missing',missing[:20],len(missing))
json.dump({f'{a}|{b}':[n,sorted(where[(a,b)])[:3]] for (a,b),n in cnt.items()},open('census.json','w'),indent=0)
types=collections.Counter()
for (a,b),n in cnt.items(): types[b]+=n
print(len(types))
for t,n in types.most_common(): 
    if not any(s in t for s in ('Sound','Effect','Display','Reference','Animation')): print(n,t)
