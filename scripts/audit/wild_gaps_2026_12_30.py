#!/usr/bin/env python3
"""Gap audit of the 252 Wild & Bosses creatures (Casper, 2026-12-30: "There are more than one wiki pages, and dododex is
also very reliable"). Start from the source, look for what is MISSING.
Run: python3 -I scripts/audit/wild_gaps_2026_12_30.py <repo>   (after gaps_2026_12_30.py), then node scripts/build-species-files.mjs
Evidence: .claude/audit/wild-2026-12-30.json = wiki creature pages, wiki GROUP pages (Corrupted, Lightning, Astral, Ghost, ...),
wiki item pages ("dropped by"), Dododex. A normal creature's loot is never copied to a variant: the variant's own tab, its group
page or an item page has to say it. Anything without a source goes to find-out-later.md."""
import json,re,sys,glob
from collections import Counter
repo=sys.argv[1]; T='2026-12-30'
d=json.load(open(f'{repo}/data/species.json')); E=json.load(open(f'{repo}/.claude/audit/wild-2026-12-30.json'))
C=json.load(open(f'{repo}/.claude/audit/wiki-colors-asa-2026-12-30.json'))
PAGE,OWN,DROPS,SEC,GROUP,INFO,STATS,DX=(E[k] for k in('page','own','drops','sections','group','info','stats','dododex'))
W=[k for k,x in d.items() if x['obtain']=='wild']
log=Counter(); changes=[]; pending={'loot':[],'diet':[],'temperament':[]}
def put(k,f,v,src):
    x=d[k]
    if v is None or v==[] or v=='': return
    a=x.setdefault('audit',{}).setdefault('gaps',{'checkedAt':T,'fields':{}})['fields']; a[f]=src
    if x.get(f)==v: return
    changes.append((k,f,x.get(f),v)); log[f]+=1; x[f]=v
def drop(k,f):
    if d[k].get(f): changes.append((k,f,d[k][f],None)); log[f+' removed']+=1; d[k][f]=None

# ── diet + temperament ──────────────────────────────────────────────
ANIMAL=lambda s:{'Carrion feeder':'carrion'}.get(s,s.lower())
for k in W:
    g=GROUP.get(k); x=d[k]
    di=[v for v in (g or {}).get('diet',[]) if v!='Unknown']; te=[v for v in (g or {}).get('temperament',[]) if v!='Unknown']
    if di: put(k,'diet',ANIMAL(di[0]),'wiki group page: '+g['from'])
    elif g and x.get('diet') and not OWN.get(k,{}).get('diet'): drop(k,'diet')     # wiki says "Unknown": what we had was made up
    if te:
        v=te[0]
        if k=='Lightning Deathworm': v='Aggressive'       # the Lightning page: aggressive "regardless of their previous Temperament"
        if k=='Stone Juggernaut': v='Territorial'         # its own page
        put(k,'temperament',v,'wiki group page: '+g['from'])
    elif re.search(r' \(',x.get('temperament') or ''): put(k,'temperament',x['temperament'].split(' (')[0],'the words in brackets were not from a source')
for k in('Attack Drone','Defense Unit'):  put(k,'temperament','Aggressive','wiki: spawned by the Overseer to attack')
for k in W:
    if not d[k].get('diet'): pending['diet'].append(k)
    if not d[k].get('temperament'): pending['temperament'].append(k)

# ── own-page facts ─────────────────────────────────────────────────
for k in W:
    i=INFO.get(k)
    if not i: continue
    if i.get('canDamage') and not d[k].get('canDamage'): put(k,'canDamage',i['canDamage'],f'wiki page: {PAGE[k]}')
    if i.get('dragWeight') and not d[k].get('dragWeight'): put(k,'dragWeight',i['dragWeight'],f'wiki page: {PAGE[k]}')
    if i.get('torporImmune') is not None: put(k,'torporImmune',i['torporImmune'],f'wiki page: {PAGE[k]}')
CN={'Corrupted Spinosaurus':'Corrupted Spino'}
for k in W:
    n=next((z for z in(k,d[k]['name'],CN.get(k)) if z in C),None)
    if not n: continue
    v=[C[n]['regions'].get(str(i)) for i in range(6)]; v=[None if (z or '').lower() in('unknown','unused','none') else z for z in v]
    if any('muted' in (z or '').lower() for z in v): put(k,'colorRegionsUsed',[i for i,z in enumerate(v) if z],f'wiki ASA color regions: {n} (it lists color sets, not names)'); d[k]['colorRegionNames']=[]
    elif any(v): put(k,'colorRegionNames',v,f'wiki ASA color regions: {n}')

