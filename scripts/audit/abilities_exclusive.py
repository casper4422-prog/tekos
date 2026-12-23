# Some wiki pages cover several creatures and mark an attack "exclusiveTo" one of them. Keep only a creature's own. Runs after the fill + S- scripts.
import json,re
R='/home/claude/tekos/'; d=json.load(open(R+'data/species.json')); P=json.load(open('/tmp/ref2/pages.json'))
def ex(t):
    o={}
    for m in re.finditer(r'\{\{\s*AttackInfo\s*\|\s*([^|\n<]+?)\s*(?=[|<\n])',t):
        b=t[m.end():m.end()+260]; x=re.search(r'exclusiveTo\s*=\s*([^|\n]+)',b.split('{{AttackInfo')[0]); 
        if x: o[m.group(1).strip()]=[s.strip() for s in x.group(1).split(',')]
    return o
k=lambda s:frozenset(re.findall('[a-z]+',s.lower()))-{'wyvern','crystal'}
seen=set()
for n,e in d.items():
    like=(e.get('audit',{}).get('fill') or {}).get('sameAsNormal'); p=P.get(like or n,{})
    x=ex(p.get('text','') or '')
    if not x or not e.get('attackTypes'): continue
    if p['title'] not in seen: seen.add(p['title']); print('##',p['title'],x)
    core=re.sub(r'^(S-|X-|R-|Aberrant |Tek |Zombie |Skeletal )','',n)
    new=[a for a in e['attackTypes'] if a not in x or any(k(v)==k(core) or key==core for v in x[a] for key in [v])]
    if new!=e['attackTypes']: print(n,'dropped',[a for a in e['attackTypes'] if a not in new],'kept',new); e['attackTypes']=new
for e in d.values():
    if e.get('specialAbilities'): e['specialAbilities']=['Gender Rivalry' if a=='Gender Rivarly' else a for a in e['specialAbilities']]
json.dump(d,open(R+'data/species.json','w'),indent=1,ensure_ascii=False)
