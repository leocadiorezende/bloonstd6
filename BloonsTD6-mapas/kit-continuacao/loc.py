import xml.etree.ElementTree as ET,functools
@functools.lru_cache(None)
def table(lang):
    root=ET.parse(f'/home/claude/exp/{lang}.txt').getroot(); d={}
    for t in root.iter('T'):
        i=t.get('id')
        if i and i not in d: d[i]=(t.text or '').strip()
    return d
def pt(k,default=None): return table('Portuguese').get(k,default)
def en(k,default=None): return table('English').get(k,default)
