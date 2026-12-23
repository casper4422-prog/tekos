# Habitat from the game's spawn tables (wiki Data:Spawn Map, copies in .claude/audit/spawns) + drag weight from the wiki's game data. Runs AFTER casper_ok_2026_12_23.py.
#   python3 -I scripts/audit/habitat_drag_2026_12_23.py <repo> [--dry]
import json,re,glob,collections,sys
R=sys.argv[1].rstrip('/')+'/'; DRY='--dry' in sys.argv
d=json.load(open(R+'data/species.json')); src=open(R+'scripts/audit/maps.py').read(); ns={}
exec('import re\n'+src[src.index('MAP='):src.index('where=')],ns); key,A=ns['key'],ns['ALIAS']; K={key(k):k for k in d}
# zone name -> habitat; first match wins; None = a zone made for one creature, says nothing about the place
Z=[('DT_RG_(High|Trench)','Snow'),('DT_EL_(High|Trench)','Elemental Sanctum'),('CaveWater|WaterCave|Cave_?Water|UnderwaterCave|OceanCave|WaterOasisCave|DeepWaterOasisCave|IceCaveWater|CaveIceWater|DarkWater_Mosa_Caves','Underwater caves'),
('IceCave|Arctic_Cave|SnowCave','Ice caves'),('CaveTek','Tek caves'),('SwampCave','Swamp caves'),('CaveLava|VolcanoCave|Volcano_Cave','Lava caves'),
('BioCaveWater|TwitchBioWater|TwitchFertileWater|ElementWater','Aberration waters'),('BioLum|BioCave|TwitchBio','Bioluminescent zone'),('TwitchFertile|FertileCave|Aberration','Fertile Chamber'),('Element(Cave|al)|DrakeTrench','Element zones'),
('WyvernTrench','Wyvern trenches'),('Lunar_CaveWater','Lunar caves'),('Lunar_Cave','Lunar caves'),('Lunar','Lunar biome'),
('Cave|CanyonCave|RuinsCave|UnderwaterGround|Dungeon|_Castle','Caves'),
('DarkWater|DeepWater|OceanUnderworld|CustomAnglerSpawner','Deep ocean'),('SwampWater|Bog_Water|Water_Swamp|BloodWater','Swamp waters'),('Ocean|Rag_Shark_Fish','Ocean'),
('InlandWater|RedwoodWater|Lake|River|ParkWater|CenterWater|ShallowWater|Water_|_Water|GenericWater|WaterSpawn|~Water$|DucksSalmon|Hotsprings_Water|SE_~Water|JustFish|Shallow|WaterDinoSpawn','Rivers and lakes'),
('Beach|Coast|Atoll|MonkeyIsland','Beaches'),('Redwood','Redwoods'),('Swamp|Bog','Swamps'),
('Snow|Tundra|Arctic|IceDesert|Glacier','Snow'),('Volcano|Lava|VO_','Volcanic areas'),
('Badlands|Canyons|Dunes|GreenDesert|Desert|Oasis|EZMode|Savana','Desert'),
('City|Park2','City ruins'),('Wasteland','Wasteland'),('Mountain|Highland_Mountain','Mountains'),
('Jungle|Rag_Temple','Jungle'),('Trench','Trenches'),('Forest','Forests'),
('Grassland|MonsterIsland|Scotland|ChalkHills|Plains|Center|Valley|Caldera|Hotsprings','Grasslands')]
SOLO=re.compile(r'(Oasisaur|Beavers|DarkPegasus|ThylaHunting|RhynioDrone|WorldBoss|ShipFleets|ClayDragons)',re.I)
def biome(n):
    if SOLO.search(n): return None
    for p,b in Z:
        if re.search(p,n): return b
def leaf(o,p=1.0):   # creature name -> chance inside this zone
    out=collections.Counter()
    es=o.get('e') or []; tot=sum(float(e.get('c') or 0) for e in es) or 1
    for e in es:
        seen=set()
        for s in (e.get('s') or [e]):
            st=[s]
            while st:
                q=st.pop()
                if isinstance(q.get('s'),list) and q['s']: st+=q['s']
                elif q.get('n') and q['n'] not in seen: seen.add(q['n']); out[q['n']]+=float(e.get('c') or 0)/tot
    return out
S=collections.defaultdict(lambda:collections.defaultdict(float)); unm=set(); allz=collections.defaultdict(set); nok=collections.Counter(); direct=set()
boxes=lambda c:[b for q in (c.get('s') or []) for b in (q.get('l') or []) if len(b)==4]
def inside(bx,zones):   # share of a private zone that lies in each habitat, by map coordinates
    out=collections.Counter()
    for x1,y1,x2,y2 in bx:
        ar=max((x2-x1)*(y2-y1),1e-6); hit=collections.Counter()
        for b,zs in zones.items():
            o=max((max(0,min(x2,X2)-max(x1,X1))*max(0,min(y2,Y2)-max(y1,Y1))/ar for X1,Y1,X2,Y2 in zs),default=0)
            if o>.3: hit[b]=o
        t=sum(hit.values())
        for b,o in hit.items(): out[b]+=o/t/len(bx)
    return out