# ── what it drops ──────────────────────────────────────────────────
# harvest = from the body · always = every kill · chance = sometimes · note = anything else
FIX={'AnglerGel':'Angler Gel','Black Pearls':'Black Pearl','100 × Black Pearl':'100 Black Pearls','DodoWyvern Mask Skin':'DodoWyvern Mask Skin'}
def L(a):
    out=[]
    for z in a or []:
        z=FIX.get(z,z)
        if z and z not in out: out.append(z)
    return out
def loot(k,src,harvest=None,always=None,chance=None,note=None):
    v={a:b for a,b in(('harvest',L(harvest)),('always',L(always)),('chance',L(chance)),('note',note)) if b}
    if v: put(k,'drops',v,src)
def fromtab(k,t,src):
    h,a,c=[],[],[]
    for head,items in t.items():
        for z in items:
            if len(z)>45 or 'receive' in z: continue
            if 'Guaranteed' in head: a.append(z)
            elif head in('Random Special Loot','Special Loot'): c.append(re.sub(r'^([\d.]+%) (.*)',r'\2 (\1)',z))
            elif head in('Harvest','Harvests',''): h.append(z)
    loot(k,src,[z for z in h if z not in a],a,c)
SPECIAL={ # own page, but the wiki lists everything in one row: which part is the prize is from the page's "Loot" line
 'Alpha Basilisk':['Alpha Basilisk Fang'],'Alpha Karkinos':['Alpha Karkinos Claw'],'Alpha Surface Reaper King':['Alpha Reaper King Barb'],'Alpha X-Triceratops':['Alpha X-Triceratops Skull'],
 'Alpha Hulking Revenant':['Alpha Zombie Brains'],'Alpha Ossidon':['Alpha Ossidon Skull'],'DodoRex':['DodoRex Mask Skin'],'Dodo Wyvern':['DodoWyvern Mask Skin','Vampire Eyes Skin','Werewolf Mask Skin'],
 'Nameless':['Nameless Venom'],'Super Turkey':['Wishbone'],'Neophyte':['Neophyte Horns'],'Iceworm Queen':['Iceworm Queen Trophy','Alpha Deathworm Trophy','Manticore Helmet Skin','Deathworm Horn'],
 'Alpha Palaeoctopus':['Absorbent Substrate','Black Pearl','Prismatic Ink'],'Alpha Fire Wyvern':['Alpha Wyvern Trophy','Wyvern Gloves Skin','Fire Talon','50 Wyvern Milk'],'Flovis':['Flovis Seed']}
for k in OWN:
    t=dict(DROPS.get(k) or {}); src=f'wiki page: {PAGE[k]}'
    if k in SPECIAL:
        flat=[z for v in t.values() for z in v if 'loot the dead' not in z]
        ch=['Angler Gel','Black Pearl','Leech Blood','Organic Polymer'] if k=='Iceworm Queen' else []
        loot(k,src,[z for z in L(flat) if z not in SPECIAL[k] and z not in ch],SPECIAL[k],ch); continue
    if t: fromtab(k,t,src)
loot('Alpha Fire Wyvern','wiki page: Alpha Fire Wyvern',['Raw Prime Meat'],SPECIAL['Alpha Fire Wyvern'],None,'Take the milk from its inventory before you harvest the body.')
for k,t in(('Alpha Ice Wyvern',[]),('Alpha Lightning Wyvern',['Lightning Talon']),('Alpha Poison Wyvern',['Poison Talon'])):
    loot(k,f'wiki page: {k}',['Hide','Raw Prime Meat','Sulfur'],t,None,'Also carries basic gear of mixed quality.' if t else None)
