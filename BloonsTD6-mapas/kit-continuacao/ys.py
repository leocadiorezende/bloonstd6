import sys,glob,os,json
sys.path.insert(0,'/home/claude/w')
from extract_y import extract
import io,contextlib
res={}
for b in sorted(glob.glob('/mnt/user-data/uploads/Full/map_*.bundle')):
    k=os.path.basename(b).split('_scenes')[0][4:]
    with contextlib.redirect_stdout(io.StringIO()):
        o=extract(os.path.basename(b))
    res[k]=[(a['name'],a['type'],a['blocker'],round(a['ymin'],1),round(a['ymax'],1),a['disabled']) for a in o['areas']]
json.dump(res,open('ys.json','w'))
