# MoroNada's own docs (Drive folder linked on mod 928824) + Nekatus's Mythological Creatures page and code sheet (mod 1122696), read 2026-12-23. Runs AFTER casper_answers_2026_12_23.py.
import json
R='/home/claude/tekos/'; d=json.load(open(R+'data/species.json')); T='2026-12-23'
LAB='Or make one in the lab: extract DNA, build an egg in the DNA Sequencer and hatch it in the GMH Incubator.'
d['Moro Rex Gen 1'].update(attackTypes=['Bite','Fear Roar','Tail Swipe','Claw Swipe','Foot Stomp','Grab','Communication Roar'],
 specialAbilities=['Camouflage (ends when it attacks)','Fear on wild creatures','Bleed from claw swipes','Courage buff for tames','Wins the trust of wild Raptors','Melee boost for each kill while grabbing','Heals while resting'],
 tamingNotes='Can be knocked out, but it is extremely hard. '+LAB,tamingType='Knockout, or made in the lab')
d['Moro Rex Gen 1']['baseStats']['melee']=108; d['Moro Rex Gen 1']['statScaling']['melee']=5.4   # author: 108 dmg; our 120 had no source
d['Moro Raptor Gen 1'].update(attackTypes=['Bite','Roar','Pounce','Claw Swipe','Bite and Rip'],
 specialAbilities=['Switches between two and four legs','Defense stance on two legs (takes less damage, but cannot move or attack)','Echolocation on four legs (finds and weakens enemies)','Thermal vision on four legs','Double bite damage when standing still','Heals while resting'],
 tamingNotes="It fakes being asleep. If an eye opens, it smirks or its tail lifts, back away fast or it stuns you and wakes up. Keep other creatures away from it too. "+LAB,tamingType='Knockout, or made in the lab')
for n in('Moro Rex Gen 1','Moro Raptor Gen 1','Moro Rex Gen 2','Moro Raptor Gen 2'):
    d[n].pop('saddleUnknown',None)   # the author's full engram list has no Moro saddle
for n in('Minotaurus','Cyclops'):
    i=n+' Saddle'; d[n].pop('saddleUnknown',None); d[n].update(saddle={'items':[i],'levels':{i:None},'level':None},saddleType=i,saddleLevel=None)
for n in('Moro Rex Gen 1','Moro Raptor Gen 1','Moro Rex Gen 2','Moro Raptor Gen 2','Minotaurus','Cyclops'):
    d[n]['audit']['modDocs']={'checkedAt':T,'source':'MoroNada Drive docs' if 'Moro' in n else 'Nekatus code sheet + mod 1122696 page'}
json.dump(d,open(R+'data/species.json','w'),indent=1,ensure_ascii=False)
