# From Nekatus's public code sheet (linked on the S-Dino Variants CurseForge page) + the mod's ARK Smart Breeding file 912815, read 2026-12-23.
# Adds S-Mammoth + S-Dunkleosteus, own saddles, S-Dreadmare food. Runs AFTER s_dino_mod_page.py.
import json,copy
R='/home/claude/tekos/'; d=json.load(open(R+'data/species.json')); T='2026-12-23'
asb={s['name']:s for s in json.load(open('/tmp/ref3/912815-SDinoVariants.json'))['species'] if s.get('name')}
def saddle(e,item,drops):
    e.update(saddle={'items':[item],'levels':{item:None},'level':None},rideable=True,saddleType=item,saddleLevel=None)
    e['variantNotes']=[x for x in e['variantNotes'] if 'saddle' not in x.lower()]+['Has its own saddle'+(f', from {drops} supply drops' if drops else '')]
    e['audit']['saddleSheet']={'checkedAt':T,'source':'Nekatus S-Dino code sheet'}
def new(n,base,num,**kw):
    e=copy.deepcopy(d[base]); s=asb[n]['fullStatsRaw']
    e.update(id=f"S_{base.upper()[:7]}_{num}",name=n,source='S-Dino Variants (Nekatus mod)',variants=['Standard','S-Variant'],obtain='tame',obtainNote='ASB asb-mod:912815',platformLimit=0)
    for i,k in enumerate(['health','stamina','torpor','oxygen','food',None,None,'weight']):   # stats straight from the mod file
        if k: assert e['baseStats'][k]==s[i][0],(n,k,e['baseStats'][k],s[i][0])
    b=asb[n]['breeding']; assert abs(e['breeding']['maturationSeconds']-b['maturationTime'])<1
    e['audit']={'numbers':{'checkedAt':T,'sources':'ASB','disputes':[],'resolved':[],'stillOpen':None},'facts':{'checkedAt':T,'sources':['mod page'],'fields':[]},
        'maps':{'checkedAt':T,'source':'mod page spawn rules + wiki Data:Spawn Map of the normal version'},'fill':{'checkedAt':T,'sameAsNormal':base},'modPage':{'checkedAt':T,'source':'curseforge.com s-dino-variants'}}
    e['environmentalResistances']=[*(['Cold immunity'] if base=='Mammoth' else []),'Radiation immunity']; e['badgeCategories']=[*e['badgeCategories'],'mod']
    e.update(kw); d[n]=e
new('S-Mammoth','Mammoth',2530,tamingMethod='Passive',tamingType='Passive, with the same food as a normal Mammoth',tamingNotes='You need to be level 80 to tame it.',specialRequirements='You need to be level 80 to tame it.',
 uniqueMechanics=['Stronger trumpet debuff','insulation for nearby survivors','platform saddle'],debuffAbilities=['Trumpet cuts enemy damage by 40%'],buffAuras=['Insulation'],
 variantNotes=['Once tamed: 20% more damage, 10% faster, 10% less health','Immune to radiation','30% bigger, with larger tusks','Trumpet weakens enemy damage by 40% instead of 25%','Gives insulation to those near it, wild or tamed','Its body gives far more resources when harvested'],
 dossierText="I heard the herd before I saw it, and then I saw the one that did not belong. It stood nearly a third taller than the others, with tusks I first took for fallen trees and a faint shimmer in its coat. I expected to be trampled. Instead it took food from my hand, once it judged me experienced enough to offer it. The cold itself seems to retreat around it, whether it is wild or tamed, and its trumpet leaves attackers noticeably weaker than a common Mammoth's would. Tribes fit it with a platform saddle and build upon its back.")
new('S-Dunkleosteus','Dunkleosteus',2531,spawnMaps=['Astraeos','Ragnarok','The Island','Valguero'],spawnZones=['Deep, dark water where Anglers live'],habitat='Deep, dark water where Anglers live',preferredBiome='Deep ocean',
 uniqueMechanics=['Swims backward','immune to jellyfish stun and dismount','extra weight reduction'],
 variantNotes=['Once tamed: 10% more damage, 10% faster, 10% less health','Immune to radiation','Swims backward',"Jellyfish can't stun or dismount it",'Cuts metal, crystal, obsidian, stone and oil weight by 25% more than a normal one','Lives in dark, deep water with Anglers'],
 dossierText="Something glimmered below me in the dark water, and I assumed it was another Angler. Then the glimmer turned and showed me its armor. This Dunkleosteus keeps to the deepest, blackest parts of the sea, and it does something I have never seen its common cousin do: it swims backward. I once watched it drift straight through a swarm of jellyfish without so much as a shudder. Miners prize it above the ordinary kind, for ore, stone and oil weigh even less in its keeping.")
saddle(d['S-Mammoth'],'S-Mammoth Saddle (platform)','yellow')
for n,dr in {'S-Andrewsarchus':'yellow and red','S-Deinonychus':'','S-Desmodus':'','S-Fenrir':'yellow and purple','S-Maewing':'yellow and purple','S-Griffin':'red'}.items(): saddle(d[n],n+' Saddle',dr)
d['S-Dreadmare'].update(favoriteFood='Cursed Pegasus Food')
d['S-Dreadmare']['variantNotes']=[x.replace('its own custom kibble','Cursed Pegasus Food') for x in d['S-Dreadmare']['variantNotes']]
d['S-Dreadmare']['tamingType']='Knockout, with Cursed Pegasus Food (unlocked at level 30)'
json.dump(d,open(R+'data/species.json','w'),indent=1,ensure_ascii=False)
p=R+'.claude/plans/find-out-later.md'; s=open(p).read()
for a,b in [('S-Direwolf, S-Griffin, S-Titanoscorpius.','S-Direwolf, S-Griffin, S-Titanoscorpius, S-Mammoth, S-Andrewsarchus, S-Deinonychus, S-Desmodus, S-Fenrir, S-Maewing.'),
 ('7. What is the custom kibble for **S-Dreadmare** called?\n8. ','7. Does the normal saddle also fit S-Mammoth, S-Andrewsarchus, S-Deinonychus, S-Desmodus and S-Maewing? The mod gives each its own.\n8. '),
 ('## Taming food (7)','## Taming food (6)'),('S-Dreadmare (custom kibble), ','')]: assert a in s,a; s=s.replace(a,b)
open(p,'w').write(s)
