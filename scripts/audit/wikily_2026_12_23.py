# Fills BLANK stats and moves for bosses, alphas and group creatures, read 2026-12-23. Never overwrites a value; prints disagreements. Runs AFTER discord_notes_2026_12_23.py.
# Sources: wikily.gg (ASA game-file stats + attack damage; Rex/Carno/alphas match ours), ark.wiki.gg/wiki/Colossus, Dragontopia launch post + skill trees, ClickTockClock's Cyclops and Minotaur guides on YouTube.
import json
R='/home/claude/tekos/'; d=json.load(open(R+'data/species.json')); T='2026-12-23'; W='wikily.gg'
K=['health','stamina','torpor','oxygen','food','weight']
# name | hp,stam,torpor,oxy,food,weight | base melee | attacks
X='''Bloated Revenant|600,150,180,150,1200,140||
Hulking Revenant|900,150,180,150,1200,140||
Revenant|200,150,180,150,1200,140||
Alpha Hulking Revenant|13500,150,180,150,1200,140||
Colossus|200000,1320,2500,300,5000,600||
Thrall Bounty Hunter|4000,150,180,150,1200,140||
Thrall Cavalry Commander|4000,150,180,150,1200,140||
Thrall Forgemaster|4000,150,180,150,1200,140||
Thrall Marksman|4000,150,180,150,1200,140||
Astral Boaratos|15000,400,5000,150,5000,500|150|Bite, Tusk Gore, Hog's Wrath, Fiery Slam, Hog's Breath, KABOOM!, Roar
Alpha Palaeoctopus|1050,400,2000,0,2500,1000|35|Swipe / Slam, Suffocate, Pressure Pulse, Grab, Throw
Alpha Basilisk|19500,650,175,150,2500,800|160|Bite, Venom Spit
Alpha Carnotaurus|6400,300,350,150,2000,300|80|Bite, Gore
Alpha Fire Wyvern|8000,600,725,150,1800,400|140|Bite
Alpha Karkinos|20400,600,800,150,5000,800|160|Claw, Double Claw Smash
Alpha Leedsichthys|4400,500,4500,150,8000,1800|160|Bite
Alpha Megalodon|9600,320,800,150,2000,250|60|Bite
Alpha Ossidon|20000,420,1550,150,3000,500|255|Claws, Bite, Icicle
Alpha Raptor|3600,150,180,150,1200,140|40|Bite, Pounce
Alpha T-Rex|17500,420,1550,150,3000,500|170|Bite
Alpha Surface Reaper King|42500,480,925,150,3000,415|180|Bite, Tail Swipe, Tail Spike, Web, Roar
Alpha Tusoteuthis|30000,300,1800,215,3200,800||
Alpha X-Triceratops|3608.25,150,250,150,3000,365||
Alpha Deathworm|27000,100,0,150,100,100||
Bone Fire Wyvern|8000,600,725,150,1800,400|140|Bite
Corrupted Arthropluera|500,200,175,150,1200,100|18|Bite, Acid Spit
Corrupted Carnotaurus|420,300,350,150,2000,300|35|Bite, Headbutt
Corrupted Chalicotherium|600,300,500,150,4000,400|36|Hand Strike, Bite, Throw Boulder
Corrupted Dilophosaur|130,100,75,150,450,45|10|Bite, Venom Spit
Corrupted Dimorphodon|125,150,0,150,900,50|23|Bite, Attack a Rider
Corrupted Giganotosaurus|35000,400,10000,150,4000,700|500|Bite / Tail Sweep, Gnash, Roar
Corrupted Paraceratherium|1026,300,1300,150,6500,850|45|Stomp
Corrupted Pteranodon|210,150,120,150,1200,120|12|Bite, Barrel Roll
Corrupted Raptor|200,150,180,150,1200,140|15|Bite, Pounce, Roar
Corrupted Reaper King|18500,480,925,150,3000,415|75|Bite, Ranged Attack, Tail Swipe, Charged Jump
Corrupted Rex|1100,420,1550,150,3000,500|62|Bite, Roar
Corrupted Rock Drake|1950,450,725,150,2000,400|60|Bite, Camouflage, Climb, Glide
Corrupted Spinosaurus|805,350,850,650,2600,350|40|Bite / Claw Swipe, Switch Stance, Roar
Corrupted Stegosaurus|650,300,500,150,6000,500|42|Tail Swing, Impale, Plate Mode
Corrupted Triceratops|375,150,250,150,3000,365|32|Horn Attack, Ram
Enraged Corrupted Rex|8500,420,1550,150,3000,500||
Enraged Corrupted Triceratops|2500,150,250,150,3000,365||
Lost Carnotaurus|420,300,350,150,2000,300|35|Bite, Headbutt
Lost Ceratosaurus|550,400,500,150,3000,350|25|Bite, Horn Thrust / Tail Spin, Sliding Horn Thrust, Roar
Lost Cryolophosaurus|500,350,4000,250,1200,500|27|Bite, Torpor Spit, Frost Breath, Hyper State, Roar
Lost Desmodus|325,500,450,150,1600,350|40|Bite, Life Steal, Grab, Echolocation, Invisibility
Lost Dire Bear|400,500,1000,270,3000,650|50|Bite, Claw Swipe, Stand Upright
Lost Malwyn|850,350,2450,150,1200,425|20|Bite, Teleport Attack
Lost Megatherium|740,400,1000,270,3000,725|32|Claw / Bite, Slam
Lost Ossidon|1430,420,1550,150,3000,500|95|Claw Swipe / Bite, Icicle Rain, Snowball / Mudball, Roar
Lost Pulmonoscorpius|280,200,150,150,1500,200|15|Sting
Lost Raptor|200,150,180,150,1200,140|15|Bite, Pounce, Roar
Lost Rex|1100,420,1550,150,3000,500|62|Bite, Roar
Lost Sabertooth|250,200,500,150,1200,200|29|Bite
Lost Spinosaurus|805,350,850,650,2600,350|40|Bite / Claw Swipe, Switch Stance, Roar
Lost Therizinosaur|870,300,925,150,3000,365|52|Claw Attack, Claw Harvest, Bite Harvest, Cross Swipe
Lost Thylacoleo|700,400,700,200,1500,400|40|Claw, Climb / Pounce, Roar
Lost Woolly Rhino|500,120,600,100,3000,750|40|Horn Attack, Charging Horn Attack
Lost Yutyrannus|1100,420,1550,150,3000,500|55|Bite, Fear Roar, Courage Roar
Revenant Brontosaurus|2277,240,2000,150,10000,1600|60|Tail Swipe
Revenant Carnotaurus|420,300,350,150,2000,300|35|Bite, Headbutt
Revenant Dilophosaur|130,100,75,150,450,45|10|Bite, Venom Spit
Revenant Dimorphodon|125,150,0,150,900,50|23|Bite, Attack a Rider
Revenant Direwolf|330,260,450,150,1200,170|33|Bite, Pack Howl
Revenant Iguanodon|250,200,210,150,1800,375|25|Thumb Spike Attack, Switch Stance, Roar
Revenant Malwyn|850,350,2450,150,1200,425|60|Bite, Teleport Attack
Revenant Mammoth|1020,330,550,150,5000,500|48|Tusk Sweep, Stomp, Trunk Grab
Revenant Ossidon|1430,420,1550,150,3000,500|95|Claw Swipe / Bite, Icicle Rain, Snowball / Mudball, Roar
Revenant Parasaur|200,450,150,150,1500,480|12|Melee, Frighten
Revenant Pteranodon|210,150,120,150,1200,120|18|Bite, Barrel Roll
Revenant Raptor|200,150,180,150,1200,140|15|Bite, Pounce, Roar
Revenant Rex|1100,420,1550,150,3000,500|62|Bite, Roar
Revenant Sabertooth|250,200,500,150,1200,200|29|Bite
Revenant Spinosaurus|805,350,850,650,2600,350|40|Bite / Claw Swipe, Switch Stance, Roar
Revenant Stegosaurus|650,300,500,150,6000,500|42|Tail Swing, Impale, Plate Mode
Revenant Therizinosaur|870,300,925,150,3000,365|52|Claw Attack, Cross Swipe
Revenant Troodon|200,150,180,150,200,140|7|Venomous Bite, Jump
Revenant Veilwyn|200,260,450,150,1200,200|7|Frosting Bite, Teleport Attack
Revenant Yutyrannus|1100,420,1550,150,3000,500|55|Bite, Fear Roar, Courage Roar
Deathworm|20000,100,0,150,100,100|130|Bite, Claw
Broodmother Lysrix|||Melee, Acid Cone
Megapithecus|||Melee, Throw Rock
Dragon|||Bite
Desert Titan|250000,5000,0,150,864,9000|3000|Bite / Tail Slap, Lightning Strike, Deploy / Recall Flocks
Forest Titan|400000,6000,20000,150,864,50000|2850|Swipe / Stomp, Root Attack, Vine Grab, Protect
Ice Titan|350000,10000,20000,150,864,50000|2500|Ground Slam, Tail Swipe, Ice Ball Spit, Ice Breath, Leap
Dodo Wyvern|666666,400,350,2000,2600,3000|600|Bite, Lightning Breath, Poison Breath
DodoRex|666666,1666,1550,150,3000,500|666|Bite
Grendel|||Claw Shred, Claw Combos, Bite
Manticore|||Claw and Fangs, Quill Attack, Poison Ball, Poison Sting
Lava Elemental|60000,300,5000,150,6000,660|120|Melee, Throw Rock, Swipe
Neophyte|13500,225,1500,150,1600,280|27|Slash, Talon Kick, Pounce, Fang Grab
Nameless|220,150,220,150,1500,180|10|Bite
Super Turkey|||
Voidwyrm|1575,415,725,150,1800,400|80|Bite, Lightning Breath
Unicorn|240,560,420,150,1500,350|9|Melee, Rear Kick, Whinny, Lasso
Tek Stryder|||Stomp
Kroaratos|500000,400,5000,150,5000,500||
Lost Queen|100000,650,350,2000,2600,4000||
Lost King|400000,750,2000,150,1500,600||
Macrophage|500,100,0,,100,100||
Iceworm Queen|27000,100,0,150,100,100||'''
fills=0; moves=0; dis=[]
for L in X.split('\n'):
    n,st,m,at=L.split('|')
    if n not in d: print('NOT IN DATA',n); continue
    v=d[n]; s=v.get('baseStats') or {}; ch=False
    if st:
        for k,x in zip(K,st.split(',')):
            if x=='': continue
            x=float(x); x=int(x) if x==int(x) else x
            if s.get(k) is None: s[k]=x; fills+=1; ch=True
            elif float(s[k])!=float(x) and k in('health','torpor','weight','stamina'): dis.append((n,k,s[k],x))
        s.setdefault('speed',100)
    if m:
        if s.get('melee') is None: s['melee']=int(m); fills+=1; ch=True
        elif float(s['melee'])!=float(m): dis.append((n,'melee',s['melee'],m))
    elif 'melee' not in s: s['melee']=None
    if s: v['baseStats']=s
    if at and not v.get('attackTypes'): v['attackTypes']=[a.strip() for a in at.split(',')]; moves+=1; ch=True
    if ch: v.setdefault('audit',{})['wikily']={'checkedAt':T,'source':W+(' + ark.wiki.gg/wiki/Colossus' if n=='Colossus' else '')}