loot('Defense Unit','wiki page: Defense Unit',['Element'],None,None,'The Sanctuary ones on Extinction give Electronics, Element Dust, Oil and Scrap Metal instead.')
loot('Insect Swarm','wiki page: Insect Swarm',['Chitin','Raw Meat'])
loot('Meganeura','wiki page + Dododex',['Chitin','Raw Meat','Cementing Paste'],None,['Neura Husk'])
loot('Jug Bug','wiki page + Dododex',['Chitin','Raw Meat','Cementing Paste'])
loot('Lava Elemental','wiki page: Lava Elemental',['Crystal','Metal','Obsidian','Oil','Stone','Sulfur'],None,None,'Also gives loot crates with weapons, armor and saddles (Bronto, Paracer, Quetz, Mosasaur, Giganotosaurus and more).')
loot('Hati and Sköll','wiki page: Hati and Sköll',None,['Hati Relic','Sköll Relic','15 Element each'])
loot('Steinbjörn','wiki page: Steinbjörn',None,['Steinbjörn Relic','Element'])
loot('Beyla','wiki page: Beyla',None,['Beyla Relic','30 Element'],None,'Also gives armor, weapons and saddles of good quality.')
loot('Minotarchos','wiki page: Minotarchos',None,['Artifact of the Strong','30 Element'])
loot('Colossus','wiki page: Colossus',None,['30 Element'])
loot('Kroaratos','wiki page: Kroaratos',None,['60 Element','Boaratos Spartan Saddle Skin'])
loot('Erymanthian and Kalydonios','wiki page: Erymanthian & Kalydonios',None,['30 Element each'])
loot('Thanatos','wiki page: Thanatos',None,['King Titan Hologram'],None,'Also gives random gear and Equipment Traits. Everyone in the fight gets 1.1× XP for 2 hours.')
loot('Lost King','Dododex',['Hide','Raw Meat','Raw Prime Meat']); loot('Lost Queen','Dododex',['Pelt','Raw Meat','Raw Prime Meat'])
TITAN='Also drops a crate of weapons, armor and Tek gear, Mek modules, and sometimes Element.'
for k,h in(('Ice Titan',['Corrupted Nodule','Hide','Pelt','Raw Meat','Raw Prime Meat']),('Forest Titan',['Corrupted Nodule','Fungal Wood','Thatch']),('Desert Titan',['Corrupted Nodule','Hide','Raw Meat','Raw Prime Meat'])):
    loot(k,f'wiki page: {k} + {k} Trophy',h,[f'{k} Trophy'],None,TITAN+' Kill it to get the trophy, which the King Titan fight needs.')
