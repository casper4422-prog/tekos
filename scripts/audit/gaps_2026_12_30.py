#!/usr/bin/env python3
"""Gap audit (Casper, 2026-12-30): start from the finished wiki pages and compare everything to data/species.json,
so missing facts show up as well as wrong ones. The 2026-12-22 audit skipped every variant (Aberrant, S-, X-, R-, Tek)
because they have no page of their own.
Run: python3 -I scripts/audit/gaps_2026_12_30.py <repo>   then node scripts/build-species-files.mjs
Evidence: .claude/audit/wiki-facts-2026-12-30.json (from the rendered pages). Baby food: the wiki's Breeding page
("carnivores will only eat meat, while herbivores will only eat berries", egg-only babies take one special food)
plus the creature pages listed in BABY. Nothing here is from memory."""
import json,re,sys,glob
from collections import Counter
repo=sys.argv[1]; T='2026-12-30'
d=json.load(open(f'{repo}/data/species.json')); E=json.load(open(f'{repo}/.claude/audit/wiki-facts-2026-12-30.json'))
P={k:p for p,e in E.items() for k in e['for']}
PRE=r'^(S-|X-|R-|Aberrant |Tek |Skeletal |Zombie )'; ALIAS={'Ankylo':'Ankylosaurus','Therizinosaurus':'Therizinosaur','Queen Bee':'Giant Bee'}
def base(k):
    b=re.sub(PRE,'',k); b=ALIAS.get(b,b)
    return b if b!=k and b in d else None
log=Counter(); pending={'temperament':[],'raising':[],'colors':[],'gathers':[]}; changes=[]
def put(k,f,v,src):
    x=d[k]
    if x.get(f)==v or v in (None,[],''): return
    changes.append((k,f,x.get(f),v)); log[f]+=1; x[f]=v; x.setdefault('audit',{}).setdefault('gaps',{'checkedAt':T,'fields':{}})['fields'][f]=src
sourced=lambda k,f: f in ((d[k].get('audit',{}).get('facts') or {}).get('fields') or [])

# ── diet + temperament ──
DIET={'Carrion feeder':'carrion'}
own_page=lambda k:P.get(k) and base(k) is None
for k,x in d.items():
    if x['obtain'] in('hidden',) or not own_page(k) or k in('Drathorak',): continue
    e=E[P[k]]
    if P[k] in('Thrall','Alpha Carnotaurus','Alpha Raptor','Alpha T-Rex'): continue
    if e['diet'] and x['obtain']!='wild': put(k,'diet',DIET.get(e['diet'],e['diet'].lower()),f"wiki page: {P[k]}")
    if e['temperament'] and not sourced(k,'temperament') and x['obtain']!='wild': put(k,'temperament',e['temperament'],f"wiki page: {P[k]}")
for k,x in d.items():
    b=base(k)
    if x['obtain'] in('hidden','wild') or not b: continue
    for f in('diet','temperament'):
        if sourced(k,f): continue
        n,o=d[b].get(f),x.get(f)
        # S-, X- and R- creatures can behave differently: only drop the added words ("Docile (Defensive)" -> "Docile")
        if f=='temperament' and re.match(r'(S|X|R)-',k) and o and not str(o).startswith(str(n)):
            if n and o!=n: pending['temperament'].append((k,o,n))
            continue
        put(k,f,n,f'same as the normal {b}')
for k in('Aberrant Equus','R-Equus'): put(k,'preferredKibble','Simple Kibble','wiki taming table: Equus')
put('Aberrant Lystrosaurus','tamingMethod','Passive','same as the normal Lystrosaurus')
put('Aberrant Fasolasuchus','tamingMethod','Knockout','same as the normal Fasolasuchus')