for f in sorted(glob.glob(R+'.claude/audit/spawns/*.json')):
    m=f.split('/')[-1][:-5]; best={}; zones=collections.defaultdict(list); private=[]
    for c in json.load(open(f)):
        L=leaf(c); b=biome(c['n'])
        own=len(L)<=2 and not (b and re.search('Water|Ocean|Cave|Lake|^DT_|^Gen1_|^AB_|Ext_|Lava|Snow|Tundra|Trench',c['n']))
        if own: b=None
        if b: zones[b]+=boxes(c)
        for n,p in L.items():
            k=key(re.sub(r'\s*\(.*?\)','',n)); k=A.get(k,k)
            if k not in K: nok[n]+=1; continue
            allz[K[k]].add(m+': '+c['n'])
            if b: direct.add(K[k]); best[(K[k],b)]=max(best.get((K[k],b),0),p)
            elif own: private.append((K[k],boxes(c)))
            elif len(L)>2: unm.add(c['n'])
    land={b:z for b,z in zones.items() if not re.search('cave|Cave|Chamber|zone',b)}
    for k,bx in private:
        if k in direct and k not in('Megalania','Megaraptor'): continue   # its shared zones already say where it lives
        wet=d[k].get('movement')=='water'
        for b,o in inside(bx,{b:z for b,z in land.items() if (b in('Ocean','Deep ocean','Rivers and lakes','Swamp waters'))==wet}).items():
            if o>=.15: S[k][b]+=.15*min(1,o*2)
    for (k,b),p in best.items(): S[k][b]+=min(p,.10)+.05
def top(s,n=4):
    if len(s)>1: s={b:v for b,v in s.items() if b!='Tek caves'}
    r=sorted(s.items(),key=lambda x:-x[1]); return [b for b,v in r[:n] if v>=r[0][1]*.3]
HAB={k:top(v) for k,v in S.items()}
if __name__=='__main__' and DRY:
    print('PRIVATE ONLY'); [print('  ',k,d[k]['obtain'],HAB[k],{b:round(v,2) for b,v in S[k].items()},'| old:',d[k]['habitat']) for k in HAB if k not in direct]
    print('ALL DIRECT'); [print('  ',k,HAB[k]) for k in sorted(direct) if d[k]['obtain']!='hidden']
    print('unmapped zones',sorted(unm)); print('names not matched',dict(nok)); vis=[k for k,v in d.items() if v['obtain']!='hidden']
    for k in ['Giant Bee','Rhyniognatha','Titanosaur','Quetzal','Pelagornis','Unicorn','Megalania','Deinonychus','Griffin','Vitryon','Khoron','Umbra','Lumina','Qilin','Nanuqo','Pyraxus','Silvanor','Gargantar','Xeranox','Burrowbuck','Dreadmare','Lightning Wyvern','Ice Wyvern','Castoroides','Concavenator','Phoenix','Oasisaur','Ovis','Boaratos','Enigmasaur','Cerberax','Rex','Ankylosaurus','Araneo','Anglerfish','Argentavis','Dodo','Khoron','Mosasaurus','Rock Drake','Gacha','Kaprosuchus','Direwolf','Thylacoleo','Giganotosaurus','Alpha T-Rex','Corrupted Rex','Mantis','Otter','Wyvern','Fire Wyvern','Ossidon','Kairuku','Bulbdog','Magmasaur','Allosaurus','Trilobite']: print(k,HAB.get(k),{b:round(v,2) for b,v in S.get(k,{}).items()})
    no=[k for k in vis if k not in HAB and not k.startswith('S-') and d[k]['obtain']!='wild']; print(len(no)); [print(k,'|',d[k]['obtain'],'|',d[k].get('habitat'),'|',sorted(allz.get(k,[]))[:5]) for k in no]