loot('King Titan','wiki page: King Titan',None,None,None,TITAN)
loot('GachaClaus','wiki page: GachaClaus',None,None,None,'Place one Mistletoe or Coal in it and it grows Gacha Crystals with armor, weapons or Festive Dino Candy.')
SK='Drops a random mix: resources, food, tools, torches of better quality, and sometimes a Sword, Metal Shield, Flak Armor or Crossbow.'
for k in('Skeleton Piercer','Skeleton Snarer'): loot(k,'wiki page: Skeleton',None,None,None,SK)
loot('Skeleton Warden','wiki page: Skeleton',None,None,None,SK+' Wardens drop loot more often than the others.')
for k in('Revenant','Bloated Revenant','Hulking Revenant'): loot(k,'wiki page: Revenant + Dododex',['Spoiled Meat','Medium Animal Feces']+(['Rare Mushroom'] if k=='Revenant' else []))
for k in('Thrall Bounty Hunter','Thrall Cavalry Commander','Thrall Forgemaster'): loot(k,'wiki page: Thrall',None,None,None,'Search the body for its loot. It fades away fast.')
loot('Reaper Queen','wiki pages: Reaper + Reaper Pheromone Gland',['Hide','Raw Meat'],['Reaper Pheromone Gland'],None,'Take the gland from her inventory.')
for k in('Surface Reaper King','Subterranean Reaper King','Elemental Reaper King'): loot(k,'wiki page: Reaper (the gland comes from the Queen only: item page)',['Hide','Raw Meat'])
loot('Rubble Golem','wiki page: Rock Elemental',['Crystal','Metal','Obsidian','Oil','Stone','Sulfur'])
loot('Polar Bear','wiki page: Dire Bear',['Hide','Pelt','Raw Meat']); loot('Cave Minotaur','wiki page: Minotaur',['Hide','Raw Meat'])
loot('Diseased Leech','wiki page: Leech',['Chitin','Leech Blood','Oil','Raw Meat','Silica Pearls']); loot('Aberrant Cnidaria','wiki page: Cnidaria',['Bio Toxin'])
loot('Aberrant Meganeura','wiki page: Meganeura',['Chitin','Raw Meat'])
loot('Party Dodo','wiki item pages (dropped by)',None,None,['Breeding, EXP, Harvest, Imprint or Taming Cake Slice'])
loot('Love Bug','wiki page + item page: Love Heart',['Chitin','Raw Meat'],None,['Love Heart'])
loot('Enraged Corrupted Triceratops','wiki page: Enraged Triceratops',['Corrupted Nodule','Hide','Keratin','Raw Meat'],None,['Angler Gel','Black Pearl'])
loot('Enraged Corrupted Rex','wiki page: Enraged Corrupted Rex',['Corrupted Nodule','Hide','Raw Meat','Raw Prime Meat'],['Alpha Tyrannosaur Tooth','Corrupt Heart'],['Angler Gel','Black Pearl'])
# groups
CORR=E['corruptedTabs']; BIG={'Corrupted Rex','Corrupted Spinosaurus','Corrupted Wyvern','Corrupted Paraceratherium','Corrupted Giganotosaurus'}
CAVE={'Astral Direwolf':'yellow Ice Cave','Astral Mammoth':'red Ice Cave','Astral Deinosuchus':'red Swamp Cave','Astral Megalodon':'yellow underwater cave','Astral Mosasaurus':'red underwater cave','Astral Tusoteuthis':'red underwater cave'}
for k in W:
    if k.startswith('Corrupted ') and k!='Corrupted Master Controller':
        t=CORR.get(k)
        if t: fromtab(k,t,f'wiki page: {PAGE.get(k) or k}, Corrupted tab')
        else: loot(k,'wiki group page: Corrupted Creatures',['Corrupted Nodule'])
        v=dict(d[k].get('drops') or {})
        if k in BIG and not any('Corrupt Heart' in z for z in v.get('chance',[])): v['chance']=v.get('chance',[])+['Corrupt Heart']
        if 'Corrupted Nodule' in v.get('chance',[]): v['chance']=[z for z in v['chance'] if z=='Nerdry Glasses Skin']; v['harvest']=['Corrupted Nodule','Hide','Raw Meat']
        if k in('Corrupted Rock Drake','Corrupted Wyvern'):
            h=[z for z in v['always'] if z in('Corrupted Nodule','Hide','Raw Meat','Raw Prime Meat')]; v['harvest']=h; v['always']=[z for z in v['always'] if z not in h]
        v={a:v[a] for a in('harvest','always','chance','note') if v.get(a)}; put(k,'drops',v,d[k]['audit']['gaps']['fields'].get('drops','wiki group page: Corrupted Creatures'))
    elif k.startswith('Astral '):
        loot(k,'wiki pages: Astral Soul, Astral Creatures',None,['1–4 Astral Souls'],None,f'Also drops the same loot as a {CAVE[k]} crate.' if k in CAVE else None)
    elif k.endswith(' Ghost'): loot(k,'wiki page: Ectoplasm (dropped by)',None,['Ectoplasm'],None,'Ectoplasm is used in the Smithy to make its ghost costume.')
    elif k.startswith('Skeletal ') or k=='Bone Fire Wyvern': loot(k,'wiki pages: Skeletal Creatures, Dinosaur Bone',None,['Dinosaur Bone'])
    elif k.startswith('Lightning ') or k.startswith('Enraged Lightning'):
        loot(k,'wiki group page: Lightning Creatures',None,None,['Corrupted Nodule','Corrupt Heart','Black Pearl','Angler Gel'],'The bigger it is, the better the chance of a Corrupt Heart.')
for k in('Reindeer','Abominable Snowman',"Santa's Big Helper",'Jerboa Elf','Pegomastax Grouch'): loot(k,f'wiki page: {PAGE.get(k)}',['Hide','Raw Meat'],['Coal','Mistletoe'])

# ── fighting it: facts that hold for a whole group ─────────────────
COR=["Turrets do very little to it: Auto Turret 2 damage, Minigun 6, Heavy 10, Tek 15, Plant Species X 32.",'Enforcers deal 4× damage to it.','It can break Tek structures.']
def notes(k,L,src): put(k,'fightNotes',L,src)
for k in W:
    if (k.startswith('Corrupted ') and k!='Corrupted Master Controller') or k.startswith('Enraged Corrupted'):
        X={'Corrupted Giganotosaurus':["Its bite doesn't cause bleeding."],'Corrupted Reaper King':["Charge Light doesn't hurt it."],'Corrupted Stegosaurus':['Its hardened plates are always on.'],'Corrupted Dimorphodon':['Only shows up while you defend an Orbital Supply Drop.'],'Corrupted Spinosaurus':['It only bites, even when it stands up.']}.get(k,[])
        notes(k,['Attacking one brings the others nearby.']+X+COR,'wiki group page: Corrupted Creatures')
    elif 'Lightning' in k.split(' ')[:2] and not k.startswith('Alpha'): notes(k,COR+['Spike Walls do nothing to it.'],'wiki group page: Lightning Creatures')
    elif k.startswith('Astral '): notes(k,["It can't be knocked back."],'wiki group page: Astral Creatures')
    elif k.endswith(' Ghost'): notes(k,['Carry an Ecto Lantern: it weakens ghosts.'],'wiki group page: Ghost Creatures')
    elif k in('Revenant','Bloated Revenant','Hulking Revenant','Alpha Hulking Revenant'): notes(k,['Charge Light makes it deal 25% less damage, take 35% more, and move 15% slower.'],'wiki page: Revenant')

