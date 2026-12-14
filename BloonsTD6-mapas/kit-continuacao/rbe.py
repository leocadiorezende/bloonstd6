import json,glob,os
B='/home/claude/z1/Bloons'
IDX={}
for f in glob.glob(B+'/*/*.json'):
    d=json.load(open(f)); IDX[d['id']]=d
def T(x): return x.get('$type','').split(',')[0].split('.')[-1]
def children(b):
    for x in b['behaviors']:
        if T(x)=='SpawnChildrenModel': return x['children']
    return []
def cashself(b):
    for x in b['behaviors']:
        if T(x)=='DistributeCashModel': return x['cash']
    return 0
def ramp(r):
    if r<=80: return 1.0
    if r<=100: return 1+0.02*(r-80)
    if r<=124: return 1.4+0.05*(r-100)
    if r<=150: return 2.6+0.15*(r-124)
    return None
def rbe(bid,r=0,mode='nenhum'):
    """mode: 'nenhum' (sem regras 81+), 'sceram' (super cerâmica com 1 linha), 'todos1' (todo balão abaixo de MOAB solta 1 de cada tipo)"""
    b=IDX[bid]; h=b['maxHealth']; ch=children(b)
    if r>=81 and mode!='nenhum':
        if b['isMoab']: h=h*ramp(r)
        if b['baseId']=='Ceramic':
            h=h*6
        if not b['isMoab']:
            if b['baseId']=='Ceramic' or mode=='todos1':
                ch=ch[:1]
    return h+sum(rbe(c,r,mode) for c in ch)
def cash(bid):
    b=IDX[bid]; return cashself(b)+sum(cash(c) for c in children(b))
