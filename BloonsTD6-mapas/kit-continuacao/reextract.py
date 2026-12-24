import sys,json,glob,os,io,contextlib
sys.path.insert(0,'/home/claude/w')
from extract import extract
for k in sys.argv[1:]:
    b=os.path.basename(glob.glob(f'/mnt/user-data/uploads/Full/map_{k}_scenes_all_*.bundle')[0])
    with contextlib.redirect_stdout(io.StringIO()): o=extract(b)
    json.dump(o,open(f'/home/claude/w/out/{k}.json','w'))
    print(k,end=' ',flush=True)
