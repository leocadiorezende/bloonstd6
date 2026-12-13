import json,glob,os,collections,sys
Z='/home/claude/z1/Towers'
want=set(sys.argv[1:])
seen={}
def T(x): return x.get('$type','').split(',')[0].split('.')[-1] if isinstance(x,dict) else ''
def walk(x):
    if isinstance(x,dict):
        t=T(x)
        if t in want and t not in seen:
            seen[t]={k:(v if not isinstance(v,(dict,list)) else ('<'+T(v)+'>' if isinstance(v,dict) else f'[{len(v)}]')) for k,v in x.items() if k!='$type'}
        for v in x.values(): walk(v)
    elif isinstance(x,list):
        for e in x: walk(e)
for f in sorted(glob.glob(Z+'/*/*.json')):
    walk(json.load(open(f)))
    if len(seen)==len(want): break
for t,v in seen.items(): print(t, json.dumps(v)[:600])
