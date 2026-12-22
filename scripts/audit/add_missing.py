# Adds the creatures Casper approved on 2026-12-22 that spawn on official maps but had no entry.
# Every value below comes from ARK Smart Breeding (numbers) or ark.wiki.gg (facts, base melee, speeds, spawn tables).
# No source = None. Opinion fields stay None for Casper's later pass.  Usage: python3 -I scripts/audit/add_missing.py <ASA-values.json> <values.json>
import json,sys
D='data/species.json'; data=json.load(open(D)); T='2026-12-22'
asb={}
for f in (sys.argv[2],sys.argv[1]):
    for s in json.load(open(f))['species']:
        if s.get('blueprintPath') and s.get('fullStatsRaw'): asb[s['blueprintPath'].split('.')[-1]]=s
IDX={'health':0,'stamina':1,'oxygen':3,'food':4,'weight':7}
NULLS=['tamingSpeed','realWorldBasis','workstation','resourceProduction','structureFunctions','rarityRating','levelRange','packBehavior','territorialBehavior',
 'difficultyRating','beginnerFriendly','endGameViable','bossFightCapable','pvpMeta','resourceInvestment','maintenanceLevel','saddleArmor','preferredBiome','rarity','oxygenRequirement']
def make(key,n,bp,melee,speeds,maps,colors,wild=False,**k):
    a=asb[bp]; r=a['fullStatsRaw']; b=a.get('breeding') or {}
    base={s:(r[i][0] if r[i] else None) for s,i in IDX.items()}; base.update(melee=melee,speed=100,torpor=r[2][0])
    scale={s:(round(r[i][0]*r[i][1],4) if r[i] else None) for s,i in IDX.items()}; scale.update(melee=round(melee*r[8][1],4),speed=0)
    e={'id':key.upper().replace('-','_').replace(' ','_')+'_'+str(n),'name':key}
    e.update({f:None for f in NULLS})
    e.update(icon=k['icon'],category=k['category'],source=k['source'],variants=k['variants'],dossierText=k['dossier'],temperament=k['temperament'],
      diet=k['diet'],habitat=k['habitat'],sizeClass=k['size'],tamingMethod='Cannot be tamed' if wild else k['method'],tamingType=k.get('how'),
      preferredKibble=k.get('kibble'),favoriteFood=k.get('food'),torpor={'baseValue':r[2][0],'depleteRate':None},specialRequirements=k.get('special'),
      baseStats=base,statScaling=scale,saddleLevel=k.get('lvl') or 0,saddleType=k.get('saddle'),platformLimit=None,
      specialAbilities=k.get('abilities',[]),attackTypes=k.get('attacks',[]),canCarry=[],primaryRole=k.get('role'),secondaryRoles=[],
      gatheringResources=[],gatheringEfficiency={},ratings={x:None for x in('combat','transport','speed','survivability')},environmentalResistances=k.get('resist',[]),
      breeding={'method':None if wild else 'egg','eggTempMin':b.get('eggTempMin'),'eggTempMax':b.get('eggTempMax'),
        'incubationSeconds':round(b['incubationTime'],1) if b.get('incubationTime') else None,'gestationSeconds':None,
        'maturationSeconds':None if wild else round(b['maturationTime'],1),'matingCooldownMin':None if wild else b.get('matingCooldownMin'),'matingCooldownMax':None if wild else b.get('matingCooldownMax'),
        'colorRegionNames':colors,'colorRegions':sum(1 for c in colors if c)},
      buffAuras=k.get('buffs',[]),debuffAbilities=k.get('debuffs',[]),uniqueMechanics=k.get('mechanics',[]),spawnMaps=maps,spawnZones=[],
      badgeCategories=k['badges'],tameable=not wild,obtain='wild' if wild else k.get('obtain','tame'),obtainNote=k['note'],colorRegionNames=colors,rideable=not wild)
    if speeds: e['speedsCmPerSec']=speeds
    if not wild:
        e['statScalingTamed']={s:r[i][2] for s,i in IDX.items() if r[i]}|{'torpor':r[2][2],'melee':r[8][2],'speed':r[9][2]}
        e['equipment']=[k['saddle']]; e['saddle']={'items':[k['saddle']],'level':k['lvl']}
        if k.get('eggs'): e['eggs']=k['eggs']
    e['audit']={'numbers':{'checkedAt':T,'sources':k.get('nsrc','ASB+wiki'),'disputes':[],'resolved':[],'stillOpen':k.get('open')},
      'facts':{'checkedAt':T,'sources':['page'],'fields':['diet','temperament','tamingMethod','saddle']},'maps':{'checkedAt':T,'source':'wiki Data:Spawn Map (game spawn tables, ASA where available)'}}
    assert key not in data, key
    data[key]=e
