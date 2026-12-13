import sys,numpy as np
from tex import find
for key in sys.argv[1:]:
    env,bytype,res,world=find(key)
    for r in res:
        W=world(r[4]); print(key,r[0],r[1],r[5],np.round(W[:3,3],3),np.round(W[:3,:3],3).tolist(), r[6],r[7], 'mesh',r[3].read_typetree()['m_Mesh'])