# ── colors (ASA names) ──
# Each creature from its own block on the wiki. Only Aberrant ones share the normal creature's regions; X-, R-, S- and Tek have their own.
C=json.load(open(f'{repo}/.claude/audit/wiki-colors-asa-2026-12-30.json'))
CNAME={'Sarcosuchus':'Sarco','Spinosaurus':'Spino','Pachycephalosaurus':'Pachy','Crystal Wyvern Ember':'Ember Crystal Wyvern','Crystal Wyvern Tropical':'Tropical Crystal Wyvern','Crystal Wyvern Blood':'Blood Crystal Wyvern','Therizinosaur':'Therizinosaurus','Stegosaurus':'Stego','Tek Stegosaurus':'Tek Stego','Spring Drakeling':'Drakeling Spring','Autumn Drakeling':'Drakeling Autumn','Winter Drakeling':'Drakeling Winter',
 'Ceratosaurus':'Mod AA Ceratosaurus','Deinosuchus':'Mod AA Deinosuchus','Xiphactinus':'Mod AA Xiphactinus','Helicoprion':'Mod AA Helicoprion','Deinotherium':'Mod AA Deinotherium M'}
M=json.load(open(f'{repo}/.claude/audit/mod-colors-2026-12-30.json'))  # the mods' game files: mostly say which regions are used, not what they are
MNAME={'S-Ankylo':'S-Ankylosaurus','S-Queen Bee':'S-Giant Queen Bee','S-Spinosaurus':'S-Spino','S-Therizinosaurus':'S-Therizinosaur','S-Reaper':'S-Reaper King'}
def cblock(k):
    for n in(k,x.get('name'),CNAME.get(k)):
        if n in C: return n
    if k.startswith('Aberrant '):
        b=re.sub(PRE,'',k); return next((n for n in(b,CNAME.get(b)) if n in C),None)
for k,x in d.items():
    if x['obtain'] in('hidden','wild'): continue
    n=cblock(k)
    m=M.get(MNAME.get(k,k)) if not n else None
    if m:
        if any('muted' in (z or '').lower() for z in m): put(k,'colorRegionsUsed',[i for i,z in enumerate(m) if z],'mod game file')
        else: put(k,'colorRegionNames',m,'mod game file')
    if n and not (k.startswith('Tek ') and x.get('colorRegionNames')):
        v=[C[n]['regions'].get(str(i)) for i in range(6)]; v=[None if (z or '').lower() in('unknown','unused','none') else z for z in v]
        if any(v): put(k,'colorRegionNames',v,f'wiki ASA color regions: {n}')
    if not x.get('colorRegionNames'): pending['colors'].append(k)

# ── foods they take when tamed by feeding ──
CROPS={'Fresh Barley','Fresh Wheat','Fresh Sorghum','Fresh Soybean','Soybean','Vegetables','Crops','Rockarrot','Longrass','Savoroot','Citronal','Fresh Tea Leaves','Tea Leaves','Fresh Sugar Plant','Fresh Coffee Fruit','Fresh Spinach','Lettuce','Tomato','Grapes','Radish','Pumpkin','Beetroot','Strawberry'}
BERRY={'Berries','Amarberry','Azulberry','Tintoberry','Magenberry','Verdberry'}
def tidy(L):
    out=[]
    for i,f in enumerate(L):
        if 'Kibble' in f and i>0: continue
        f='Berries' if f in BERRY else 'Crops' if (f in CROPS and 'Rockarrot' not in L[:3]) or re.match(r'Fresh ',f) else 'Seeds' if re.match(r'(Amarberry|Citronal|Azulberry|Tintoberry|Mejoberry|Longrass|Rockarrot|Savoroot|Stimberry|Narcoberry|Magenberry|Verdberry|Wheat|Spinach) Seed$',f) else f
        if f not in out and f not in('Stimberry','Narcoberry'): out.append(f)
    return out
SKIP_FOODS={'Araneo','Aberrant Araneo','S-Araneo','Scrap Golem','Chalk Golem','Ice Golem','X-Rock Elemental'}  # wiki table is the old ASE method / golems differ
for k,x in d.items():
    e=E.get(P.get(k,''))
    if x['obtain']!='tame' or not e or not e['food'] or k in SKIP_FOODS or k.startswith('Skeletal'): continue
    if k.startswith('S-'): continue                      # the mod changes how several are tamed
    if e['method'] and x['tamingMethod'] not in e['method']: continue
    put(k,'tamingFoods',tidy(e['food']),f'wiki taming table: {P[k]}')

