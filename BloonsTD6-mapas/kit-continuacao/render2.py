import json,sys,os,numpy as np
from PIL import Image,ImageDraw
from render import font,X0,X1,Z0,Z1
C={2:(0,200,0,110),1:(0,110,255,140),3:(230,0,0,140),0:(255,220,0,150),5:(255,0,255,120)}
def render_areas(o,texpath,fitp,outpath,removable_paths=(),maxkb=490):
    sx,ox,sz,oz=fitp
    T0=lambda q:(sx*q[0]+ox, sz*q[1]+oz)
    a,b=T0((X0,Z1)),T0((X1,Z0))
    src=Image.open(texpath).convert('RGB')
    # pad if crop goes outside the texture
    im=src.crop((int(a[0]),int(a[1]),int(b[0]),int(b[1])))
    W=1920; k=W/im.width; kz=1382/im.height; im=im.resize((W,1382),Image.LANCZOS)
    T=lambda q:((sx*q[0]+ox-int(a[0]))*k,(sz*q[1]+oz-int(a[1]))*kz)
    ppu=sx*k
    base=o.get('base',2)
    import numpy as np
    A=[x for x in o['areas'] if not x['disabled'] and x['active']]
    PR={2:0,1:1,3:2,0:3}
    lab=Image.new('L',im.size,base if base in C else 2); dl=ImageDraw.Draw(lab)
    trk=Image.new('L',im.size,0); dt=ImageDraw.Draw(trk)
    def shapes(x,dd,val):
        if x['blocker'] and x['circles']:
            for cx,cz,r in x['circles']:
                X,Y=T((cx,cz)); R=r*ppu; R2=r*abs(sz)*kz; dd.ellipse([X-R,Y-R2,X+R,Y+R2],fill=val)
        else:
            for p in x['polys']: dd.polygon([T(q) for q in p],fill=val)
    for x in sorted([x for x in A if x['type'] in PR], key=lambda x:(round(x.get('ymax',0),1), PR[x['type']])):
        shapes(x,dl,x['type'])
        if x['type']==0: shapes(x,dt,1)
    L=np.array(lab); Tm=np.array(trk)>0
    L[(L==3)&Tm]=0   # proibido por cima da pista: mostra a pista (nos dois não pode macaco)
    rgba=np.zeros(L.shape+(4,),np.uint8)
    for t,col in C.items(): rgba[L==t]=col
    lay=Image.fromarray(rgba,'RGBA')
    out=Image.alpha_composite(im.convert('RGBA'),lay)
    d2=ImageDraw.Draw(out)
    hasrem=False
    for x in A:
        if any(x['gopath'].startswith(rp+'/') or x['gopath']==rp for rp in removable_paths):
            hasrem=True
            for p in x['polys']: d2.line([T(q) for q in p]+[T(p[0])],fill=(255,0,255,255),width=5)
            for cx,cz,r in (x['circles'] if x['blocker'] else []):
                X,Y=T((cx,cz)); R=r*ppu; R2=r*abs(sz)*kz; d2.ellipse([X-R,Y-R2,X+R,Y+R2],outline=(255,0,255,255),width=5)
    F2=font(28)
    leg=[((0,200,0),'Terra (pode macaco)'),((0,110,255),'Água (só macaco de água)'),((230,0,0),'Proibido (árvores/obstáculos)'),((255,220,0),'Pista dos balões')]
    if hasrem: leg.append(((255,0,255),'Removível (pagando)'))
    y=20; d2.rectangle([16,12,560,20+len(leg)*44],fill=(0,0,0,170))
    for col,txt in leg:
        d2.rectangle([28,y+4,60,y+34],fill=col); d2.text((72,y),txt,font=F2,fill=(255,255,255)); y+=44
    rgb=out.convert('RGB')
    for w in (1920,1760,1600,1440,1280):
        im2=rgb if w==1920 else rgb.resize((w,round(1382*w/1920)),Image.LANCZOS)
        im2.save(outpath,'JPEG',quality=80)
        if os.path.getsize(outpath)<=maxkb*1024: break
    return os.path.getsize(outpath),im2.size