# Set by hand where the tables can't tell (own source each)
HAND={
 'Giant Bee':('Redwoods, Cliffs','wiki dossier: nests in redwoods and on cliffs'),'Thylacoleo':('Redwoods, Desert, Mountains','wiki behavior + spawn tables'),
 'Quetzal':('In the air, all over the map','wiki'),'Tek Quetzal':('In the air, all over the map','same as the normal one'),'Pelagornis':('Ocean, Beaches','wiki'),
 'Giganotosaurus':('Mountains, Snow, Forests','map coordinates of its spawn zone'),'Tek Giganotosaurus':('Mountains, Snow, Forests','same zones as the normal one'),
 'Carcharodontosaurus':('Mountains, Snow, Forests','wiki: shares the Giganotosaurus spawns'),
 'Phoenix':('Desert, only during heat waves','wiki'),'Fire Wyvern':('Wyvern trenches','spawn zone name'),'Lightning Wyvern':('Wyvern trenches','spawn zone name'),'Alpha Fire Wyvern':('Wyvern trenches','spawn zone name'),
 'Poison Wyvern':('Wyvern trenches, Swamps','spawn zone names (Ragnarok swamp)'),'Concavenator':('Desert','Scorched Earth, Extinction and Ragnarok desert zones'),'Oasisaur':('Desert, Forests','Scorched Earth zone + map coordinates'),
 'Rock Drake':('Element zones','AB_RockDrake zone + wiki'),'Astral Rock Drake':('Astraeos','spawn table'),'Basilisk':('Element zones, Volcanic areas, Swamps','AB_Basilisks zone + spawn tables'),'Alpha Basilisk':('Element zones, Volcanic areas, Swamps','same zones as the normal one'),
 'Surface Reaper King':('Surface of Aberration, Lunar biome','wiki + spawn tables'),'Alpha Surface Reaper King':('Surface of Aberration','wiki'),'Reaper Queen':('Element zones','wiki: only in the Element Region'),'Nameless':('Bioluminescent zone, Element zones','wiki'),
 'Reaper':('Not found in the wild (born from a Reaper Queen)','Casper 2026-12-22'),'Mek':('Crafted, not found in the wild','wiki'),'Scrap Golem':('Mission reward, not found in the wild','patch notes v59.4'),
 'Malwyn':('Not found in the wild (evolves from a Veilwyn)','wiki'),'Gigadesmodus':('Red Palace, in the Red-Handed mission','wiki'),'Gloon':('Aberrant Spread (Lost Colony)','Zombie_Generic zone'),
 'Dreadnoughtus':('Wasteland','spawn zone on Extinction'),'Dreadmare':('Different on every map','own spawn zone on 6 maps'),'Enigmasaur':('Different on every map','own spawn zone on 8 maps'),'Cerberax':('Different on every map','own spawn zone on 9 maps'),'Burrowbuck':('Different on every map','own spawn zone on 9 maps'),'Parrot':('Different on every map','DLC creature'),
 'Palaeoctopus':('Ocean, Swamp waters','wiki + spawn tables'),'Alpha Palaeoctopus':('Ocean, Swamp waters','same as the normal one'),'Grand Tortugar':('Ocean (Astraeos)','spawn table'),'Boaratos':('Therokis (Astraeos)','wiki'),'Astral Boaratos':('Therokis (Astraeos)','wiki'),
 'Iceworm Male':('Snow','Ragnarok and Valguero ice zones'),'Cave Minotaur':('Caves, guarding the Artifact of the Hunter (Astraeos)','wiki'),
 'Megachelon':('Ocean','wiki'),'Astrodelphis':('Space','wiki'),'Maewing':('Eden Zone, near water','wiki'),'Noglin':("Rockwell's Garden (Genesis 2)",'wiki'),'Shadowmane':("Rockwell's Garden (Genesis 2)",'wiki'),
 'Dinopithecus':('Redwoods, Jungle','wiki'),'Sinomacrops':('Jungle','wiki'),'Amargasaurus':('Lost Island','wiki maps'),'Andrewsarchus':('Fjordur','wiki maps'),'Fjordhawk':('Fjordur','wiki maps'),'Tropeognathus':('Crystal Isles, Fjordur','wiki maps'),'Crystal Wyvern':('Crystal Isles, Lost Island, Fjordur','wiki maps'),
 'Moro Rex Gen 1':('Anywhere, on every map','mod page'),'Moro Raptor Gen 1':('Anywhere, on every map','mod page'),'Minotaurus':('Grasslands','mod page'),'Seahorse':('Ocean','mod page'),'Cyclops':('Mountains, Snow, Forests','mod page: uses the Giganotosaurus spawns'),
 'Megalania':('Caves, Mountains, City ruins','wiki + spawn tables'),'Castoroides':('Rivers and lakes, Forests, Snow','wiki + Genesis lake zone + map coordinates'),'Unicorn':('Grasslands','wiki: runs with Equus'),
 'S-Titanoscorpius':('Mountains','mod page'),'S-Megalodon':('Ocean','mod page'),
}
REG={'Khoron':'Elemental Sanctum','Xeranox':'Elemental Sanctum','Vitryon':'Stormspire Crags','Nanuqo':'Scarlet Frostlands','Pyraxus':'Ashbloom Peaks','Silvanor':'Elder Tree Wilds','Qilin':'Canopy forest, Elemental Sanctum','Umbra':'Dragontopia','Lumina':'Dragontopia','Gargantar':'Dragontopia'}
for n,r in REG.items():
    r=r if 'Dragontopia' in r else r+' (Dragontopia)'
    for q in(n,'Alpha '+n):
        if q in d: HAND[q]=(r,'Dragontopia spawn table + taming guides')
