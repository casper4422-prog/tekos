# Casper's rulings, part B: the 129 new creatures. Numbers = ARK Smart Breeding (ASA + S-Dino/Moro mod files). Facts = ark.wiki.gg + mod pages.
# No source = None (base melee isn't in ASB, so it is only filled where the wiki has it). One-off, kept as a record.
import json,glob,re
D='data/species.json'; d=json.load(open(D)); T='2026-12-22'; n0=len(d)
b={s['blueprintPath']:s for s in json.load(open('/tmp/ref/asb/values.json'))['species']}; idx={}
SKIP=re.compile(r'Mission|_STA|Gauntlet|Outpost|Escort|Retrieve|Hunt')
for f,B in [('/tmp/ref/asb/ASA-values.json',b),('/tmp/ref/mods/912815-SDinoVariants.json',{}),('/tmp/ref/mods/928824-Moros_Indomitable_Duo.json',{})]:
    for s in json.load(open(f))['species']:
        q=dict(B.get(s['blueprintPath'],{})); q.update({k:v for k,v in s.items() if v is not None})
        if q.get('name') and q.get('fullStatsRaw') and not SKIP.search(q['blueprintPath']): idx.setdefault(q['name'],q)
maps={}
for f in glob.glob('/tmp/maps/*.json'):
    m=json.load(open(f))
    for k in m['miss']+m['mod']: maps.setdefault(k,[]).append(m['map'])
IDX={'health':0,'stamina':1,'oxygen':3,'food':4,'weight':7}
KEYS=list(d['Palaeoctopus']); num=[2400]
FULL={'Spino':'Spinosaurus'}
def add(name,base=None,asb='same',wild=True,note='',**o):
    assert name not in d,name
    B=d[base] if base else {}; a=idx.get(name if asb=='same' else asb) if asb else None; num[0]+=1
    e={k:None for k in KEYS if k not in('equipment','saddle','eggs','speedsCmPerSec','statScalingTamed')}
    for k in ('variants','specialAbilities','attackTypes','canCarry','secondaryRoles','gatheringResources','environmentalResistances','buffAuras','debuffAbilities','uniqueMechanics','spawnMaps','spawnZones'): e[k]=[]
    e.update(id=re.sub(r'[^A-Z0-9]+','_',name.upper()).strip('_')+f'_{num[0]}',name=name,icon=B.get('icon') or '🐾',category='combat',source=B.get('source'),variants=[f'{base} Variant'] if base else ['Standard'],
      temperament='Aggressive' if wild else B.get('temperament'),diet=B.get('diet'),sizeClass=B.get('sizeClass'),gatheringEfficiency={},ratings={x:None for x in('combat','transport','speed','survivability')},
      saddleLevel=0,badgeCategories=['combat'],tameable=not wild,obtain='wild' if wild else 'tame',obtainNote=note,rideable=False if wild else B.get('rideable'),tamingMethod='Cannot be tamed' if wild else B.get('tamingMethod'))
    if wild: e['specialRequirements']='Cannot be tamed.'
    st={k:None for k in('health','stamina','oxygen','food','weight','melee','speed','torpor')}; sc={k:None for k in('health','stamina','oxygen','food','weight','melee','speed')}
    cols=[(c or {}).get('name') for c in (a or {}).get('colors') or []]; cols=[None if c in('Unknown','All muted no alb','Dark muted-g') or (c or '').endswith(' region') else c for c in cols]
    br={'method':None,'eggTempMin':None,'eggTempMax':None,'incubationSeconds':None,'gestationSeconds':None,'maturationSeconds':None,'matingCooldownMin':None,'matingCooldownMax':None}
    if a:
        r=a['fullStatsRaw']
        for k,i in IDX.items():
            if i<len(r) and r[i]: st[k]=r[i][0]; sc[k]=round(r[i][0]*r[i][1],4)
        if r[2]: st['torpor']=r[2][0]
        st['speed']=100; sc['speed']=0
        if not wild:
            e['statScalingTamed']={k:r[i][2] for k,i in IDX.items() if r[i]}|{'torpor':r[2][2],'melee':r[8][2],'speed':r[9][2]}
            x=a.get('breeding') or {}
            br.update(method='egg' if x.get('incubationTime') else 'gestation' if x.get('gestationTime') else None,eggTempMin=x.get('eggTempMin'),eggTempMax=x.get('eggTempMax'),
              incubationSeconds=round(x['incubationTime'],1) if x.get('incubationTime') else None,gestationSeconds=round(x['gestationTime'],1) if x.get('gestationTime') else None,
              maturationSeconds=round(x['maturationTime'],1) if x.get('maturationTime') else None,matingCooldownMin=x.get('matingCooldownMin'),matingCooldownMax=x.get('matingCooldownMax'))
    br.update(colorRegionNames=cols,colorRegions=sum(1 for c in cols if c)); e['colorRegionNames']=cols
    if o.pop('melee_of_base',None) and B: 
        st['melee']=B['baseStats'].get('melee')
        if a and st['melee'] is not None: sc['melee']=round(st['melee']*a['fullStatsRaw'][8][1],4)
    e.update(baseStats=st,statScaling=sc,breeding=br,torpor={'baseValue':st['torpor'],'depleteRate':None})
    for k,v in (o.pop('stats',None) or {}).items(): st[k]=v[0]; sc[k]=round(v[0]*v[1],4) if k!='torpor' else None
    sc.pop('torpor',None); e['torpor']['baseValue']=st['torpor']
    e['spawnMaps']=sorted(maps.get(o.pop('table',name),[]))
    e.update(o)
    e['audit']={'numbers':{'checkedAt':T,'sources':'ASB' if a else ('wiki' if st['health'] else 'none'),'disputes':[],'resolved':[],'stillOpen':None if st['melee'] is not None else 'base melee not sourced'},
      'facts':{'checkedAt':T,'sources':['page'],'fields':[]},'maps':{'checkedAt':T,'source':'wiki Data:Spawn Map' if e['spawnMaps'] else None}}
    d[name]=e
