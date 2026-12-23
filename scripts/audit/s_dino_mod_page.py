# S- creatures from Nekatus's own CurseForge pages (S-Dino Variants 912815, Fantastic Tames 1177331), read 2026-12-22.
# Runs AFTER fill_facts_2026_12_22.py (it corrects what that script copied from the normal creature).
import json
R='/home/claude/tekos/'; d=json.load(open(R+'data/species.json'))
SAME={'Ankylo':'Ankylosaurus','Therizinosaurus':'Therizinosaur'}
ALL='Once tamed: 10% more damage, 10% faster, 10% less health'
GUNS='Weapons can be used while riding'
RED='Halves the weight of metal, metal ingots, obsidian, crystal, stone, polymer and black pearls'
HELP='Makes knocked-out wild creatures eat faster, so they tame faster (servers can turn this off)'
N={
'S-Andrewsarchus':['Lives in grassland','Its saddle comes from yellow and red supply drops'],
'S-Ankylo':['Keeps farming past half its carry weight'],
'S-Doedicurus':['Keeps farming past half its carry weight','Cuts sand weight by 75%'],
'S-Araneo':['Bigger and hairier','Runs twice as fast once tamed','Uses less stamina to run and attack'],
'S-Ceratosaurus':[GUNS],
'S-Daeodon':['Hits an area','Does not heal','Starts with Rex-level stats'],
'S-Dire Bear':[RED+', plus sand and sulfur','20% bigger'],
'S-Direwolf':['About 30% bigger','Has its own saddle, from purple and yellow supply drops'],
'S-Fasolasuchus':['Digs up metal instead of flint'],
'S-Fenrir':['Can be bred','Lives in snow','Keeps its abilities from the original ARK'],
'S-Gargantar':['Cuts metal, crystal, obsidian, stone and wood weight by 70%','Can be set to harvest chosen resources','Flies twice as fast in its slow sprint','Holds its dive speed longer','20% bigger'],
'S-Giganotosaurus':['Replaces half of all Giganotosaurus spawns','Twice the starting stamina','Heavy Stomp hits 30% harder'],
'S-Griffin':['Flies backwards faster','Has its own saddle'],
'S-Hesperornis':[HELP],'S-Shinehorn':[HELP],
'S-Helicoprion':[GUNS],
'S-Khoron':['Double the breeding range','Dives and sprints 50% faster'],
'S-Maewing':[GUNS],'S-Maeguana':[GUNS],
'S-Magmasaur':['Higher starting damage','Wider attacks','Taunt halves the damage it takes','Can be set to harvest metal, stone, flint, crystal or obsidian','Smelts faster than a refining forge'],
'S-Managarmr':['Ice breath does 20 instead of 15','No real limit on strafes and dashes once tamed','Strafes and dashes cost half the stamina','Forward dash reaches twice as far'],
'S-Mantis':[RED],
'S-Megalodon':['Attacks 50% slower but 50% harder','Jellyfish can\'t stun or dismount it','Has the Carcharodontosaurus blood rage'],
'S-Megalosaurus':['Stays awake in daytime, still stronger at night'],
'S-Megaraptor':[GUNS,'Triple damage when hunting alone, instead of double','Regenerates like an Argentavis when it eats a corpse'],
'S-Ossidon':['Last claw hit does triple damage instead of double','Rider bonus stacks to 50 instead of 20','Grows up to 2.5 times its size with levels'],
'S-Qilin':[GUNS+' (PvE)'],'S-Umbra':[GUNS+' (PvE)'],'S-Lumina':[GUNS+' (PvE)'],
'S-Rhyniognatha':['No slowdown while carrying a creature','Can be bred (servers can turn this off)'],
'S-Queen Bee':['Has no hive','Makes honey while wandering','Spawns where normal bees do'],
'S-Titanoscorpius':['Spawns near mountains on every map','Better starting stats than a Rex','6 times the size of a normal scorpion','New stinger attack','Immune to bleed','Can\'t be crossbred'],
'S-Snow Owl':[GUNS,'Flies backwards','Heals twice as much as a normal owl','Takes 30% more food to tame'],
'S-Triceratops':['Starts with Rex-level stats','Ram does up to 1,000 damage','Takes far less damage to the head and reflects it','Hits harder in a group'],
'S-Xeranox':['Halves the weight of gold ore, metal ore, crystal and alchemy crystals'],
'S-Velonasaur':[GUNS],
'S-Unicorn':['Replaces half of all Unicorn spawns'],'S-Carcharodontosaurus':['Replaces half of all Carcharodontosaurus spawns'],
'S-Dreadmare':['Tamed with its own custom kibble, unlocked at level 30'],
}
MELEE={'S-Triceratops':60,'S-Ossidon':135,'S-Daeodon':62,'S-Megalodon':60,'S-Magmasaur':None,'S-Queen Bee':None}
DRAGONS={'S-Khoron','S-Lumina','S-Umbra','S-Qilin','S-Xeranox','S-Zuffin'}
changed=[]
for n,e in d.items():
    if not n.startswith('S-') or e['obtain'] in('wild','hidden'): continue
    e['variantNotes']=[ALL,'Immune to radiation']+N.get(n,[])
    b=d.get(SAME.get(n[2:],n[2:]))
    if n in DRAGONS or n=='S-Titanoscorpius': continue
    m=MELEE[n] if n in MELEE else (b or {}).get('baseStats',{}).get('melee')   # the +10% is a taming bonus, so the base is the normal creature's
    if e['baseStats'].get('melee')!=m: changed.append((n,e['baseStats'].get('melee'),m)); e['baseStats']['melee']=m
    if isinstance(e.get('statScaling'),dict): e['statScaling']['melee']=round(m*.05,4) if m else None
def own_saddle(n,items):
    e=d[n]; e['saddle']={'items':items,'levels':{i:None for i in items},'level':None}; e.update(rideable=True,saddleType=items[0],saddleLevel=None)
own_saddle('S-Direwolf',['S-Direwolf Saddle']); own_saddle('S-Griffin',['S-Griffin Saddle']); own_saddle('S-Titanoscorpius',['S-Titanoscorpius Saddle','S-Titanoscorpius Platform Saddle'])
d['S-Daeodon']['specialAbilities']=[x for x in d['S-Daeodon']['specialAbilities'] if x!='Passive Healing']
d['S-Daeodon']['roles']=[x for x in d['S-Daeodon']['roles'] if x!='support']   # no healing
d['S-Titanoscorpius'].update(attackTypes=['Stinger Attack'],specialAbilities=['Bleed Immunity'])
d['S-Triceratops'].update(preferredKibble='Exceptional Kibble',favoriteFood='Exceptional Kibble')   # "yellow kibble" = Exceptional (Casper)
d['S-Ossidon'].update(tamingMethod='Knockout',preferredKibble=None,favoriteFood='S-Ossidon Potion')
d['S-Andrewsarchus'].update(tamingMethod='Knockout',tamingNotes='The original honey ride also works.')
d['S-Helicoprion']['tamingNotes']='Can also be tamed passively, like the normal one.'
d['S-Dreadmare'].update(preferredKibble=None,favoriteFood=None)
for n,e in d.items():
    if n.startswith('S-') and 'variantNotes' in e: e.setdefault('audit',{})['modPage']={'checkedAt':'2026-12-22','source':'curseforge.com s-dino-variants'+('-fantastic-tames' if n in('S-Pyromane','S-Dreadmare') else '')}
json.dump(d,open(R+'data/species.json','w'),indent=1,ensure_ascii=False)
print(len(changed),'melee changed'); print(changed); print('noted but not in TekOS:',[n for n in N if n not in d])
