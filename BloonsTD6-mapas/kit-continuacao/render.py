import json,sys,math,numpy as np
from PIL import Image,ImageDraw,ImageFont
X0,X1,Z0,Z1=-155,155,-115,115
def bez(p0,p1,p2,p3,n=16):
    return [tuple((1-t)**3*np.array(p0)+3*(1-t)**2*t*np.array(p1)+3*(1-t)*t*t*np.array(p2)+t**3*np.array(p3)) for t in np.linspace(0,1,n)]
def sample(p):
    N=p['nodes']
    if p['kind']=='BezierLineNodes':
        P=[n[1] for n in N]; out=[]
        for i in range(0,len(P)-3,3): out+=bez(*P[i:i+4])
        return out
    if p['kind']=='PolyLineNodes':
        out=[]
        for n in N:
            if n[2] and len(n[2])==4: out+=bez(*n[2])
            elif not n[0].startswith('Curve'): out.append(tuple(n[1]))
        return out
    return [tuple(n[1]) for n in N]
def font(sz):
    for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']:
        try: return ImageFont.truetype(f,sz)
        except: pass
    return ImageFont.load_default()
def render(key,tex,fitp,prefix,outdir):
    o=json.load(open(key+'.json')); sx,ox,sz,oz=fitp
    T0=lambda q:(sx*q[0]+ox, sz*q[1]+oz)
    a,b=T0((X0,Z1)),T0((X1,Z0))
    im=Image.open(tex).convert('RGB').crop((int(a[0]),int(a[1]),int(b[0]),int(b[1])))
    W=1920; k=W/im.width; im=im.resize((W,int(im.height*k)),Image.LANCZOS)
    T=lambda q:((sx*q[0]+ox-int(a[0]))*k,(sz*q[1]+oz-int(a[1]))*k)
    ppu=sx*k  # pixels per world unit (x)
    im.save(f'{outdir}/{prefix}__1-limpo.png')
    # ---- caminho
    c=im.copy(); d=ImageDraw.Draw(c,'RGBA'); F=font(34)
    cols=[(255,40,40),(40,120,255),(255,160,0),(160,0,255)]
    act=[p for p in o['paths'] if p['active'] and not p['hidden']]
    seen=[]
    for i,p in enumerate(act):
        pts=sample(p); key2=tuple(np.round(pts[0]+pts[-1],0))
        if key2 in seen and len(act)>1: continue
        seen.append(key2)
        P=[T(q) for q in pts]; col=cols[len(seen)-1]
        d.line(P,fill=col+(230,),width=10,joint='curve')
        # arrows every ~120px
        acc=0
        for j in range(1,len(P)):
            dx,dy=P[j][0]-P[j-1][0],P[j][1]-P[j-1][1]; L=math.hypot(dx,dy); acc+=L
            if acc>140 and L>0:
                acc=0; ux,uy=dx/L,dy/L; x,y=P[j]
                d.polygon([(x+ux*18,y+uy*18),(x-ux*12-uy*14,y-uy*12+ux*14),(x-ux*12+uy*14,y-uy*12-ux*14)],fill=(255,255,255,255),outline=col)
        def clampP(q):
            return (min(max(q[0],40),W-40),min(max(q[1],40),c.height-40))
        e=clampP(P[0]); s_=clampP(P[-1])
        for (pt,txt,cc) in ((e,'ENTRADA',(0,170,0)),(s_,'SAÍDA',(200,0,0))):
            d.ellipse([pt[0]-22,pt[1]-22,pt[0]+22,pt[1]+22],fill=cc+(255,),outline=(255,255,255),width=4)
            tx=min(max(pt[0]+28,10),W-200); ty=min(max(pt[1]-20,10),c.height-50)
            d.text((tx,ty),txt,font=F,fill=(255,255,255),stroke_width=4,stroke_fill=(0,0,0))
    c.save(f'{outdir}/{prefix}__2-caminho.png')
    # ---- areas
    base=o.get('base',2)
    lay=Image.new('RGBA',im.size,(0,0,0,0)); d=ImageDraw.Draw(lay)
    C={2:(0,200,0,110),1:(0,110,255,140),3:(230,0,0,140),0:(255,220,0,150),5:(255,0,255,120)}
    d.rectangle([0,0,W,im.height],fill=C.get(base,(0,200,0,110)))
    A=[x for x in o['areas'] if not x['disabled']]
    for t in (2,1):
        for x in A:
            if x['type']==t:
                for p in x['polys']: d.polygon([T(q) for q in p],fill=C[t])
    for x in A:
        if x['type']==3 and not (x['blocker'] and x['circles']):
            for p in x['polys']: d.polygon([T(q) for q in p],fill=C[3])
    for x in A:
        if x['blocker'] and x['circles']:
            for cx,cz,r in x['circles']:
                X,Y=T((cx,cz)); R=r*ppu; d.ellipse([X-R,Y-R,X+R,Y+R],fill=C[3])
    for x in A:
        if x['type']==0:
            for p in x['polys']: d.polygon([T(q) for q in p],fill=C[0])
    out=Image.alpha_composite(im.convert('RGBA'),lay)
    d2=ImageDraw.Draw(out); F2=font(28)
    leg=[((0,200,0),'Terra (pode macaco)'),((0,110,255),'Água (só macaco de água)'),((230,0,0),'Proibido (árvores/obstáculos)'),((255,220,0),'Pista dos balões')]
    y=20; d2.rectangle([16,12,520,20+len(leg)*44],fill=(0,0,0,170))
    for col,txt in leg:
        d2.rectangle([28,y+4,60,y+34],fill=col); d2.text((72,y),txt,font=F2,fill=(255,255,255)); y+=44
    out.convert('RGB').save(f'{outdir}/{prefix}__3-areas.png')
    return ppu
if __name__=='__main__':
    print(render(sys.argv[1],sys.argv[2],[float(v) for v in sys.argv[3:7]],sys.argv[7],sys.argv[8]))
