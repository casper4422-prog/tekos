# Casper's answers to find-out-later.md, 2026-12-23. Runs AFTER s_dino_sheet_2026_12_23.py.
import json,re
R='/home/claude/tekos/'; d=json.load(open(R+'data/species.json')); T='2026-12-23'
def mark(n,f): d[n].setdefault('audit',{}).setdefault('casper',{'checkedAt':T,'fields':[]}); d[n]['audit']['casper']['fields']=sorted(set(d[n]['audit']['casper']['fields'])|{f})
def saddle(n,levels,**kw):
    f=next(iter(levels)); d[n].update(saddle={'items':list(levels),'levels':levels,'level':levels[f],**kw},saddleType=f,saddleLevel=levels[f],rideable=True); mark(n,'saddle')
d['X-Concavenator'].update(obtain='tame',obtainNote='Casper: tamable, confirmed 2026-12-23'); mark('X-Concavenator','tameable')
for n,e in d.items():
    if (n=='Thrall' or n.startswith('Thrall ')) and e['obtain']=='other':
        e['tamingType']='Earned from outpost and stronghold missions and vaults, not tamed'; e['tamingNotes']='Earned from outpost and stronghold missions and vaults, up to level 350, with room to gain more levels.'; mark(n,'taming')
d['Carcharodontosaurus']['tamingType']=d['S-Carcharodontosaurus']['tamingType']
for n in('Carcharodontosaurus','Veilwyn'): mark(n,'tamingMethod')
g=d['Gigadesmodus']['saddle']; g['tekgram']=True; mark('Gigadesmodus','saddle')
saddle('Drathorak',{'Drathorak Platform Saddle':97}); saddle('S-Fenrir',{'S-Fenrir Saddle':70})
saddle('Desmodus',{'Desmodus Saddle':74}); d['Desmodus']['audit'].pop('casper')   # was listed twice, once with an underscore
# "use their vanilla counterparts for now"; the S- saddle stays mentioned in S- Extras
for n,(i,l) in {'S-Maewing':('Maewing Saddle',19),'S-Mammoth':('Mammoth Saddle',31),'S-Deinonychus':('Deinonychus Saddle',32),'S-Andrewsarchus':('Andrewsarchus Saddle',74),'S-Desmodus':('Desmodus Saddle',74)}.items():
    assert d[n[2:]]['saddle']['level']==l,n; saddle(n,{i:l})
    d[n]['variantNotes']=[x.replace('Has its own saddle','The mod also has its own saddle for it') for x in d[n]['variantNotes']]
d['S-Reaper']['tamingType']='An S-Reaper Queen impregnates you, and you give birth to an S-Reaper King.'
d['S-Reaper']['tamingNotes']=d['S-Reaper']['tamingType']
d['S-Reaper Queen'].update(tamingNotes='She can impregnate a survivor, who then gives birth to an S-Reaper King.',specialRequirements='Cannot be tamed.')
for n in('S-Reaper','S-Reaper Queen'): mark(n,'taming')
for n,m in {'Moro Rex Gen 2':108,'S-Queen Bee':d['Giant Bee']['baseStats']['melee']}.items():
    d[n]['baseStats']['melee']=m; mark(n,'melee')
    if isinstance(d[n].get('statScaling'),dict): d[n]['statScaling']['melee']=round(m*.05,4)
for n in('Giant Bee','S-Queen Bee','Titanoboa','Aberrant Titanoboa','Onyc'): d[n]['rideable']=False; mark(n,'rideable')
for n in('Minotaurus','Cyclops'): d[n]['rideable']=True; mark(n,'rideable')
d['R-Reaper King']['rideable']=True   # like the normal Reaper King: no saddle
for n in('Minotaurus','Cyclops','Moro Rex Gen 2','Moro Raptor Gen 2'): d[n]['saddleUnknown']=True
for n in('Alpha Ice Wyvern','Alpha Lightning Wyvern','Alpha Poison Wyvern'): d[n]['spawnZones']=["In Dragontopia's game files, but not on its spawn map"]
d['Compy'].update(rideable=False,shoulderPet=True); mark('Compy','rideable')
if 'Shoulder Pet' not in (d['Compy'].get('specialAbilities') or []): d['Compy']['specialAbilities']=[*(d['Compy'].get('specialAbilities') or []),'Shoulder Pet']
for n in('Moro Rex Gen 1','Moro Raptor Gen 1'): d[n].update(rideable=True,saddleUnknown=True); mark(n,'rideable')
json.dump(d,open(R+'data/species.json','w'),indent=1,ensure_ascii=False)
p=R+'.claude/plans/find-out-later.md'; s=open(p).read()
a=s.index('## Check in-game'); b=s.index('# Creatures you can own')
s=s[:a]+'''## Check in-game

1. **Alpha Ice, Lightning and Poison Wyverns**: they are in Dragontopia's files but not on its spawn map. Does anything in game bring them out?
2. Saddle levels nobody has published: S-Direwolf, S-Griffin, S-Titanoscorpius.
3. **Minotaurus**, **Cyclops** and both **Moro Gen 2s**: do they need a saddle?
4. **Compy** and both **Moro Gen 1s**: can you ride them?

'''+s[b:]
def rep(x,y):
    global s; assert x in s,x; s=s.replace(x,y,1)
rep('## Only base melee missing (5)','## Only base melee missing (3)'); rep('- S-Magmasaur (his page only says it is higher), S-Queen Bee, S-Titanoscorpius, Moro Rex Gen 2, Moro Raptor Gen 2','- S-Magmasaur (more than 120), S-Titanoscorpius (more than 62), Moro Raptor Gen 2')
rep('## Can you ride it, and what saddle (11)','## Can you ride it, and what saddle (7)'); rep('- Compy, Giant Bee, Titanoboa, Onyc, Aberrant Titanoboa, Moro Rex Gen 1, Moro Raptor Gen 1, Minotaurus, Cyclops, S-Queen Bee, R-Reaper King','- Compy, Moro Rex Gen 1, Moro Raptor Gen 1, Minotaurus, Cyclops, Moro Rex Gen 2, Moro Raptor Gen 2')
open(p,'w').write(s)
m=R+'.claude/plans/missing-creatures.md'; t=open(m).read(); t=t.replace('Unsure: Aberrant Deinosuchus, Scorched Acrocanthosaurus (April 2026).','Aberrant Deinosuchus and Scorched Acrocanthosaurus are from other mods (Casper 2026-12-23): not added.'); open(m,'w').write(t)
