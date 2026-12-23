# Answers for the find-out-later list, researched 2026-12-23 (Casper: "work the find out later list. Youtube is your friend").
# Runs AFTER habitat_drag_2026_12_23.py. Only fills blanks. Then rewrites the lists in .claude/plans/find-out-later.md from what is still blank.
import json,re,sys
R=sys.argv[1].rstrip('/')+'/'; d=json.load(open(R+'data/species.json')); T='2026-12-23'; P=R+'.claude/plans/find-out-later.md'
S={'drag':"ark.wiki.gg/wiki/Drag_Weight table",'wiki':'ark.wiki.gg','scorp':'WaterBuffa1oman, "I Just Became The SCORPION KING" (YouTube, Nov 2026)','gen2':'Gymnastic Goldfish, Moro Rex Gen 2 full guide (YouTube)','raptor':"ark.wiki.gg Moro's Indomitable Duo"}
blank=lambda v:v is None or v==[] or v==''
log={}
def fill(n,f,v,src):
    if n in d and blank(d[n].get(f)) and not blank(v): d[n][f]=v; d[n].setdefault('audit',{})[f]={'checkedAt':T,'source':src}; log[f]=log.get(f,0)+1
own=lambda n:d[n]['obtain'] not in('hidden','wild')
# ── drag weight: 35 is a real value (it is the game's default, and these creatures use it) ──
W=json.load(open(R+'.claude/audit/dragweight-wiki-table.json')); W.update({'Crystal Wyvern Blood':416,'Crystal Wyvern Ember':416,'Crystal Wyvern Tropical':416,'Exo-mek':750,'Aberrant Salmon':32.5})
num=lambda x:int(x) if x==int(x) else x
for n,x in W.items(): fill(n,'dragWeight',num(x),S['drag'])
for n in d:
    if n.startswith('Thrall '): fill(n,'dragWeight',35,S['drag']+' (Thrall)')
BIGGER={'S-Dire Bear','S-Direwolf','S-Ossidon','S-Araneo','S-Gargantar','S-Titanoscorpius','S-Mammoth'}
for n in d:
    for pre in('S-','X-','Aberrant '):
        b=n[len(pre):]
        if n.startswith(pre) and n not in BIGGER and b in d and d[b].get('dragWeight'): fill(n,'dragWeight',d[b]['dragWeight'],'same as the normal one')
# ── S- dragons: 27 of the 29 S- creatures in the mod's own data have exactly the normal one's wild stats ──
for b in('Khoron','Lumina','Umbra','Qilin','Xeranox','Zuffin'):
    n='S-'+b
    if n in d and not any(isinstance(v,(int,float)) for v in d[n]['baseStats'].values()):
        d[n]['baseStats']=dict(d[b]['baseStats']); d[n].setdefault('audit',{})['numbers']={'checkedAt':T,'sources':['same as the normal one (true for 27 of 29 S- creatures in the mod data)']}; log['stats']=log.get('stats',0)+1
if d['S-Magmasaur']['baseStats'].get('melee') is None: d['S-Magmasaur'].setdefault('audit',{})['meleeNote']='mod page: higher starting damage than normal, no number given'
# ── roles, from each wiki page's Roles section ──
ROLES={'Coelacanth':'pet','Piranha':'combat pet','Purlovia':'combat','Scout':'support scout','Oasisaur':'support transport utility','Maeguana':'support utility','Liopleurodon':'support utility','Pachyrhinosaurus':'tank support transport','Solwyn':'combat support transport','Malwyn':'combat boss support','Gloon':'support scout utility','Aureliax':'combat support transport','Parrot':'scout utility pet','Burrowbuck':'scout utility','Palaeoctopus':'combat harvesting utility','Acrocanthosaurus':'combat tank','Giant Bee':'utility','Ichthyosaurus':'scout harvesting','Sabertooth Salmon':'combat pet','Tidepup':'support pet','Zuffin':'support transport harvesting pet','Vitryon':'combat','Silvanor':'combat support','Nanuqo':'combat','Pyraxus':'combat transport','Qilin':'support transport','Seahorse':'harvesting'}
for n,r in ROLES.items():
    fill(n,'roles',r.split(),S['wiki'])
    for v in('Aberrant '+n,'S-'+n,'X-'+n): fill(v,'roles',r.split(),'same as the normal one')