# ── what it gathers ──
JUNK={'Ammonite Bile','AnglerGel','Bio Toxin','Leech Blood','Spoiled Meat','Meat','Chitin or Keratin','Black Pearls','Mutagel','FiberHide'}
def raw(L):
    out=[]
    for f in L:
        f='Seeds' if f.endswith(' Seed') else 'Berries' if f.endswith('berry') else f
        if f not in JUNK and f not in out: out.append(f)
    return out
for k,x in d.items():
    if x['obtain'] in('hidden','wild'): continue
    e=E.get(P.get(k,'')); b=base(k); h=x.get('harvests') or (d[b].get('harvests') if b else None) or []
    g=[a for a,_ in sorted(((a,s) for a,s in ((e or {}).get('gather') or {}).items() if s>0),key=lambda z:-z[1])]
    L=[]
    for f in raw(g)+raw(h):
        if f not in L: L.append(f)
    if L: put(k,'gathers',L,'wiki gathering table + game data'+(f': {P[k]}' if P.get(k) else '')+(' (same as the normal one)' if b else ''))
    else: pending['gathers'].append(k)

# ── raising ──
MEAT='Meat (raw or cooked)'; FISH='Fish meat'
BABY={ # page: (foods, note)
 'Wyvern':(['Wyvern Milk','Bison Milk'],"Won't take meat until it's fully grown."),
 'Rock Drake':(['Nameless Venom'],"Won't take meat until it's fully grown."),
 'Magmasaur':(['Ambergris','Sulfur'],'Ambergris fills 500 food and spoils in 20 minutes unless it is kept in a Refrigerator or Tek Trough. Adults only breed in lava.'),
 'Crystal Wyvern':(['Primal Crystal'],"A small one can't hold the full 350 food, so force-feed it at first."),
 'Voidwyrm':([MEAT],"Doesn't need Wyvern Milk."),
 'Bloodstalker':(['Raw Meat','Blood Pack'],'Raw Meat fills only 10 food, a Blood Pack fills 200.'),
 'Desmodus':(['Raw Meat','Blood Pack'],'Raw Meat fills only 10 food, a Blood Pack fills 200.'),
 'Sinomacrops':(['Chitin'],None),'Megachelon':(['Berries','Raw Fish Meat'],None),'Oviraptor':([MEAT],'Eggs are only for taming the wild ones.'),
 'Baryonyx':([FISH],'Only eats fish.'),'Pelagornis':([FISH],'Only eats fish.'),'Ichthyornis':([FISH],None),
 'Bison':(['Berries','Crops','Bison Milk'],None),'Bulbdog':([MEAT,'Berries'],None),'Aureliax':(['Raw Meat'],'Gets hungry very fast.'),
 'Achatina':(['Sweet Vegetable Cake'],'Two babies are born, because they have no gender.'),
 'Gacha':([MEAT],"Keep berries away from it: they don't fill it fast enough and it can starve."),
 'Jerboa':(['Berries','Seeds'],"Won't eat from a trough while it's a baby."),
 'Reaper':(['Raw Meat'],"Can't be bred. It's born from a survivor who was impregnated by a Reaper Queen. It attacks anything near it until it's a juvenile, and each hit costs it food."),
 'Rhyniognatha':(['Berries','Raw Meat'],"Can't be bred. It's born from a tamed creature that a wild female impregnated, and that creature dies."),
 'Beelzebufo':([MEAT],"Must stay in water until it's an adult, or it dies."),
 'Archelon':(None,"Must stay in water until it's an adult, or it takes damage."),
}
UNSURE={'Pyromane','Astrodelphis','Cosmo','Shadowmane','Ferox','Basilisk','Dreadmare','Umbra','Lumina','Xeranox','Khoron','Zuffin','Vitryon','Nanuqo','Pyraxus','Silvanor','Qilin'} # unusual diets, no page says what the baby takes
CLAIM={'Elderclaw'}
def rng(s):
    m=re.match(r'([-\d.]+) - ([-\d.]+)',s or ''); return [float(m[1]),float(m[2])] if m else None
