from render import X0,X1,Z0,Z1
def lado(p):
    x,z=p
    if x<=X0: s='pela esquerda'; pos=z
    elif x>=X1: s='pela direita'; pos=z
    elif z>=Z1: s='por cima'; pos=x
    else: s='por baixo'; pos=x
    if s in('pela esquerda','pela direita'):
        t='em cima' if pos>40 else ('embaixo' if pos<-40 else 'no meio')
        t={'em cima':'na parte de cima','embaixo':'na parte de baixo','no meio':'no meio'}[t]
    else:
        t='à esquerda' if pos<-50 else ('à direita' if pos>50 else 'no meio')
        if -50<=pos<-10: t='um pouco à esquerda do meio'
        if 10<pos<=50: t='um pouco à direita do meio'
    return f'{s}, {t}'