fill('Aberrant Salmon','roles',['combat','pet'],'same as the normal one'); fill('S-Queen Bee','roles',['utility'],'S-Dino mod page: makes honey')
for n in('Moro Rex Gen 1','Moro Raptor Gen 1','Moro Raptor Gen 2'): fill(n,'roles',['combat'],S['raptor'])
fill('Moro Rex Gen 2','roles',['combat'],S['gen2']); fill('S-Titanoscorpius','roles',['combat','utility'],S['scorp'])
for n in('Minotaurus','Cyclops'): fill(n,'roles',['combat'],'ClickTockClock guides (YouTube)')
for n in d:
    if n=='Thrall' or n.startswith('Thrall '):
        if own(n): fill(n,'roles',['combat'],S['wiki']); fill(n,'carriedBy',['Rhyniognatha'],S['wiki']+' (Thrall: carryable by)')
# ── carry ──
for n in('Ice Golem','Chalk Golem','Scrap Golem'):
    if blank(d[n].get('carriedBy')) and d[n].get('carriedBy') is None: d[n]['carriedBy']=[]; d[n].setdefault('audit',{})['carriedBy']={'checkedAt':T,'source':'same as the Rock Elemental (drag weight 1,000; nothing lifts it)'}; log['carriedBy']=log.get('carriedBy',0)+1