def short(x): return {'Spinosaurus':'Spino'}.get(x,x)
EXT='Extinction DLC'; LC='Lost Colony Expansion'; AST='Astraeos DLC'; FE='Fear Evolved Event'; WW='Winter Wonderland Event'
an=lambda w:'An' if w[0] in 'AEIOU' else 'A'
# ---- Corrupted + Enraged (Extinction)
C='Element has taken over its mind: it is stronger than the normal version, attacks everything around it, and cannot be tamed. It can damage Tek structures and may drop a Corrupt Heart.'
for x in ['Arthropluera','Carnotaurus','Chalicotherium','Dilophosaur','Dimorphodon','Giganotosaurus','Paraceratherium','Pteranodon','Raptor','Reaper King','Rex','Rock Drake','Spinosaurus','Stegosaurus','Triceratops','Wyvern']:
    base={'Reaper King':'Reaper','Wyvern':'Fire Wyvern'}.get(x,x); s=f'Corrupted {short(x)}'
    add(f'Corrupted {x}',base,s,source=EXT,habitat='Extinction (the Wasteland)',dossierText=f'{an(x)} {x} corrupted by Element on Extinction. {C}',uniqueMechanics=['May drop a Corrupt Heart','Can damage Tek structures'],
        note='wiki Corrupted Creatures: untameable',variants=[f'{x} Variant'],table=s)
    if not d[f'Corrupted {x}']['spawnMaps']: d[f'Corrupted {x}'].update(spawnMaps=['Extinction'],habitat='Extinction (not in the wild spawn list)')
for x in ['Rex','Triceratops']:
    add(f'Enraged Corrupted {x}',x,source=EXT,habitat='Extinction (Orbital Supply Drop events)',spawnMaps=['Extinction'],variants=[f'{x} Variant'],note='wiki Enraged Creatures: variant of Corrupted (untameable)',
        dossierText=f'A Corrupted {x} with the look of a Tek creature and the strength of an Alpha. It shows up rarely, during Orbital Supply Drop defenses on Extinction. It cannot be tamed.')