for k,x in d.items():
    if x['obtain'] in('hidden','wild'): continue
    p=P.get(k); e=E.get(p or '',{}); b=base(k) or k; br=x.get('breeding') or {}
    if k.startswith('Skeletal ') or k.startswith('Zombie ') or k.startswith('Thrall') or k in('Drathorak','Exo-mek'): continue
    born=p in('Reaper','Rhyniognatha')
    can=(e.get('breedable') or '')[:3]=='Yes' if e else bool(br.get('method'))
    if k=='S-Fenrir': can=br.get('method') is not None   # the mod's own file has breeding numbers
    method=br.get('method') or ('egg' if e.get('egg') else 'gestation' if e.get('gestation') else None)
    if not can and not born:
        put(k,'raising',{'breedable':False},'wiki page: '+p if p else 'game file'); continue
    diet=x.get('diet'); foods=note=None; src=None
    if p in BABY: foods,note=BABY[p]; src=f'wiki: {p} / Breeding'
    if not foods and p not in UNSURE and b not in UNSURE:
        F=set(e.get('food') or [])
        if diet in('carnivore','carrion'): foods=[MEAT]
        elif diet=='piscivore': foods=[MEAT,FISH] if 'Raw Meat' in F else [FISH]
        elif diet=='herbivore': foods=['Berries','Crops']
        elif diet=='omnivore' and F:
            foods=([MEAT] if 'Raw Meat' in F else [])+(['Berries'] if F&{'Mejoberry','Berries'} else [])
        src='wiki: Breeding page, by diet'
    t=[br.get('eggTempMin'),br.get('eggTempMax')]
    t=t if t[0] is not None else rng(e.get('eggRange'))
    foods=foods or None
    r={'breedable':not born,'method':None if born else method,'foods':foods,'note':note,'eggTempC':t if method=='egg' and not born else None}
    put(k,'raising',r,src or f'wiki page: {p}')
    if not foods: pending['raising'].append(k)

# ── dossiers: same facts, plus the sulfur ──
nd=0
TXT={'Magmasaur':('feed the infant on ambergris, which comes from the moon.','feed the infant on ambergris, which comes from the moon, or on plain sulfur.')}
LINE={'Magmasaur':'Raised from a stolen egg, Ambergris or Sulfur','S-Magmasaur':'Raised from a stolen egg, Ambergris or Sulfur','S-Deinonychus':'Raised from a stolen egg, Raw Meat',
 'Aberrant Concavenator':'Passive, by stunning it and riding it','X-Concavenator':'Passive, by stunning it and riding it','Aberrant Equus':None,'R-Equus':None}
old={(k,f):o for k,f,o,_ in changes}
for f in glob.glob(f'{repo}/data/dossiers/batch-*.json'):
    J=json.load(open(f)); hit=False
    for x in J:
        n=x['name']
        for a in('diet','temperament'):
            if (n,a) in old:
                o=old[(n,a)]; o=str(o or '').capitalize() if a=='diet' else o; v=d[n][a]; v=v.capitalize() if a=='diet' else v
                if (x.get(a) or '')==(o or '') : x[a]=v; hit=True; nd+=1
                elif x.get(a)!=v: print('dossier differs, left alone:',n,a,x.get(a),'| data',v)
        if LINE.get(n) and x['taming']!=LINE[n]: x['taming']=LINE[n]; hit=True
        if n in('Aberrant Equus','R-Equus') and 'Regular Kibble' in (x['taming'] or ''): x['taming']=x['taming'].replace('Regular Kibble','Simple Kibble'); hit=True
        if n in TXT and TXT[n][0] in x['domesticated']: x['domesticated']=x['domesticated'].replace(*TXT[n]); hit=True
    if hit: json.dump(J,open(f,'w'),ensure_ascii=False,indent=1)
json.dump(d,open(f'{repo}/data/species.json','w'),ensure_ascii=False,indent=1)
print(dict(log),'| dossier facts',nd); print({k:len(v) for k,v in pending.items()}); json.dump({'pending':pending,'changes':changes},open('/tmp/w/result.json','w'),ensure_ascii=False)