# ── bosses: loot, Tek unlocks and health for each difficulty ───────
TIER=['Gamma','Beta','Alpha']; NAME={'Erymanthian and Kalydonios':'Erymanthian & Kalydonios','Fenrisulfr':'Fenrisúlfr','Moeder':'Moeder, Master of the Ocean'}
def tables(t,p=''):
    for x in t.get('tables',[]):
        if any('cheat' in c or 'v · d · e' in c for r in x for c in r): continue
        yield p,x
    for a,b in t.get('tabs',{}).items(): yield from tables(b,p if 'Survival Ascended' in a else (p+' '+a).strip())
def tablist(t,p=''):
    if t.get('items') and p: yield p,t['items']
    for a,b in t.get('tabs',{}).items():
        yield from tablist(b,p if 'Survival Ascended' in a else (p+' '+a).strip())
BOSS=[k for k in W+['Drathorak'] if NAME.get(k,k) in SEC]
for k in BOSS:
    s=SEC.get(NAME.get(k,k)) or {}; src=f'wiki page: {NAME.get(k,k)}'
    D=next((v for a,v in s.items() if a.startswith('Drops')),{}); out=[]
    for p,x in tables(D):
        rows=[r for r in x if r[0] not in('Item','Gamma')]
        R=[]
        for r in rows:
            c=(r[1:]+['']*3)[:3] if len(r)>2 else r[1:]*3
            c=[('' if z in('0','-') else z) for z in c]
            if len(c)==3 and any(c): R.append([r[0].replace('Cryopod: Fenrir only one per defeat','Fenrir in a Cryopod (one per win)').replace('TEK','Tek')]+c)
        if x and x[0]==TIER: R=[['Element']+x[1]]
        # "Gamma X Trophy" / "Beta X Trophy" / "Alpha X Trophy" are one line
        tr=[r for r in R if re.match(r'(Gamma|Beta|Alpha) .*Trophy$',r[0])]
        if len(tr)==3:
            i=R.index(tr[0]); R=[r for r in R if r not in tr]; R.insert(i,[tr[0][0].split(' ',1)[1]+' (of that difficulty)','1','1','1'])
        R=[['Tamed Drathorak (chance)','25%','50%','75%'] if r[0]=='Drathorak' else r for r in R]
        if R and not (k=='Manticore' and p=='Astraeos' and out and out[0]['rows']==R): out.append({'place':p or None,'rows':R})
    # trophies the wiki lists by name only; Dododex has one for each difficulty
    if k in('Crystal Wyvern Queen','Dinopithecus King','Grendel') and out: out[0]['rows']+=[[f'{k} Flag','1','1','1'],[f'{k} Trophy (of that difficulty)','1','1','1']]
    if k=='Nunatak': out=[{'place':None,'rows':[['Nunatak Flag','1','1','1'],['Nunatak Trophy (of that difficulty)','1','1','1']]}]; src='Dododex + wiki page: Nunatak Trophy'
    if k=='Moeder': out=[{'place':None,'rows':[['Moeder Flag','1','1','1'],['Moeder Trophy (of that difficulty)','1','1','1']]}]; src='wiki page: Moeder + Dododex'
    if k=='Corrupted Master Controller': out=[{'place':None,'rows':[['VR Boss Flag','1','1','1'],['Master Controller Trophy','1','1','1']]}]
    if k=='Rockwell Prime': out=[{'place':None,'rows':[['Rockwell Final Form Flag','1','1','1'],['Rockwell Final Form Trophy','1','1','1'],['Mutated Survivor Costume Skin','','','1'],['Extra player levels','+5','+10','+15']]}]
    if out: put(k,'bossLoot',out,src)
    if k in('Crystal Wyvern Queen','Dinopithecus King','Moeder','Grendel','Corrupted Master Controller','Rockwell Prime','Overseer','Rockwell','Manticore','Lost King','Natrix','Thodes','Hydraskos','Abyssalus','Shallocis'):
        v=dict(d[k].get('drops') or {}); v.pop('always',None)                    # the table says it better
        if k in('Crystal Wyvern Queen','Dinopithecus King','Moeder','Grendel','Corrupted Master Controller','Rockwell Prime'): v.pop('harvest',None)
        d[k]['drops']=v or None
    # Tek engrams: what is NEW at each difficulty
    U=next((v for a,v in s.items() if a.startswith('Unlock')),{}); by={}
    for p,items in tablist(U):
        m=re.match(r'(Gamma|Beta|Alpha|Beta and Alpha)\s*(?:\((.*)\))?$',p)
        if m: by.setdefault(m[2] or None,{})[m[1]]=items
    un=[]
    for place,t in by.items():
        if 'Beta and Alpha' in t: t['Beta']=t.pop('Beta and Alpha')
        seen=set(); row={}
        for q in TIER:
            n=[z.replace('Cloning Chamber','Tek Cloning Chamber') if z=='Cloning Chamber' else z for z in t.get(q,[]) if z not in seen]; seen|=set(t.get(q,[])); row[q]=n
        un.append({'place':{'Island':'The Island'}.get(place,place),'new':row})
    if un: put(k,'tekUnlocks',un,f'wiki page: {NAME.get(k,k)}')
    top=U.get('items') or next((b.get('items') for a,b in U.get('tabs',{}).items() if 'Ascended' in a and b.get('items')),None)
    if top and not un and len(top[0])<40: put(k,'tekUnlocks',[{'place':None,'new':{'Any':top}}],f'wiki page: {NAME.get(k,k)}')
    H=STATS.get(NAME.get(k,k))
    if H: put(k,'bossHealth',H,f'wiki page: {NAME.get(k,k)}')

