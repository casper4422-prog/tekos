# Facts from the mod authors' own posts, read 2026-12-23 in Casper's Discord: Nekatus Mod Development #patchnotes (Aug 9 - Dec 22 2026) and MoroNada Studios. Runs AFTER mod_docs_2026_12_23.py.
import json
R='/home/claude/tekos/'; d=json.load(open(R+'data/species.json')); T='2026-12-23'
def add(n,*x,drop=()):
    v=[i for i in d[n]['variantNotes'] if not any(k in i for k in drop)]; d[n]['variantNotes']=v+[i for i in x if i not in v]; src(n,'Nekatus #patchnotes')
def src(n,s): d[n]['audit']['discord']={'checkedAt':T,'source':s}
z=d['S-Zuffin']['variantNotes']; z[0]='Once tamed: 10% less damage, 10% faster, 10% more health'; add('S-Zuffin','Blue shield instead of yellow')   # the only one with damage and health swapped
for n in('S-Umbra','S-Lumina'): add(n,"Can't be crossbred with normal ones")
for n in('S-Khoron','S-Qilin','S-Zuffin','S-Xeranox','S-Umbra','S-Lumina'): d[n]['tamingNotes']='Tamed the same way as the normal one.'; src(n,'Nekatus #patchnotes')
add('S-Mammoth',"Its platform saddle can't be used in PvP",drop=('Its body gives',))   # corpse bonus cut by ~90% on 2026-09-07
add('S-Titanoscorpius','Its saddles drop from wild S-Titanoscorpius, not supply drops')
if 'Dragontopia' not in d['S-Titanoscorpius']['spawnMaps']: d['S-Titanoscorpius']['spawnMaps'].append('Dragontopia')
for n in('S-Fire Wyvern','S-Ice Wyvern','S-Lightning Wyvern','S-Poison Wyvern'): add(n,'Has a passenger seat')
for n in('S-Shinehorn','S-Hesperornis'): add(n,'You can turn its taming help on while it sits on your shoulder')
r=d['Moro Rex Gen 2']; r['attackTypes']=['Foot Stomp']; r['specialAbilities']=['Camouflage','Fear and courage effects (only while ridden or wild)','Can make nearby Gen 2 Rexes lie down or stand up','Fits through gaps an Allosaurus can','Can breed with Gen 1']; src('Moro Rex Gen 2','MoroNada posts')
d['Moro Raptor Gen 2']['specialAbilities']=['Can change color']; src('Moro Raptor Gen 2','MoroNada posts')
print('titano weight',d['S-Titanoscorpius']['baseStats']['weight'],'giga stam',d['S-Giganotosaurus']['baseStats']['stamina'],{n:d[n]['breeding'] and d[n]['breeding'].get('method') for n in('S-Titanoscorpius',)})
json.dump(d,open(R+'data/species.json','w'),indent=1,ensure_ascii=False)
