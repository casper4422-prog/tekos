# Casper's rulings, part A: clean up existing entries + maps. Reads /tmp/maps/*.json written by map_check.py. One-off (kept as a record).
import json,glob
D='data/species.json'; d=json.load(open(D)); T='2026-12-22'
R='.claude/audit/removed-species.json'; rem=json.load(open(R)); log=[]
AQ=['Mantis Shrimp','Monodon','Qarmoutus','Tiktaalik','Takifugu','Pygocentrus']           # Aquatica = old game only, never include
for k in AQ: rem[k]=d.pop(k)
for k in 'Allosaurus Archaeopteryx Argentavis Basilosaurus Daeodon Dilophosaur Gallimimus Kaprosuchus Megalodon Megatherium Mesopithecus Microraptor Pachyrhinosaurus Pelagornis Phiomia Plesiosaur Pteranodon Troodon Yutyrannus'.split()+['Woolly Rhino']:
    e=d['Aberrant '+k]; e['obtain']='hidden'; e['tameable']=None; e['obtainNote']='HIDDEN (Casper): no source has this Aberrant in ASA yet; switch on when a map adds it'
for t in ('Fire','Lightning','Poison'):
    e=d[f'Zombie {t} Wyvern']
    e.update(obtain='other',tameable=True,obtainNote='wiki: claimable after defeating the Dodo Wyvern; Casper owns them',tamingMethod='Special',
      tamingType='Claimed after defeating the Dodo Wyvern (Fear Evolved)',specialRequirements='Cannot be bred.',primaryRole='Event wyvern mount',
      dossierText=f'An undead {t} Wyvern raised by the Dodo Wyvern during Fear Evolved. Beat the Dodo Wyvern and you can claim one of its Zombie Wyverns for yourself. It cannot be bred.')
    e['breeding'].update(method=None,maturationSeconds=None,matingCooldownMin=None,matingCooldownMax=None)
    e['uniqueMechanics']=['Claimed after the Dodo Wyvern fight','Cannot be bred']
out={}
for k,e in d.items():      # keep the order, rename the two Moros to Gen 1
    if k in ('Moro Rex','Moro Raptor'): k+=' Gen 1'; e['name']=k
    out[k]=e
d=out
e=d['S-Pyromane']; e.update(tamingMethod='Passive',tamingType='Same as the normal Pyromane',obtainNote='Fantastic Tames mod page: tamed like the vanilla one')
e=d['S-Dreadmare']; e.update(tamingMethod='Knockout',tamingType='Knockout, with its own custom kibble (unlocked at level 30)')
ORDER=['The Island','Scorched Earth','The Center','Aberration','Extinction','Ragnarok','Valguero','Lost Colony','Genesis Part 1','Astraeos','Dragontopia']
MODS=lambda k:k.startswith('S-') or k in('Minotaurus','Seahorse','Cyclops')
KEEP={('S-Unicorn','The Center'),('S-Griffin','The Center'),('S-Ossidon','The Center'),('S-Reaper','Aberration')}
new=[]
for f in glob.glob('/tmp/maps/*.json'):
    m=json.load(open(f)); mp=m['map']
    want=set(m['have'])|{x+' Gen 1' if x.startswith('Moro ') else x for x in m['mod']}
    for k in want:
        if k not in d: new.append((k,mp)); continue
        L=d[k].setdefault('spawnMaps',[]) or []
        if mp not in L: d[k]['spawnMaps']=L+[mp]; log.append(('+',k,mp))
    for k in d:
        if MODS(k) and k not in want and mp in (d[k].get('spawnMaps') or []) and (k,mp) not in KEEP:
            d[k]['spawnMaps'].remove(mp); log.append(('-',k,mp))
for mp in ('The Island','The Center'):
    if mp not in d['Broodmother Lysrix']['spawnMaps']: d['Broodmother Lysrix']['spawnMaps'].append(mp); log.append(('+','Broodmother Lysrix',mp))
d['Iceworm Queen']['spawnMaps']=['Ragnarok']; log.append(('-','Iceworm Queen','Scorched Earth'))
for k,e in d.items():
    if MODS(k) or k.startswith('Moro '): e.setdefault('audit',{})['maps']={'checkedAt':T,'source':'mod page spawn rules + wiki Data:Spawn Map of the normal version'}
json.dump(d,open(D,'w'),indent=1,ensure_ascii=False); json.dump(rem,open(R,'w'),indent=1,ensure_ascii=False)
print(len(d),'+',sum(1 for x in log if x[0]=='+'),'-',sum(1 for x in log if x[0]=='-')); print('removed:',[x[1:] for x in log if x[0]=='-']); print('base +:',[x[1:] for x in log if x[0]=='+' and not MODS(x[1])]); print('no entry yet:',sorted({k for k,_ in new}))