for k in W:
    if not d[k].get('drops') and not d[k].get('bossLoot'): pending['loot'].append(k)
    if d[k].get('drops') is None: d[k].pop('drops',None)

# ── babies: Dododex says outright when a baby eats what the adult eats ──
MEAT,FISH,VEG='Meat (raw or cooked)','Fish meat','Berries'
for foods,L_ in DX['babyFoods']:
    for k in L_:
        r=d[k].get('raising')
        if r and r['breedable'] and not r.get('foods'):
            put(k,'raising',{**r,'foods':foods},'Dododex: "What it eats (as an adult and baby)"')
for b in('Moschops','Gigantoraptor'):
    r=d['Aberrant '+b]['raising']
    if not r.get('foods'): put('Aberrant '+b,'raising',{**r,'foods':d[b]['raising']['foods']},f'same as the normal {b}')
if not d['Magmasaur'].get('audit',{}).get('gaps',{}).get('fields',{}).get('raisingDispute'):
    d['Magmasaur']['audit']['gaps']['fields']['raisingDispute']='Dododex lists only Ambergris for babies; the wiki and patch 341.28 say Sulfur works too'
JUNK={'Mutagel','Ammonite Bile','Angler Gel','Leech Blood','Raw Fish Meat '}
for k,L_ in DX['gathers'].items():
    if not d[k].get('gathers'): put(k,'gathers',L_,'Dododex gathering ratings, 3 of 5 or better')

# ── dossiers show the same diet + temperament ──
nd=0; now={(k,f):v for k,f,_,v in changes if f in('diet','temperament')}
for f in glob.glob(f'{repo}/data/dossiers/batch-*.json'):
    J=json.load(open(f)); hit=False
    for x in J:
        for a in('diet','temperament'):
            if (x['name'],a) in now:
                v=now[(x['name'],a)]; v=(v or '').capitalize() if a=='diet' else v
                if (x.get(a) or '')!=v: x[a]=v or None; hit=True; nd+=1
    if hit: json.dump(J,open(f,'w'),ensure_ascii=False,indent=1)
json.dump(d,open(f'{repo}/data/species.json','w'),ensure_ascii=False,indent=1)
print(dict(log),'| dossier lines',nd); print({k:(len(v),v) for k,v in pending.items()})
json.dump({'pending':pending,'changes':changes},open('/tmp/w/wild-result.json','w'),ensure_ascii=False)