fill('Dire Polar Bear','carriedBy',d['Dire Bear']['carriedBy'],'same as the Dire Bear (both drag weight 295)'); fill('S-Queen Bee','carriedBy',d['Giant Bee'].get('carriedBy'),'same as the normal one')
if d['Exo-mek']['carriedBy'] is None: d['Exo-mek']['carriedBy']=[]; d['Exo-mek'].setdefault('audit',{})['carriedBy']={'checkedAt':T,'source':'drag weight 750; the strongest carrier stops at 600 (wiki)'}
# ── movement ──
for n in('Scrap Golem','Minotaurus','Pachycephalosaurus','Fenrisulfr','Spirit Direwolf','Spirit Dire Bear','Revenant','Bloated Revenant','Hulking Revenant','Alpha Hulking Revenant','Pulmonoscorpius Monarch','Astral Pulmonoscorpius Monarch','Erymanthian and Kalydonios','Grendel','Abominable Snowman',"Santa's Big Helper",'Pegomastax Grouch','Flovis'): fill(n,'movement','land',S['wiki'])
# ── taming ──
fill('Fjordhawk','favoriteFood','Fresh carcasses',S['wiki']); fill('Fjordhawk','tamingNotes','Kill wild creatures nearby and let it eat the bodies. If it gets hurt, the taming starts over.',S['wiki'])
fill('Titanosaur','tamingNotes',"It isn't tamed with food. Knock it out with cannons or catapults to the head, then put a saddle on it.",S['wiki'])
fill('Lamprey','tamingNotes','Caught with a Fish Basket, no food needed. It never comes back once it latches onto something.',S['wiki'])
fill('S-Titanoscorpius','favoriteFood','Kibble',S['scorp']); fill('S-Titanoscorpius','tamingNotes','Takes kibble (which kind is best is not confirmed). Its weak spot is low on the head, at the base of the blue.',S['scorp'])
# ── moves of creatures you can own ──
def both(n,a,s,src): fill(n,'attackTypes',a,src); fill(n,'specialAbilities',s,src)
both('Trilobite',None,["Doesn't fight back",'Climbs any slope'],S['wiki']); both('Aberrant Trilobite',None,["Doesn't fight back",'Climbs any slope'],'same as the normal one')
both('S-Queen Bee',None,['Makes honey while wandering, no hive'],'S-Dino mod page')
for b in('Unicorn','Khoron','Qilin','Xeranox','Zuffin'): both('S-'+b,d[b].get('attackTypes'),d[b].get('specialAbilities'),'same as the normal one')
x=d['S-Titanoscorpius']; x['attackTypes']=['Claw Swipe (knocks out)','Stinger (knocks out and slows)']; x['specialAbilities']=['Bleed Immunity',"Can't jump"]; x['audit']['attackTypes']={'checkedAt':T,'source':S['scorp']}
x=d['Moro Rex Gen 2']; x['attackTypes']=['Bite','Bite and Lift','Headbutt','Claw Swipe (damage over time)','Foot Stomp / Double Stomp (knockback)','Grab','Roar']
x['specialAbilities']=['Camouflage','Thermal Vision','Rest']+[s for s in x['specialAbilities'] if s not in('Camouflage','Thermal Vision','Rest')]; x['audit']['attackTypes']={'checkedAt':T,'source':S['gen2']}
# ── bosses and wild creatures: attacks described on their wiki pages ──
B='''Corrupted Master Controller|Eye lasers that dismount, Summons minions, Can only be hurt in the last phase
King Titan|Meteors that leave fire, Wipeout punch, Heals if pulled from the center
Thanatos|Meteors, Most of the King Titan's powers, Leaves after 15 minutes
Summoner|Summoning projectile, Teleport, Spotlight, Shield
Macro-Summoner|Summoning projectile, Teleport, Spotlight, Shield
Overseer|Stunning beams that dismount, Spawns Attack Drones and Defense Units, Shield
Rockwell|Homing element orbs, Tentacle slams, Tentacle shock that dismounts
Rockwell Prime|Tentacles, Acid gas
Crystal Wyvern Queen|Bite, Breath balls, Wing push, Switches between ground and air, Minions
Dinopithecus King|Leaping slam that dismounts, Calls its troop
Fenrisulfr|Ice Storm, Ice Spikes, Freezing burst, Spirit dash, Frozen armor
Hati and Sköll|Hati: calls Fenrir minions and Moonfreeze, Sköll: Fire Howl and Sunburn, Spirit charge
Steinbjörn|Heavy strikes, Frost storm of rocks and icicles, Calls Rubble Bears
Beyla|Poison projectile
Natrix|Stun, Thrown snakes that drain health, Araneo and Titanoboa and Onyc minions
Thodes|Wide sweeps, Hit that dismounts, Weak only while its eye pulses
Hydraskos|Claw swipe, Bite, Fire and ice and dark and lightning and poison breath
Minotarchos|Fast heavy strikes, Barrier stops you leaving
Kroaratos|Explosion, Burn, Goes for the heaviest creature
Abyssalus|Tentacle slams, Electrified tentacles, Shark and squid minions, Barrier
Shallocis|Tentacle slaps, Homing orbs, Calls enemy ships, Barrier
Colossus|Heavy long-reach strikes
Moeder|Bite, Electric orbs, Hides and heals while Eel Minions fight
Eel Minion|Bite, Electric shocks
Nunatak|Ice breath that slows, Calls Iceworm minions, Flies out of reach
Kirayli|Headbutt with big knockback
Lost Queen|Lost Tek Spear throw that ignores armor, Rebuilds herself
Lost King|Mounted on a Gigadesmodus that spews on the group, Calls Thralls
Revenant|Melee, Attacks in groups
Bloated Revenant|Melee, Explodes when killed
Hulking Revenant|Melee
Alpha Hulking Revenant|Melee
Pulmonoscorpius Monarch|Sting that bleeds and poisons
Astral Pulmonoscorpius Monarch|Sting that bleeds and poisons
Iceworm Queen|Strikes as it comes out of the ground
Iceworm Male|Comes out of the ground to attack
Insect Swarm|Swarms its target
Macrophage|Drains stamina, Stops sprinting
Super Turkey|Peck, Takes only 10% of creature melee damage
Love Bug|Bite, Resin spit
Reindeer|Bleed
Abominable Snowman|Snowball throw, Melee
Santa's Big Helper|Melee
Jerboa Elf|Melee, Candy cane spears from its sleigh
Pegomastax Grouch|Steals items and runs
Flovis|Doesn't fight back, Long jumps, Fast
Light Bug|Doesn't fight back, Holds charge light
GachaClaus|Makes gacha crystals from Mistletoe or Coal
Alpha Blood Crystal Wyvern|Blood-draining attack that heals it
Alpha X-Triceratops|Fights with X-Triceratops minions
Cave Minotaur|Fast melee, Fights in groups of two or three'''
for l in B.split('\n'):
    n,a=l.split('|'); assert n in d,n
    fill(n,'attackTypes',a.split(', '),S['wiki'])
