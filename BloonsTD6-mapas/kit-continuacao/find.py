import json,sys
def T(x): return x.get('$type','').split(',')[0].split('.')[-1] if isinstance(x,dict) else ''
def walk(x,path,want,out):
    if isinstance(x,dict):
        t=T(x)
        if t in want: out.append((path,t))
        for k,v in x.items(): walk(v,path+'/'+k+('<'+T(v)+'>' if isinstance(v,dict) and T(v) else ''),want,out)
    elif isinstance(x,list):
        for i,e in enumerate(x): walk(e,path+f'[{i}]'+('<'+T(e)+'>' if isinstance(e,dict) else ''),want,out)
d=json.load(open(sys.argv[1])); out=[]
walk(d,'',set(sys.argv[2].split(',')),out)
for p,t in out[:40]: print(t,'@',p[:400])