# ---- Revenants (Lost Colony)
RV='brought back from the dead by Rockwell on Lost Colony. It attacks anyone and anything in its way and cannot be tamed.'
for x in ['Brontosaurus','Carnotaurus','Dilophosaur','Dimorphodon','Direwolf','Iguanodon','Malwyn','Mammoth','Ossidon','Parasaur','Pteranodon','Raptor','Rex','Sabertooth','Spinosaurus','Stegosaurus','Therizinosaur','Troodon','Veilwyn','Yutyrannus']:
    s=f'Revenant {short(x)}'; add(f'Revenant {x}',x,s,source=LC,habitat='Lost Colony',dossierText=f'{an(x)} {x} {RV}',note='wiki Revenant Creatures: not tameable in any way',variants=[f'{x} Variant'],table=s)
for x,t in [('Bloated','Badly swollen with corruption, it implodes when it dies and deals heavy damage to everything nearby.'),('Hulking','An oversized, heavily muscled Revenant with far more health than the ordinary kind.')]:
    add(f'{x} Revenant','Revenant',None,source=LC,habitat='Lost Colony',dossierText=f'{t} It cannot be tamed.',note='wiki Revenant: tameable No',variants=['Revenant Variant'],sizeClass=None,**({'debuffAbilities':['Implodes on death (area damage)']} if x=='Bloated' else {}))
# ---- Lost creatures (Thrall mounts)
for x in ['Carnotaurus','Ceratosaurus','Cryolophosaurus','Desmodus','Dire Bear','Malwyn','Megatherium','Ossidon','Pulmonoscorpius','Raptor','Rex','Sabertooth','Spinosaurus','Therizinosaur','Thylacoleo','Woolly Rhino','Yutyrannus']:
    add(f'Lost {x}',x,f'Lost {short(x)}',source=LC,habitat='Lost Colony (ridden by Thralls)',spawnMaps=['Lost Colony'],dossierText=f'{an(x)} {x} ridden into battle by the Lost King\'s Thralls. It turns on anyone who breaks the colony\'s rules, and it cannot be tamed.',note='wiki Lost Creatures: not tameable in any way',variants=[f'{x} Variant'])
# ---- Ghosts (Fear Evolved)
for x in ['Anglerfish','Ankylosaurus','Argentavis','Bloodstalker','Burrowbuck','Cat','Ceratosaurus','Deinonychus','Gargantar','Gigantoraptor','Megalodon','Megaraptor','Otter','Spinosaurus','Therizinosaur','Tidepup','Veilwyn','Yi Ling','Autumn Drakeling','Spring Drakeling','Summer Drakeling','Winter Drakeling']:
    base='Drakeling' if x=='Summer Drakeling' else x
    add(f'{x} Ghost',base,f'{short(x)} Ghost',source=FE,icon='👻',category='event',rarity='event',temperament=None,diet=None,habitat='Fear Evolved event',variants=[f'{x} Variant'],note='wiki Ghost Creatures: not tamable',
        dossierText=f'A ghostly {x} that appears during Fear Evolved. Wild ghosts hit harder and take less damage than the real thing. They cannot be tamed, but they drop Ectoplasm, which crafts a ghost costume for your own {x}. The Ecto Lantern weakens them.',
        uniqueMechanics=['Drops Ectoplasm (ghost costume)','Weakened by the Ecto Lantern'])
