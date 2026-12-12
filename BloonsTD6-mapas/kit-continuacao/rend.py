import json,sys
from render2 import render_areas
def rem_paths(o): return [r['gopath'] for r in o.get('removeables',[])]
for k in sys.argv[2:]:
    o=json.load(open(f'out/{k}.json')); i=json.load(open(f'out/{k}_info.json'))
    fit=i.get('fit_manual') or i['fit_final']
    print(k,render_areas(o,i['tex'],fit,f'jpg/{k}.jpg',rem_paths(o)) if sys.argv[1]=='x' else '')
