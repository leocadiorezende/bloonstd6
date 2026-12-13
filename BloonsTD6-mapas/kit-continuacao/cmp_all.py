import sys,glob,os,json,io,contextlib,numpy as np
sys.path.insert(0,'/home/claude/w')
from cmp_rule import inside,rule_old,rule_h,rule_h3
from extract_y import extract
out={}
for b in sorted(glob.glob('/mnt/user-data/uploads/Full/map_*.bundle')):
    k=os.path.basename(b).split('_scenes')[0][4:]
    with contextlib.redirect_stdout(io.StringIO()): o=extract(os.path.basename(b))
    A=[a for a in o['areas'] if not a['disabled'] and a['active']]; base=o.get('base',2)
    d12={};d23={}
    for x in np.arange(-150,151,8):
        for z in np.arange(-112,113,8):
            r1=rule_old((x,z),base,A); r2=rule_h((x,z),base,A); r3=rule_h3((x,z),base,A)
            if r1!=r2: d12[f'{r1}->{r2}']=d12.get(f'{r1}->{r2}',0)+1
            if r2!=r3: d23[f'{r2}->{r3}']=d23.get(f'{r2}->{r3}',0)+1
    if d12 or d23: print(k,'old->h',d12,'| h->h3',d23,flush=True)