XN='X- variant: base melee is the normal creature\'s; the wiki gives X-creatures +5% damage and -3% health once tamed.'
XS='On Genesis Part 1, wild X-creatures take 60% less damage from players and tames and deal 250% more.'
conca=dict(icon='🦖',category='combat',badges=['combat'],temperament='Territorial',diet='carnivore',size='Medium',method='Passive',
 how='Stun it with an explosive (C4, rocket launcher or grenade), climb on, then match the arrow sequence in mid-air. Repeat until the bar fills.',
 saddle='Conca Saddle',lvl=67,eggs=['Concavenator Egg'],role='Fast sand-swimming mount',
 abilities=['Sand swimming','Dust cloud (slows and suffocates)','Tail uppercut from underground','Mid-air tail smash (grounds the target)','Air tricks that boost damage and resistance'],
 attacks=['Bite','Tail Uppercut','Tail Smash'],buffs=['Pack Leader (highest-level pack member)'],debuffs=['Dust Cloud (slow, oxygen drain)'],
 mechanics=['Air-trick taming minigame','Shields its rider from sandstorms'])
cs={'walk':299.99,'walkSprintTamed':1199.99,'swim':501.02}; cc=['Body Highlights',None,'Underbelly/Fur',None,None,'Main Body']
make('Concavenator',2300,'Concavenator_Character_BP',27,cs,['Astraeos','Extinction','Ragnarok','Scorched Earth'],cc,source='Base Game',variants=['Standard'],habitat='Desert dunes',
 dossier='Concavenator swims through sand the way a shark swims through water. It hunts in packs, circling under the dunes and bursting out to strike. Stunning one with an explosive and riding out its aerial tricks is the only way to win it over.',
 note='wiki infobox yes + ASB non-violent flag',**conca)
make('Aberrant Concavenator',2301,'Concavenator_Character_BP_Aberrant',27,cs,['Aberration'],cc,source='Aberration DLC',variants=['Aberrant Variant'],habitat='Aberration',
 dossier='The Aberration form of the Concavenator: the same sand-swimming pack hunter with its own set of colors.',note='ASB non-violent flag on the Aberrant blueprint',**conca)
make('X-Concavenator',2302,'Volcano_Concavenator_Character_BP',27,cs,['Genesis Part 1'],cc,source='Genesis Part 1 DLC',variants=['Concavenator Variant'],habitat='Volcanic Biome (Genesis 1)',
 dossier='The Genesis volcano form of the Concavenator, with its own set of lava-toned colors.',special=XS,obtain='ask',open=XN,
 note='Added on Casper\'s OK, taming UNCONFIRMED: ASB has both tame flags off on this blueprint (base + Aberrant have it on). Check in-game.',**conca)
make('Palaeoctopus',2303,'Palaeoctopus_Character_BP',60,{'walk':750,'walkSprintTamed':1312.5,'swim':1200},['Astraeos','Dragontopia','Genesis Part 1'],
 ['Main Body','Tentacle Underside','Glow','Around Beak','Tips','Stripes'],icon='🐙',category='aquatic',badges=['combat','utility'],source='Tides of Fortune',variants=['Standard'],
 habitat='Ocean Biome (Genesis 1), Astraeos Sea',temperament='Patient',diet='carnivore',size='Massive',method='Knockout',
 how='Let it grab you on the seabed, then feed it Bio Toxin or Narcotics at each real bite until it passes out.',kibble='Exceptional Kibble',food='Raw Prime Fish Meat',
 saddle='Palaeoctopus Saddle',lvl=65,eggs=['Palaeoctopus Egg'],role='Grabbing, climbing ocean mount',
 dossier='A giant octopus that hides in plain sight on the seabed until something swims too close. It can grab a target in each arm, haul itself onto land, climb walls and jet away underwater. Tamed, it makes Prismatic Ink on its own.',
 abilities=['Two-arm grab and throw','Suffocate (land only)','Pressure Pulse (swimming only)','Super Swim','Camouflage','Climbing'],attacks=['Left/Right Arm Swipe','Pressure Pulse'],
 debuffs=['Suffocation','Slowed (Pressure Pulse)'],mechanics=['Produces Prismatic Ink','Taming by feeding narcotics while grabbed'],note='wiki infobox yes + ASB knockout flag')