# ---- Holiday
H=dict(asb=None,category='event',rarity='event')
add('Abominable Snowman','Gigantopithecus',source=WW,icon='⛄',habitat='Winter Wonderland event',attackTypes=['Giant snowball throw','Melee'],sizeClass=None,variants=['Yeti Variant'],note='wiki: tameable No',dossierText='Like a Yeti with wider shoulders and glowing red eyes. It hurls giant snowballs from a distance and has a huge pool of health. Beat it for 50 Mistletoe and 50 Coal. It cannot be tamed.',gatheringResources=['Mistletoe','Coal'],**H)
add("Santa's Big Helper",'Gigantopithecus',source=WW,icon='🎅',habitat='Winter Wonderland event',attackTypes=['Melee'],sizeClass=None,variants=['Yeti Variant'],note='wiki: tameable No',dossierText='A Yeti in a Santa hat. It charges in with its fists and is much easier to beat than the Abominable Snowman. Drops 9 Mistletoe and 9 Coal. It cannot be tamed.',gatheringResources=['Mistletoe','Coal'],**H)
add('Jerboa Elf','Jerboa',source=WW,icon='🧝',temperament='Neutral',habitat='Winter Wonderland event',variants=['Jerboa Variant'],note='wiki: tameable No',dossierText='A Jerboa in a green Santa hat, riding a sleigh. Knock it out of the sleigh and it fights back with a candy cane spear held in its tail. It cannot be tamed.',**H)
add('Pegomastax Grouch','Pegomastax',source=WW,icon='🎁',temperament=None,sizeClass=None,habitat='Winter Wonderland event',variants=['Pegomastax Variant'],note='wiki: tameable No',dossierText='An oversized Pegomastax in a Santa hat that steals from you and runs. Let it steal Gift Boxes to play its minigame, or beat it for 6 Mistletoe and 6 Coal. It cannot be tamed.',gatheringResources=['Mistletoe','Coal'],uniqueMechanics=['Gift Box minigame'],**H)
add('Flovis','Ovis',source='Eggcellent Adventure Event',icon='🌼',temperament='Skittish',habitat='Eggcellent Adventure event (2026)',variants=['Ovis Variant'],note='wiki: tameable No',dossierText='A green Ovis with bushes for wool and a wreath of flowers around its neck. Hit it and it bolts at startling speed. It drops a Flovis Seed, which grows a crop used for event items. It cannot be tamed.',gatheringResources=['Flovis Seed','Fiber','Rare Flower'],**H)
# ---- Reapers
RP=dict(source='Aberration DLC',icon='👹',environmentalResistances=['Radiation immune'],variants=['Reaper Variant'])
add('Subterranean Reaper King','Reaper',habitat='Aberration (called by an Alpha Nameless)',spawnMaps=['Aberration'],stats={'melee':(85,.05)},attackTypes=['Bite'],note='wiki: wild Reapers cannot be tamed',dossierText='The Reaper King that bursts out of the ground when enough Nameless gather around an Alpha. Like every wild Reaper, it cannot be tamed.',**RP)
add('Elemental Reaper King','Reaper',habitat='Aberration (Rockwell fight)',spawnMaps=['Aberration'],stats={'melee':(90,.05)},attackTypes=['Bite'],note='wiki: wild Reapers cannot be tamed',dossierText='The Reaper King that fights alongside Rockwell. It cannot be tamed.',**RP)
add('S-Reaper Queen','Reaper Queen',source='S-Dino Variants (Nekatus mod) — Aberration DLC (S-Variant)',icon='👹',variants=['S-Variant of Reaper Queen'],badgeCategories=['combat','mod'],spawnMaps=list(d['Reaper Queen']['spawnMaps']),habitat='Replaces 10% of Reaper Queens',environmentalResistances=['Radiation immune'],note='ASB mod file: no tame flags',dossierText='The glowing S- version of the Reaper Queen. Like the normal Queen, she cannot be tamed.')
# ---- Astraeos + Dragontopia
S200={k:v for k,v in dict(health=(200,.2),stamina=(150,.1),oxygen=(150,.1),food=(1200,.1),weight=(140,.02),melee=(100,.05),torpor=(180,.06)).items()}
for x,w in [('Piercer',''),('Snarer',''),('Warden',' Wardens drop loot more often than the other two kinds.')]:
    add(f'Skeleton {x}',None,None,source=AST,icon='💀',diet='omnivore',sizeClass='Medium',habitat='Pyranthos desert (Astraeos)',stats=S200,speedsCmPerSec={'walk':492,'swim':300},note='wiki: tameable No',variants=['Skeleton Variant'],dossierText=f'An undead Thrall in broken armor that guards treasure chests, mostly in the Pyranthos desert.{w} It cannot be tamed.')