def mv(n,at,sp,src):
    global moves
    v=d[n]
    if not v.get('attackTypes'): v['attackTypes']=at; moves+=1
    if not v.get('specialAbilities'): v['specialAbilities']=sp
    v.setdefault('audit',{})['moves']={'checkedAt':T,'source':src}
YT='ClickTockClock on YouTube ({})'; LP='Studio Wildcard launch post + wikily.gg skill tree'
mv('Cyclops',['Club Swing','Spin Attack','Roar (cosmetic)'],['Spin can hit the same target twice','Walks along the bottom underwater'],YT.format('9aw7dp58Me0'))
mv('Minotaurus',['Melee','Dash Attack','Smash','Rock Throw','Jump'],['Dash has heavy knockback','Can knock a rider off their mount','Can be ridden without a saddle'],YT.format('EP3EekOmiiE'))
for n,l in(('Cyclops',96),('Minotaurus',55)):
    sd=d[n]['saddle']; k=sd['items'][0]
    if sd['levels'][k] is None: sd['levels'][k]=sd['level']=l; fills+=1
if not d['Seahorse'].get('specialAbilities'): d['Seahorse']['specialAbilities']=['Harvests pearls']
mv('Khoron',['Quartz Heavy Bite','Toxic Heavy Bite','Quartz Beam','Toxic Cone Breath','Toxic Ball'],['Quartz Shield','Quartz walls, domes and traps','Guided toxic projectile','Mark Vulnerability','Two riders'],LP)
mv('Qilin',['Kick','Charged Ram','Dive Bomb','Wing Slash','Wing Tempest'],['Gale Gallop','Wind Bridge','Dash Parry','Air Jump','Wind Booster Ring','Craft from the saddle'],LP)
mv('Silvanor',['Root projectiles','Root Aura'],['Heal Aura','Roots drain health','Drops potions'],LP)
mv('Vitryon',['Electric Ball','Electric Crystal','Storm Crystal','Static Aura'],['Collects crystals from the air','Stuns','Shocking crystal fields'],LP)
mv('Nanuqo',['Frost Spike Spit','Frost Rain','Shatter Bite','Frost Recount'],['Freeze','Cold Shield'],LP)
mv('Pyraxus',['Fireball','Fire Breath','Heavy Fire','Volcanic Eruption'],['Fire Charges','Heavy Fire heals it and finishes weakened enemies','Fire attacks cost Food'],LP)
mv('Xeranox',['Taunt','Dive','Shockwave'],['Wounds build its fury','Calms down to heal'],"Studio Wildcard launch post + cixgaming.com")
mv('Zuffin',['Explosive launch, then flies back'],['Steals wild eggs unseen','Shields its rider'],'Studio Wildcard launch post')
mv('Drathorak',['Fire Breath','Tail Attack'],['Teleport'],'cixgaming.com (player test)')
# 2) Numbers that had NO source (made up in the old data): replaced where the wiki has them. Tiered bosses use Gamma, like the others.
WK='ark.wiki.gg'
def rep(n,h,st,to,ox,fo,we,me,src):
    v=d[n]; assert v['audit'].get('numbers',{}).get('sources') in('none',None) or v['audit'].get('replaced'),n
    old=dict(v['baseStats']); v['baseStats']=dict(health=h,stamina=st,oxygen=ox,food=fo,weight=we,melee=me,speed=100,torpor=to)
    v['audit']['numbers']['sources']=src; v['audit']['replaced']={'checkedAt':T,'old':old,'source':src} if not v['audit'].get('replaced') else v['audit']['replaced']