def base(n): return data[n].get('speedsCmPerSec')
gen=dict(source='Genesis Part 1 DLC',habitat='Ocean Biome (Genesis 1)',category='aquatic',special=XS,open=XN)
XC=json.load(open('/tmp/xcolors.json'))
make('X-Archelon',2304,'Ocean_Archelon_Character_BP',28,base('Archelon'),['Dragontopia','Genesis Part 1'],XC['X-Archelon'],icon='🐢',badges=['utility','transport'],variants=['Archelon Variant'],
 temperament='Docile',diet='omnivore',size='Massive',method='Passive',kibble='Superior Kibble',food='Bio Toxin',saddle='Archelon Saddle',lvl=45,
 dossier='The Genesis ocean form of the Archelon, a giant sea turtle marked with glowing spots.',note='ASB non-violent flag on the X- blueprint',**gen)
make('X-Helicoprion',2305,'Ocean_Helicoprion_Character_BP',50,base('Helicoprion'),['Genesis Part 1'],XC['X-Helicoprion'],icon='🦈',badges=['utility','harvesting'],variants=['Helicoprion Variant'],
 temperament='Docile',diet='carnivore',size='Medium',method='Passive',food='Little Ratfish Treats',saddle='Helicoprion Saddle',lvl=91,eggs=['Helicoprion Egg'],
 dossier='The Genesis ocean form of the Helicoprion, the saw-jawed fish, marked with glowing spots.',note='ASB non-violent flag on the X- blueprint',**gen)
make('X-Xiphactinus',2306,'Ocean_Xiphactinus_Character_BP',23,base('Xiphactinus'),['Genesis Part 1'],XC['X-Xiphactinus'],icon='🐟',badges=['combat'],variants=['Xiphactinus Variant'],
 temperament='Frenzied',diet='carnivore',size='Large',method='Knockout',kibble='Superior Kibble',saddle='Xiphactinus Saddle',lvl=55,eggs=['Xiphactinus Egg'],
 dossier='The Genesis ocean form of the Xiphactinus, a fast predatory fish marked with glowing spots.',note='ASB knockout flag on the X- blueprint',**gen)
rp=dict(wild=True,icon='👹',category='combat',badges=['combat'],temperament='Aggressive',diet='carnivore',size='Large',source='Aberration DLC',variants=['Reaper Variant'],resist=['Radiation immune'],
 colors=data['Alpha Surface Reaper King']['colorRegionNames'])
make('Reaper Queen',2307,'Xenomorph_Character_BP_Female',75,{'walk':900,'swim':300},['Aberration','Dragontopia','Lost Colony','Valguero'],habitat='Element Region (Aberration)',
 dossier='The only way to get a Reaper of your own. Weaken a wild Queen and she will impregnate a survivor, who later gives birth to a baby Reaper King. The Queen herself can never be tamed.',
 special='Cannot be tamed. Impregnates survivors when very low on health; the baby is a Reaper King.',role='Source of ownable Reaper Kings',
 attacks=['Bite','Narcotic tail spikes','Impregnation'],abilities=['Impregnation','Burrowing','Fast health regeneration'],mechanics=['Weak to charge light','Drops Reaper Pheromone Gland'],
 note='wiki: only the King can be owned, by impregnation from a Queen (+ Casper)',**rp)
make('Surface Reaper King',2308,'Xenomorph_Character_BP_Male_Surface',85,{'walk':466,'swim':300},['Aberration','Dragontopia','Genesis Part 1'],habitat='The Surface (Aberration)',
 dossier='A wild Reaper King that stays buried on the surface of Aberration through the heat of the day. It cannot be tamed.',special='Cannot be tamed.',
 attacks=['Bite'],abilities=['Burrowing'],note='wiki: wild Reapers cannot be tamed (+ Casper)',**rp)
json.dump(data,open(D,'w'),indent=1,ensure_ascii=False)
print(len(data))