add('Cave Minotaur','Minotaurus',source=AST,diet='omnivore',icon='🐂',habitat='Guards the Artifact of the Hunter (Astraeos)',stats={'melee':(100,.05)},variants=['Standard'],sizeClass=None,note='wiki: untameable cave creature; separate from the mod Minotaurus',dossierText='Half bull, half man, and very fast. Cave Minotaurs guard the Artifact of the Hunter in groups of two or three. They cannot be tamed; the Minotaurus you can tame comes from the Mythological Creatures mod.')
add('Lightning Triceratops','Triceratops',source=AST,habitat='Astraeos',note='wiki Lightning Creatures: untameable',dossierText='A Triceratops infused with lightning on Astraeos. It is stronger than a normal one, attacks everything around it, and cannot be tamed.')
add('Rhyniognatha Drone','Rhyniognatha',source=AST,habitat='Rhyniognatha Hive, Pyranthos (Astraeos)',sizeClass=None,note='wiki + ASB: not tameable',dossierText='A smaller, weaker Rhyniognatha found in groups of two to four inside the hive in the Pyranthos desert. It cannot be tamed.')
for x in ('Juggernaut','Sentinel'):
    add(f'Stone {x}',None,None,source='Dragontopia DLC',icon='🗿',temperament='Territorial',habitat='Dragontopia',variants=['Stone Construct Variant'],note='wiki Stone Construct: tameable No',dossierText='One of the Stone Constructs, the living stone soldiers of Dragontopia. It cannot be tamed.')
add('Alpha Palaeoctopus','Palaeoctopus',source='Tides of Fortune',category='alpha',habitat='Ocean Biome (Genesis 1), Dragontopia',note='Alpha creatures are not tameable (wiki Alpha Creatures)',dossierText='The Alpha version of the giant octopus. It cannot be tamed.')
# ---- Cave + swamp
add('Yeti','Gigantopithecus',source='Base Game',icon='🦍',habitat='Snow and ice caves',stats={'melee':(50,.04)},speedsCmPerSec={'walk':195,'swim':300},note='wiki: untameable',dossierText='A white Gigantopithecus found in the ice caves, with far more health and at very high levels. It attacks on sight and cannot be tamed.')
add('Polar Bear','Dire Bear',source='Base Game',icon='🐻‍❄️',habitat='Snow and ice caves',melee_of_base=True,note='Casper + wiki: untameable in the cave',dossierText='A high-level white Dire Bear that guards the snow and ice caves. It cannot be tamed. The white bear you can tame is the Dire Polar Bear.')
d['Polar Bear']['audit']['numbers']['stillOpen']="melee = normal Dire Bear's"
add('Diseased Leech','Leech',source='Base Game',habitat='Swamps and swamp caves',note='Casper: Wild & Bosses',dossierText='A Leech that carries Swamp Fever. You will find it in swamps and swamp caves.',debuffAbilities=['Swamp Fever'])
add('Light Bug',None,None,source='Aberration DLC',icon='🪲',temperament='Passive',category='utility',badgeCategories=['utility'],habitat='Aberration and other glowing areas',sizeClass='Small',note='wiki; Glowbug in the old game',
    stats=dict(health=(75,0),stamina=(100,0),oxygen=(150,0),food=(450,0),weight=(50,0),melee=(18,0),torpor=(100,0)),speedsCmPerSec={'walk':60,'swim':200,'fly':120},uniqueMechanics=['Holds 500 charge you can take'],dossierText='A large, glowing insect that carries Charge Light. Walk up and take the charge to power your light. It flees when attacked. Called the Glowbug in the old game.')