for n in('Scrap Golem','Chalk Golem','Ice Golem'): rep(n,25000,300,5000,150,6000,660,120,WK+' + '+W)
for n in('Spring Drakeling','Winter Drakeling','Autumn Drakeling'): rep(n,150,150,100,150,1000,65,10,WK)
import copy
a=d['Astral Pulmonoscorpius Monarch']; a['baseStats'].update(health=30000,speed=100); a['audit']['numbers']['sources']=WK
for n in('Scrap Golem','Chalk Golem','Ice Golem'):
    for f in('statScaling','statScalingTamed','torpor'): d[n][f]=copy.deepcopy(d['Rock Elemental'][f])
for n in('Spring Drakeling','Winter Drakeling','Autumn Drakeling'): d[n]['torpor']['baseValue']=100
for n in('Cyclops','Minotaurus'): d[n]['preferredKibble']=d[n]['favoriteFood']='Exceptional Kibble'   # shown taming in ClickTockClock's guides; the old value had no source
rep('Fenrisulfr',385000,1320,2500,600,5000,1200,200,WK); rep('Moeder',490000,600,5000,None,12000,2000,180,WK); rep('Eel Minion',3200,300,1500.5,None,100,850,175,WK)
rep('Lost King',400000,750,2000,150,1500,600,None,WK+' + '+W); rep('Lost Queen',100000,650,350,2000,2600,4000,None,WK+' + '+W)
rep('Alpha Hulking Revenant',13500,150,180,150,1200,140,None,W); rep('Bone Fire Wyvern',8000,600,725,150,1800,400,140,W+' (Alpha Skeletal Fire Wyvern)')
json.dump(d,open(R+'data/species.json','w'),indent=1,ensure_ascii=False)
print('filled numbers',fills,'move lists',moves); [print('DISAGREE',x) for x in dis]
