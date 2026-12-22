import json,re,collections
data=json.load(open('/home/claude/tekos/data/species.json'))
sp=json.load(open('/tmp/ref/spawns/data.json'))
MAP={'Aberration':'Aberration','Astraeos':'Astraeos','Crystal Isles':'Crystal Isles','Dragontopia':'Dragontopia','Extinction':'Extinction',
 'Fjordur':'Fjordur','Fjordur (Asgard)':'Fjordur','Fjordur (Jotunheim)':'Fjordur','Fjordur (Vanaheim)':'Fjordur','Genesis: Part 1':'Genesis Part 1',
 'Genesis: Part 1 Ocean':'Genesis Part 1','Genesis: Part 2':'Genesis Part 2','Lost Colony':'Lost Colony','Lost Island':'Lost Island',
 'Ragnarok':'Ragnarok','Scorched Earth':'Scorched Earth','The Center':'The Center','The Island':'The Island','Valguero':'Valguero'}
def key(s): return re.sub(r'[^a-z0-9]','',s.lower())
ALIAS={'corruptedspino':'corruptedspinosaurus','revenantspino':'revenantspinosaurus','spinoghost':'spinosaurusghost','lostspino':'lostspinosaurus','firelion':'pyromane','cerato':'ceratosaurus','pulmonoscorpiusqueen':'pulmonoscorpiusmonarch','astralpulmonoscorpiusqueen':'astralpulmonoscorpiusmonarch','stag':'megaloceros','sarco':'sarcosuchus','spino':'spinosaurus','pachy':'pachycephalosaurus','aberrantsarco':'aberrantsarcosuchus','aberrantspino':'aberrantspinosaurus',
 'xspino':'xspinosaurus','trex':'rex','alpharex':'alphatrex','paracer':'paraceratherium','quetzalcoatlus':'quetzal','procoptodon':'procoptodon',
 'bronto':'brontosaurus','stego':'stegosaurus','trike':'triceratops','anky':'ankylosaurus','theriz':'therizinosaur','therizino':'therizinosaur',
 'therizinosaurus':'therizinosaur','compsognathus':'compy','dimetrodon':'dimetrodon','dilo':'dilophosaur','raptor':'raptor','titanomyrmadrone':'titanomyrma','titanomyrmasoldier':'titanomyrma',
 'oiljugbug':'jugbug','waterjugbug':'jugbug','summerdrakeling':'drakeling','tropicalcrystalwyvern':'crystalwyverntropical',
 'bloodcrystalwyvern':'crystalwyvernblood','embercrystalwyvern':'crystalwyvernember','astraltrex':'astralrex','iceelemental':'icegolem','chalkelemental':'chalkgolem',
 'astralmosasaur':'astralmosasaurus','lightningspino':'lightningspinosaurus','giantqueenbee':'giantbee'}
where=collections.defaultdict(set); unmatched=collections.Counter()
keys={key(n):n for n in data}
def walk(o,m):
    if isinstance(o,dict):
        if 'n' in o and 'c' in o and isinstance(o['n'],str) and not o.get('s'):
            k=key(re.sub(r'\s*\(.*?\)','',o['n'])); k=ALIAS.get(k,k)
            if k in keys: where[keys[k]].add(m)
            elif o['n']: unmatched[o['n']]+=1
        for v in o.values(): walk(v,m)
    elif isinstance(o,list):
        for v in o: walk(v,m)
for t,v in sp.items():
    m=MAP[re.sub(r'/ASA$','',t.split('Spawn Map/')[1])]
    walk(json.loads(v['text']),m)
json.dump({k:sorted(v) for k,v in where.items()},open('/tmp/ref/spawns/where.json','w'),indent=0)
print('creatures with spawn data:',len(where),'of',len(data))
print('unmatched spawn names (top):',unmatched.most_common(45))
for n in ['Argentavis','Rex','Gargantar','Achatina','Wyvern' if 'Wyvern' in data else 'Fire Wyvern','Tek Rex','S-Rex','Drakeling']:
    print(n,'| new:',sorted(where.get(n,[])),'| old:',data[n].get('spawnMaps'))

# apply: replace spawnMaps wherever the spawn data has the creature; creatures with no spawn entry keep their old list (unverified)
applied=0
for n,e in data.items():
    if n in where:
        new=sorted(where[n])
        if e.get('spawnMaps')!=new: applied+=1
        e['spawnMaps']=new; e.setdefault('audit',{})['maps']={'checkedAt':'2026-12-22','source':'wiki Data:Spawn Map (game spawn tables, ASA where available)'}
    else:
        e.setdefault('audit',{})['maps']={'checkedAt':'2026-12-22','source':None}
json.dump(data,open('/home/claude/tekos/data/species.json','w'),indent=1,ensure_ascii=False)
print('spawnMaps replaced on',applied,'creatures; no spawn entry (kept as-is):',sum(1 for n in data if n not in where))
print('no-spawn sample:',[n for n in data if n not in where and data[n].get('obtain')!='wild'][:40])
