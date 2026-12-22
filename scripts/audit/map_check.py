# One map's spawn check: spawn table + mod creatures vs data/species.json, both ways. Read-only.
#   python3 -I scripts/audit/map_check.py "Scorched Earth/ASA" "Scorched Earth"
import sys,json,re,collections,urllib.request,urllib.parse
page,mapname=sys.argv[1:3]
def raw(n):
    q=urllib.parse.urlencode(dict(action='query',prop='revisions',rvprop='content|timestamp',rvslots='main',redirects=1,titles=n,format='json'))
    r=json.load(urllib.request.urlopen(urllib.request.Request('https://ark.wiki.gg/api.php?'+q,headers={'User-Agent':'TekOS-species-audit/1.0'}),timeout=60))
    p=list(r['query']['pages'].values())[0]['revisions'][0]; return p['timestamp'],p['slots']['main']['*']
R='/home/claude/tekos/'; src=open(R+'scripts/audit/maps.py').read(); ns={}
exec('import re\n'+src[src.index('MAP='):src.index('where=')],ns); key,A=ns['key'],ns['ALIAS']
d=json.load(open(R+'data/species.json')); K={key(k):k for k in d}
s=collections.defaultdict(set); conts=set()
def w(o,g):
    if isinstance(o,dict):
        if isinstance(o.get('n'),str) and 'e' in o: g=o['n']; conts.add(g)
        if isinstance(o.get('n'),str) and 'c' in o and not o.get('s'): s[o['n']].add(g)
        for v in o.values(): w(v,g)
    elif isinstance(o,list):
        for v in o: w(v,g)
for pg in page.split('|'):   # several tables for one map: "A/ASA|B/ASA"
    ts,x=raw('Data:Spawn Map/'+pg); w(json.loads(x),None)
have=collections.defaultdict(set); miss={}
for n,g in s.items():
    k=key(re.sub(r'\s*\(.*?\)','',n)); k=A.get(k,k)
    if k in K: have[K[k]].add(n)
    elif re.match(r'Pirate |Parakeet Fish',n): continue   # Casper: stay out
    elif n.strip(): miss[n]=sorted(map(str,g))
# Casper 2026-12-22: OWN areas are IN ADDITION to the normal 10% replacement, not instead of it.
B={'S-Ankylo':'Ankylosaurus','S-Queen Bee':'Giant Bee','S-Therizinosaurus':'Therizinosaur'}
OWN={'S-Fenrir':'Snow','S-Maewing':'Jungle','S-Andrewsarchus':'Grassland','S-Ceratosaurus':'Grassland','S-Megalodon':'_Ocean','Minotaurus':'Grassland','Seahorse':'_Ocean','Cyclops':'Gigant'}
print('table date',ts,'names',len(s))
print('BASE',len(have)); 
for o in ['tame','other','basket','ask','wild']: print(' ',o,sorted(h for h in have if d[h]['obtain']==o))
print('MISSING FROM TEKOS',json.dumps(miss))
sd=sorted(k for k in d if k.startswith('S-') and (B.get(k,k[2:]) in have or any(q+B.get(k,k[2:]) in {*have,*miss} for q in ('Aberrant ','X-')))); print('S- FOLLOW',len(sd),sd)
for k,t in OWN.items(): print('OWN',k,'base here:',k[2:] in have,'| containers:',[c for c in sorted(conts) if t.lower() in c.lower()])
for n in ['Khoron','Lumina','Umbra','Qilin','Xeranox','Zuffin','Pyromane','Dreadmare','Unicorn']: print('  base',n,n in have)
print('MOUNTAIN',[c for c in conts if 'mountain' in c.lower()])
print('ALIASED',{h:sorted(n) for h,n in have.items() if any(key(q)!=key(h) for q in n)})
ex=[k for k,e in d.items() if mapname in (e.get('spawnMaps') or []) and k not in have]
for o in ['tame','other','basket','ask','wild']: print('LISTED, NOT IN TABLE',o,[(k,d[k]['source'][:28]) for k in ex if d[k]['obtain']==o and k not in sd])
print('S- with map not listed',[k for k in sd if mapname not in (d[k].get('spawnMaps') or [])])
S=set(sd)|{k for k,t in OWN.items() if any(t.lower() in c.lower().replace('gigantoraptor','') for c in conts)}|({'S-Titanoscorpius'} if any('mountain' in c.lower() for c in conts) else set())|{'Moro Rex Gen 1','Moro Rex Gen 2','Moro Raptor Gen 1','Moro Raptor Gen 2'}
print('MOD TOTAL',len(S),sorted(S)); print('MOD NOT IN TEKOS OR MAP NOT LISTED',[(k,'no entry' if k not in d else 'add map') for k in sorted(S) if k not in d or mapname not in (d[k].get('spawnMaps') or [])])
print('NUMBERED'); print(chr(10).join(f'{i}. {n}' for i,n in enumerate(sorted([*have,*miss])+sorted(S,key=lambda k:(not k.startswith('S-'),k)),1)))
print('S- WHOSE NORMAL IS ONLY HERE AS X-/R-/TEK',[k for k in d if k.startswith('S-') and k not in S and any(f'{q}{B.get(k,k[2:])}' in have for q in ('X-','R-','Tek '))])
if sys.argv[3:]: json.dump({'map':mapname,'have':sorted(have),'miss':sorted(miss),'mod':sorted(S)},open(sys.argv[3],'w'))   # optional: save the result
