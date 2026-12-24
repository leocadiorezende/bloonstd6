import json, sys, os, shutil, unicodedata, re
sys.path.insert(0, '/home/claude/w')
from gen import build, texto, DIF
from loc import pt, en
from curated import CUR, COMO_LER_EXTRA
REPO = '/home/claude/bloonstd6/BloonsTD6-mapas'
V = '58.2.12456'
ms = json.load(open('/home/claude/w/mapset.json'))['Maps']['items']
ORDER = [m for m in ms if not m['isDebug'] and not m['isBrowserOnly']]
def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')
def keyof(mid): return mid.lower().replace('#', '-')
def run(nums):
    data = json.load(open(f'{REPO}/dados-mapas.json', encoding='utf-8'))
    recs = {m['numero']: m for m in data['mapas']}
    for n in nums:
        mm = ORDER[n-1]; mid = mm['id']; key = keyof(mid)
        nome = pt(mid); nen = en(mid); cur = CUR.get(key, {}); cur['id_jogo'] = mid
        if n <= 3:
            img = f"{n:02d}-{slug(nome)}__3-areas.png"; size = (1920, 1382)
            if key == 'tutorial': img = '01-campo-dos-simios__3-areas.png'
        else:
            img = f"{n:02d}-{slug(nome)}__3-areas.jpg"
            from PIL import Image
            shutil.copy(f'/home/claude/w/jpg/{key}.jpg', f'{REPO}/{img}')
            size = Image.open(f'{REPO}/{img}').size
        rec, o = build(key, n, nome, nen, DIF[mm['difficulty']], bool(mm['hasWater']), cur, img, size)
        rec['_texto'] = texto(rec, o)
        recs[n] = rec
    allr = [recs[k] for k in sorted(recs)]
    txt = ['ANOTAÇÕES DOS MAPAS — Bloons TD 6', f'Gerado a partir dos arquivos de dados do próprio jogo (versão {V}).', '']
    cache = json.load(open('/home/claude/w/textos.json')) if os.path.exists('/home/claude/w/textos.json') else {}
    for r in allr:
        t = r.pop('_texto', None)
        if t is not None: cache[str(r['numero'])] = t
    json.dump(cache, open('/home/claude/w/textos.json', 'w'), ensure_ascii=False)
    txt += [cache[k] for k in sorted(cache, key=int)]
    data2 = {'versao_jogo': V, 'como_ler': COMO_LER_EXTRA, 'mapas': allr}
    json.dump(data2, open(f'{REPO}/dados-mapas.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    open(f'{REPO}/anotacoes.txt', 'w', encoding='utf-8').write('\n'.join(txt))
if __name__ == '__main__':
    a, b = int(sys.argv[1]), int(sys.argv[2]); run(range(a, b + 1))
