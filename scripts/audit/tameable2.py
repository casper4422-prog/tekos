import json,re,sys
db=json.load(open('/tmp/ref/tekos-db.json'))
rows={r['name']:r for r in json.load(open('/tmp/ref/tameable.json'))}
game=json.load(open('/tmp/ref/Data_Dv_Game.json'))
def key(s): return re.sub(r'[^a-z0-9]','',s.lower())
# ASB index: base+ASA merged, plus mods
base=json.load(open('/tmp/asbv/values.json'))['species']; asa=json.load(open('/tmp/asbv/asa.json'))['species']
bp={s['blueprintPath']:s for s in base if s.get('blueprintPath')}
asb={}
def add(s,src):
    n=s.get('name'); 
    if not n: return
    t=s.get('taming') or {}
    asb.setdefault(key(n),[]).append((src,bool(t.get('violent') or t.get('nonViolent')),bool(t)))
for s in asa:
    m=dict(bp.get(s.get('blueprintPath'),{})); m.update({k:v for k,v in s.items() if v is not None}); add(m,'asb-asa')
for f in ['912815-SDinoVariants','1177331-SDinoVariantsFantasticTames','1122696-AstraeosCreatures','928824-Moros_Indomitable_Duo']:
    for s in json.load(open(f'/tmp/asbv/{f}.json'))['species']: add(s,'asb-mod:'+f.split('-')[0])
ALIAS={'S-Ankylo':'S-Ankylosaurus','S-Spinosaurus':'S-Spino','S-Queen Bee':'S-Giant Queen Bee','S-Therizinosaurus':'S-Therizinosaur',
 'Minotaurus':'Minotaur','Astral Rex':'Astral T-Rex','Astral Mosasaurus':'Astral Mosasaur','Lightning Spinosaurus':'Lightning Spino',
 'S-Reaper':'S-Reaper King','Alpha T-Rex':'Alpha Rex'}
res={}
for n,r in rows.items():
    if r['wiki']: res[n]=(r['wiki'],r['why']); continue
    v=None
    if n.startswith('Alpha '): v=('not tameable','wiki Alpha Creatures: "they are not tameable"')
    elif n.startswith('Astral '): v=('not tameable','wiki Astral Creatures: "are untamable"')
    if not v:
        g=game.get(key(n))
        if g and 'canBeTamed' in g.get('info',{}):
            cb=g['info']['canBeTamed']; v=('tameable' if cb and str(cb).lower() not in('false','no') else 'not tameable','wiki game data: '+str(cb))
    if not v:
        hits=asb.get(key(ALIAS.get(n,n)),[])
        withdata=[h for h in hits if h[2]]
        if withdata:
            t=any(h[1] for h in withdata); v=('tameable' if t else 'not tameable', 'ASB '+','.join(sorted({h[0] for h in withdata})))
    res[n]=v if v else (None,'')
json.dump(res,open('/tmp/ref/tameable2.json','w'),indent=0)
dbt={n:not re.search(r'cannot be tamed|mission only|boss reward',db[n]['tamingMethod'],re.I) for n in db}
dec=[n for n in res if res[n][0]]; und=[n for n in res if not res[n][0]]
dis=[n for n in dec if (res[n][0] in('tameable','egg-raised'))!=dbt[n]]
print('decided',len(dec),'undecided',len(und),'disagree with DB',len(dis))
print('\nNEW DISAGREEMENTS (beyond the 17 already reviewed):')
for n in dis:
    if not rows[n]['wiki']: print(' ',n,'| DB tameable:',dbt[n],'| source says:',res[n][0],'|',res[n][1])
print('\nUNDECIDED:',', '.join(und))