for k in d['Light Bug']['statScaling']: d['Light Bug']['statScaling'][k]=None
# ---- Tames
def tame(name,base,**o):
    B=d[base]; k=dict(preferredKibble=B.get('preferredKibble'),favoriteFood=B.get('favoriteFood'),tamingType=None,category=B['category'],badgeCategories=[x for x in B['badgeCategories'] if x!='mod'],melee_of_base=True); k.update(o)
    add(name,base,wild=False,**k)
    for f in ('equipment','saddle','eggs','speedsCmPerSec','harvests','canDamage','riderWeapons','shoulderPet'):
        if B.get(f) is not None and f not in o: d[name][f]=json.loads(json.dumps(B[f]))
    if (B.get('saddle') or {}).get('items'): d[name]['saddleType']=B['saddle']['items'][0]; d[name]['saddleLevel']=B['saddle'].get('level') or 0
    d[name]['audit']['numbers']['stillOpen']=None if name.startswith('S-T') else "melee = normal version's"
XS='On Genesis Part 1, wild X-creatures take 60% less damage from players and tames and deal 250% more.'
for x,h in [('Acrocanthosaurus','Bog'),('Cryolophosaurus','Arctic'),('Deinosuchus','Bog')]:
    tame(f'X-{x}',x,source='Genesis Part 1 DLC',habitat=f'{h} Biome (Genesis 1), Dragontopia',specialRequirements=XS,note='ASB tame flag on the X- blueprint',dossierText=f'The Genesis {h.lower()} form of the {x}, with its own set of colors.')
tame('Dire Polar Bear','Dire Bear',source='Ragnarok DLC',icon='🐻‍❄️',habitat='Snow areas (Ragnarok, Valguero)',note='wiki + ASB knockout flag; Casper: separate from Polar Bear',dossierText='A Dire Bear in white. It works exactly like a normal Dire Bear, and it is far more common on Valguero than on Ragnarok.')
SM='S-Dino Variants (Nekatus mod) — Dragontopia DLC (S-Variant)'
EX={'Khoron':['50% faster diving and sprinting','Double breeding range'],'Lumina':['Mounted weapons allowed in PvE'],'Umbra':['Mounted weapons allowed in PvE'],'Qilin':['Mounted weapons allowed in PvE'],'Xeranox':['50% weight reduction on gold ore, metal, crystal and alchemical crystals'],'Zuffin':[]}
for x,ab in EX.items():
    tame(f'S-{x}',x,asb=None,melee_of_base=False,source=SM,variants=[f'S-Variant of {x}'],badgeCategories=[y for y in d[x]['badgeCategories'] if y!='mod']+['mod'],habitat='Dragontopia (replaces 10% of the normal ones)',specialAbilities=ab,environmentalResistances=['Radiation immunity (S-variant)'],
        uniqueMechanics=['Can crossbreed with the normal version','+10% damage, +10% speed, -10% health once tamed'],note='S-Dino Variants official list; stats not in the mod data yet',dossierText=f'The glowing S- version of the {x}. It has a 10% chance to appear in place of a normal one, is immune to radiation, and can breed with the normal version.')
    d[f'S-{x}']['spawnMaps']=['Dragontopia']; d[f'S-{x}'].pop('speedsCmPerSec',None); d[f'S-{x}']['audit']['numbers']['stillOpen']='no numbers in the mod data yet'
add('S-Titanoscorpius',None,wild=False,source='S-Dino Variants (Nekatus mod)',icon='🦂',variants=['S-Variant'],badgeCategories=['combat','mod'],rideable=None,tamingMethod='Knockout',sizeClass=None,habitat='Near mountains, on most maps',attackTypes=['Stinger'],
    environmentalResistances=['Immune to bleed','Radiation immunity (S-variant)'],uniqueMechanics=['Cannot crossbreed'],note='ASB mod file: knockout flag',dossierText='A scorpion six times the normal size, with base stats that beat a Rex and a new stinger attack. It lives near mountains and cannot bleed. Unlike the other S-Dinos, it cannot crossbreed.')
for x,base in [('Moro Rex','Moro Rex Gen 1'),('Moro Raptor','Moro Raptor Gen 1')]:
    add(f'{x} Gen 2',base,'MoroRex Gen2' if x=='Moro Rex' else 'Moro Raptor Gen 2',wild=False,variants=['Gen 2'],temperament=None,rideable=True,tamingMethod='Knockout',badgeCategories=list(d[base]['badgeCategories']),spawnMaps=list(d[base]['spawnMaps']),habitat='Anywhere, on every map',
        note='Moro mod file: knockout flag; Casper: separate from Gen 1',dossierText=f'The second-generation {x} from Moro\'s Indomitable Duo, with its own model. Its base stats match Gen 1.')
    d[base]['variants']=['Gen 1']