SAME={'Alpha Deathworm':'Deathworm','Alpha Tusoteuthis':'Tusoteuthis','S-Reaper Queen':'Reaper Queen','Bunny Oviraptor':'Oviraptor','Lightning Infused Rex':'Rex','Enraged Lightning Rex':'Rex','Enraged Corrupted Rex':'Corrupted Rex','Enraged Corrupted Triceratops':'Corrupted Triceratops','Enraged Lightning Triceratops':'Triceratops','Lightning Dilophosaur':'Dilophosaur','Astral Mosasaurus':'Mosasaurus','Alpha Ice Wyvern':'Ice Wyvern'}
for n in d:
    m=re.match(r'(Lightning|Astral|Alpha) (.+)',n); b=SAME.get(n) or (m and m[2] in d and m[2]) or None
    if b and b in d and d[n]['obtain']=='wild': fill(n,'attackTypes',d[b].get('attackTypes'),f'same as the {b}')
json.dump(d,open(R+'data/species.json','w'),indent=1,ensure_ascii=False)
print('filled',log)
# ── rewrite the lists ──
V=[n for n in d if d[n]['obtain']!='hidden']; O=[n for n in V if own(n)]; X=[n for n in V if not own(n)]
nostat=lambda n:not any(isinstance(v,(int,float)) for v in (d[n].get('baseStats') or {}).values())
nomel=lambda n:not nostat(n) and d[n]['baseStats'].get('melee') is None
noab=lambda n:blank(d[n].get('attackTypes')) and blank(d[n].get('specialAbilities'))
def sec(t,L): return f'## {t} ({len(L)})\n\n- '+', '.join(L)+'\n\n' if L else ''
tame=json.dumps
nofood=lambda n:d[n]['obtain']=='tame' and d[n].get('tamingMethod') in('Knockout','Passive') and blank(d[n].get('favoriteFood')) and blank(d[n].get('preferredKibble')) and blank(d[n].get('tamingNotes'))
nodex=[n for n in O if not d[n].get('dododexTags') and d[n].get('dododexTags') is None]
a=sec('No stats at all',[n for n in O if nostat(n)])+sec('Only base melee missing',[n for n in O if nomel(n)])+sec('Abilities',[n for n in O if noab(n)])+sec('What can pick it up',[n for n in O if d[n].get('carriedBy') is None])+sec('Roles (combat, tank, transport...)',[n for n in O if not d[n].get('roles')])+sec('Taming food',[n for n in O if nofood(n)])+sec('How it moves',[n for n in O if not d[n].get('movement')])+sec('Drag weight',[n for n in O if not d[n].get('dragWeight')])
b=sec('No stats at all',[n for n in X if nostat(n)])+sec('Only base melee missing',[n for n in X if nomel(n)])+sec('Abilities',[n for n in X if noab(n)])+sec('How it moves',[n for n in X if not d[n].get('movement')])
t=open(P).read(); i=t.index('# Creatures you can own'); dd=t[t.index('## Not on Dododex'):t.index('# Wild and bosses')]; tail=t[t.index('# Assumed, worth a glance'):]
open(P,'w').write(t[:i]+'# Creatures you can own\n\n'+a+dd+'# Wild and bosses\n\n'+b+tail)
print(a[:2600]); print(re.findall(r'## .*',b))
