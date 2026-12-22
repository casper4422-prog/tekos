# Writes .claude/plans/find-out-later.md from the unknowns list the fill script saves (/tmp/work/unk.json).
import json,re,collections
d=json.load(open('/tmp/work/unk.json')); u=d['unk']; db=json.load(open('/home/claude/tekos/data/species.json'))
def grp(l):
    G=collections.OrderedDict(); rest=[]
    for n in l:
        g=next((g for g,t in (('Corrupted',n.startswith(('Corrupted ','Enraged Corrupted '))),('Lightning',n.startswith('Lightning ') or n.startswith('Enraged Lightning')),('Astral',n.startswith('Astral ')),('Revenant',n.startswith('Revenant ')),('Lost',n.startswith('Lost ') and n not in('Lost King','Lost Queen')),('Ghost',n.endswith(' Ghost')),('Thrall types',n.startswith('Thrall ')),('Alphas',n.startswith('Alpha '))) if t),None)
        (G.setdefault(g,[]) if g else rest).append(re.sub(r'^(Enraged Corrupted|Enraged Lightning|Corrupted|Lightning|Astral|Revenant|Lost|Thrall|Alpha) (?=\w)',lambda m:'Enraged ' if m.group(1).startswith('Enraged') else '',n).replace(' Ghost','') if g else n)
    o=[]
    if rest: o.append('- '+', '.join(rest))
    for g,x in G.items():
        o.append(f'- **{g}** ({len(x)}): '+', '.join(x))
    return '\n'.join(o)
wild=lambda l:[n for n in l if db[n]['obtain']=='wild']; own=lambda l:[n for n in l if db[n]['obtain']!='wild']
out=['# Creature info to find out later','','Made 2026-12-22. Nothing here is guessed on the site: these fields are empty until someone finds the answer. Cross a creature off by telling Claude the answer and where it came from.','',
'## Check in-game','',
'1. Can **X-Concavenator** be tamed?','2. Which **Thrall types** can you own?','3. Do **Alpha Ice, Lightning and Poison Wyverns** spawn on Dragontopia?','4. Do **Aberrant Deinosuchus** and **Scorched Acrocanthosaurus** exist?','5. **Carcharodontosaurus** and **Veilwyn**: the game files say knockout, Dododex says passive. TekOS says passive for now.','6. Which Gigadesmodus and Drathorak saddles unlock at what level (no level published)?','','# Creatures you can own','']
for t,k in (('No stats at all','All stats'),('Only base melee missing','Base melee only'),('Abilities','Abilities'),('Can you ride it, and what saddle','Can it be ridden / what saddle'),('What can pick it up','What can carry it'),('Roles (combat, tank, transport...)','Roles'),('Taming food','Taming food'),('How it moves','How it moves'),('Not on Dododex, so no early / mid / endgame tag','Dododex categories (not on Dododex)')):
    l=own(u.get(k,[])); 
    if l: out+=[f'## {t} ({len(l)})','',grp(l),'']
out+=['# Wild and bosses','']
for t,k in (('No stats at all','All stats'),('Only base melee missing','Base melee only'),('Abilities','Abilities (Wild & Bosses)'),('How it moves','How it moves')):
    l=wild(u.get(k,[])); 
    if l: out+=[f'## {t} ({len(l)})','',grp(l),'']
out+=['# Assumed, worth a glance','','Aberrant, S-, X-, R-, Tek, Skeletal and Zombie versions, and the Crystal Wyvern types, use the normal creature\'s saddle, abilities, roles and carry info wherever they have no page of their own '+f'({len(d["like"])} creatures).','']
open('.claude/plans/find-out-later.md','w').write('\n'.join(out))
