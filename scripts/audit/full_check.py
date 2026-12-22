import json,re,collections
R='/home/claude/tekos/'; src=open(R+'scripts/audit/maps.py').read(); ns={}
exec('import re\n'+src[src.index('MAP='):src.index('where=')],ns); key,A=ns['key'],dict(ns['ALIAS'])
A.update({'spino':'spinosaurus','exomek':'exomek','minotaur':'minotaurus','sspino':'sspinosaurus','sankylosaurus':'sankylo','sgiantqueenbee':'squeenbee','stherizinosaur':'stherizinosaurus','sreaperking':'sreaper','reaperking':'reaper'})
d=json.load(open(R+'data/species.json')); K={key(k):k for k in d}; rem=json.load(open(R+'.claude/audit/removed-species.json'))
trk=open(R+'.claude/plans/missing-creatures.md').read(); tk=key(trk)
base={s['blueprintPath']:s for s in json.load(open('/tmp/ref/asb/values.json'))['species']}
out=collections.defaultdict(list); seen=set()
def go(L,lab,b=None):
    for s in L:
        q=dict((b or {}).get(s['blueprintPath'],{})); q.update({k:v for k,v in s.items() if v is not None}); n=q.get('name')
        if not n: continue
        k=key(re.sub(r'\s*\(.*?\)','',n)); k=A.get(k,k); 
        if k in K: seen.add(K[k]); continue
        t=q.get('taming') or {}
        out[n].append((lab,'TAME' if t.get('violent') or t.get('nonViolent') else '-',q['blueprintPath'].split('.')[0]))
go(json.load(open('/tmp/ref/asb/ASA-values.json'))['species'],'ASA',base)
for f in ['912815-SDinoVariants','1177331-SDinoVariantsFantasticTames','1122696-AstraeosCreatures','928824-Moros_Indomitable_Duo']: go(json.load(open(f'/tmp/ref/mods/{f}.json'))['species'],f[:7])
for n,v in sorted(out.items()):
    main=[x for x in v if not re.search(r'Mission|_STA|Gauntlet|Summoned|Retrieve|Outpost|Escort|Hunt|VR/',x[2])]
    print(('MAIN ' if main else 'mission ')+n,'| TRACKED' if key(n) in tk else '| REMOVED' if n in rem else '| NEW',(main or v)[0][:2],(main or v)[0][2][-70:])
print('=== TEKOS vault entries not in ASB at all:'); print([(k,d[k]['obtain'],d[k]['source'][:22]) for k in d if d[k]['obtain']!='wild' and k not in seen])
print('=== wild not in ASB'); print([k for k in d if d[k]['obtain']=='wild' and k not in seen])