BASE={'S-Ankylo':'Ankylosaurus','S-Queen Bee':'Giant Bee','S-Therizinosaurus':'Therizinosaur'}
OWN={'S-Fenrir':'Snow','S-Maewing':'Jungle','S-Andrewsarchus':'Grasslands','S-Ceratosaurus':'Grasslands'}   # mod page: extra zones of its own
KEEP=re.compile(r'^(Lightning |Revenant |Enraged )')
def norm(n): return re.sub('[^a-z0-9]','',n.lower())
def habitat(n):
    if n in HAND: return HAND[n]
    if n.startswith('S-'):
        b=BASE.get(n,n[2:]); h=habitat(b) if b in d else None
        if n in OWN: h=(', '.join(dict.fromkeys(([] if b in('Fenrir','Maewing','Andrewsarchus') else h[0].split(', ') if h else [])+[OWN[n]])),'mod page')
        return h and (h[0],'follows the normal one: '+h[1])
    if n in HAB and not KEEP.match(n): return (', '.join(HAB[n]),'game spawn tables')
    return None
G=json.load(open(R+'.claude/audit/dragweight-wiki-gamedata.json')); DA={'angler':'Anglerfish','araneomorphus':'Araneo','parasaurolophus':'Parasaur','woollymammoth':'Mammoth','woollyrhinoceros':'Woolly Rhino','megapiranha':'Piranha','glowbug':'Light Bug','moedermasteroftheocean':'Moeder','alphamosasaurus':'Alpha Mosasaur','skeletalquetzalcoatlus':'Skeletal Quetzal','enragedtriceratops':'Enraged Corrupted Triceratops'}
G={key(DA[k]) if k in DA else A.get(key(k),key(k)):float(v) for k,v in G.items() if float(v)!=35}   # 35 = the engine's default, i.e. not really set
P=json.load(open(R+'.claude/audit/dragweight-wiki-pages.json')); P={k:v for k,v in P.items() if v[0]!=35}; BIGGER={'S-Dire Bear','S-Direwolf','S-Ossidon','S-Araneo','S-Gargantar','S-Titanoscorpius','S-Mammoth'}
def drag(n):
    if n in P and norm(P[n][1])==norm(n): return P[n][0],'wiki page'
    if key(n) in G: return G[key(n)],'wiki game data'
    if n in P and not re.match(r'(Alpha|S-|Skeletal|Astral|Lost|Revenant|Lightning|Enraged)',n) and not n.endswith('Ghost'): return P[n][0],'wiki page: '+P[n][1]
    for pre in('S-','Aberrant ','Tek ','X-','R-','Astral ','Corrupted ','Lost ','Revenant ','Lightning '):
        b=BASE.get(n,n[len(pre):])
        if n.startswith(pre) and n not in BIGGER and b in d:
            x=drag(b)
            if x: return x[0],'same as the normal one'
    return None
if not DRY:
    ch=0
    for n,v in d.items():
        h=habitat(n)
        if h:
            if h[0]!=v.get('habitat'): ch+=1
            v['habitat']=h[0]; v.setdefault('audit',{})['habitat']={'checkedAt':'2026-12-23','source':h[1]}
        w=drag(n); v['dragWeight']=(int(w[0]) if w and w[0]==int(w[0]) else w and w[0]) or None
        if not w: (v.get('audit') or {}).pop('dragWeight',None)
        if w: v.setdefault('audit',{})['dragWeight']={'checkedAt':'2026-12-23','source':w[1]}
    json.dump(d,open(R+'data/species.json','w'),indent=1,ensure_ascii=False)
    vis=[k for k in d if d[k]['obtain']!='hidden']; print('habitats changed',ch,'| drag weight known',sum(bool(d[k]['dragWeight']) for k in vis),'of',len(vis))
    print('OWNABLE, NO DRAG',[k for k in vis if d[k]['obtain']!='wild' and not d[k]['dragWeight']])
    print('OLD TEXT KEPT, OWNABLE',[(k,d[k]['habitat']) for k in vis if d[k]['obtain']!='wild' and not habitat(k)])
    print([(k,d[k]['habitat'],d[k]['dragWeight']) for k in ['Rex','S-Rex','S-Ceratosaurus','S-Fenrir','S-Fire Wyvern','Karkinos','Castoroides','Unicorn','Alpha T-Rex','Crystal Wyvern Blood','Therizinosaur','Titanosaur','Wyvern','Snow Owl','Quetzal','Khoron','Megalania','Argentavis'] if k in d])