# ---- Thralls: roles from the wiki's file names + outpost page. The wiki has ONE stat table for all Thralls.
TS=dict(health=(200,.2),stamina=(150,.1),oxygen=(150,.1),food=(1200,.1),weight=(140,.02),melee=(100,.05),torpor=(180,.06))
TH={'Archer':('Tamer class','A Thrall from the Tamer class.'),'Marksman':('Tamer class','A Thrall from the Tamer class. The game uses the same file for this one and the Archer.'),'Deadeye':('Sniper rifle','A Thrall that fights with a sniper rifle.'),
 'Demolisher':('Rocket launcher','A Thrall that fights with a rocket launcher.'),'Enforcer':('Cultist class','A Thrall from the Cultist class.'),'Gunslinger':('Pistol','A Thrall soldier that fights with a pistol.'),
 'Herald':('Flamethrower','A Thrall that carries a flamethrower. Heralds also make good early harvesters of thatch, wood and fiber.'),'Marauder':('Soldier','A Thrall soldier. Some carry grenades.'),
 'Piercer':('Crossbow','A Thrall that fights with a crossbow.'),'Scattershot':('Shotgun','A Thrall that fights with a shotgun.'),'Snarer':('Bola','A Thrall that throws bolas to pin you in place.'),
 'Subjugator':('Whip','A Thrall with a whip. It can pull you off your mount and knock the weapon out of your hands.'),'Warden':('Fighter with a shield','A Thrall fighter with a shield; some carry grenades. Wardens also make good early harvesters of thatch, wood and fiber.')}
for x,(w,t) in TH.items():
    add(f'Thrall {x}','Thrall',None,wild=False,source=LC,stats=TS,category=d['Thrall']['category'],badgeCategories=list(d['Thrall']['badgeCategories']),speedsCmPerSec={'walk':492,'swim':300},habitat='Lost Colony (outposts, City)',spawnMaps=['Lost Colony'],
        tamingMethod='Special',tamingType='Reward from an outpost vault; the type you get is random',primaryRole=w,rideable=False,variants=['Thrall Variant'],note='wiki: only as an outpost reward',specialRequirements='Requires Lost Colony. Cannot be bred.',
        dossierText=t+' You can only own one as a reward from an outpost vault, and the type is random. It can follow you, stand guard, harvest, or move items around your base.')
    d[f'Thrall {x}'].update(obtain='other'); d[f'Thrall {x}']['audit']['numbers']['stillOpen']='wiki has one stat table for all Thralls'
for x,w,t in [('Bounty Hunter','Breeding Pits','It fights with a wooden club from the back of a Desmodus.'),('Cavalry Commander',"Gladiator's Keep",'It rides an Ossidon and its metal claws make you bleed.'),('Forgemaster','Molten Works','Its flamethrower can hurt you even while you are mounted.')]:
    add(f'Thrall {x}','Thrall',None,source=LC,habitat=f'Lost Colony ({w} outposts)',spawnMaps=['Lost Colony'],primaryRole='Outpost boss',badgeCategories=['combat','boss'],variants=['Thrall Variant'],note='wiki: mini-boss file; outpost boss',dossierText=f'The boss of the {w} outposts on Lost Colony. {t}')
ids=[e['id'] for e in d.values()]; assert len(ids)==len(set(ids)),[i for i in ids if ids.count(i)>1]
new=list(d)[n0:]; print(len(new),'new | wild',sum(d[k]['obtain']=='wild' for k in new),'| vault',sum(d[k]['obtain']!='wild' for k in new)); print('no maps:',[k for k in new if not d[k]['spawnMaps']]); print('no stats:',[k for k in new if d[k]['baseStats']['health'] is None])
json.dump(d,open(D,'w'),indent=1,ensure_ascii=False)
