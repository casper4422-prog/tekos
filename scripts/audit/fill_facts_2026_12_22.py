# Fills saddle levels, taming info, carry, abilities, movement + roles, and any newly sourced stats.
# Reads downloaded wiki/ASB/Dododex data as DATA only. Run: python3 -I <this file> [--write]
import json,re,sys,collections
W='--write' in sys.argv
R='/home/claude/tekos/'; T='/tmp/ref2/'
db=json.load(open(R+'data/species.json')); P=json.load(open(T+'pages.json')); I=json.load(open(T+'Info.json')); G=json.load(open(T+'Game.json'))
SP=json.load(open(T+'saddles.json')); B=json.load(open(T+'blocks.json'))
C=json.load(open(R+'.claude/audit/dododex-carry.json')); TG=json.load(open(R+'.claude/audit/dododex-tags.json'))['tags']
key=lambda s:re.sub('[^a-z0-9]','',s.lower())
def infobox(t):
    m=re.search(r'\{\{\s*Infobox creature',t,re.I)
    if not m: return {}
    i=m.end();d=1;st=i
    while i<len(t) and d:
        if t.startswith('{{',i): d+=1;i+=2
        elif t.startswith('}}',i): d-=1;i+=2
        else: i+=1
    b=re.sub(r'<!--.*?-->','',t[st:i-2],flags=re.S); parts=[];d=0;cur='';j=0
    while j<len(b):
        if b[j:j+2] in('{{','[['): d+=1;cur+=b[j:j+2];j+=2;continue
        if b[j:j+2] in('}}',']]'): d-=1;cur+=b[j:j+2];j+=2;continue
        if b[j]=='|' and d==0: parts.append(cur);cur='';j+=1;continue
        cur+=b[j];j+=1
    parts.append(cur)
    return {k.strip().lower():v.strip() for k,v in (p.split('=',1) for p in parts if '=' in p)}
def clean(v):
    v=re.sub(r'<!--.*?-->','',v or '',flags=re.S); v=re.sub(r'</?br\s*/?>.*$','',v,flags=re.S|re.I); v=re.sub(r'<[^>]+>','',v)
    v=re.sub(r'\[\[\s*(?:file|image):[^\]]*\]\]','',v,flags=re.I)
    v=re.sub(r'\{\{ItemLink\|([^|}]+)(?:\|[^}]*?text=([^|}]+))?[^}]*\}\}',lambda m:m.group(2) or m.group(1),v,flags=re.I)
    v=re.sub(r'\{\{[^{}]*\}\}','',v); v=re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]+)\]\]',r'\1',v); v=v.replace("'''",'').replace("''",'')
    return re.sub(r'\s+',' ',v).strip(' ,:*')
# ---- which normal creature is this a version of ----
PRE=['Enraged Corrupted ','Enraged Lightning ','Lightning Infused ','Aberrant ','Corrupted ','Skeletal ','Astral ','Lightning ','Revenant ','Lost ','Zombie ','Alpha ','Tek ','S-','X-','R-']
SAME={'Ankylo':'Ankylosaurus','Therizinosaurus':'Therizinosaur','Spino':'Spinosaurus','Lightning Triceratops':'Triceratops'}
NOT={'Tek Stryder','Lightning Wyvern','Lost King','Lost Queen','S-Queen Bee','S-Reaper Queen','S-Titanoscorpius','Zombie Fire Wyvern'}
def base(n):
    if n in ('Zombie Fire Wyvern','Zombie Lightning Wyvern','Zombie Poison Wyvern'): return n[7:]
    if n in NOT: return None
    if n in('Crystal Wyvern Ember','Crystal Wyvern Tropical','Crystal Wyvern Blood'): return 'Crystal Wyvern'
    if n.endswith(' Ghost'): return n[:-6] if n[:-6] in db else None
    for p in PRE:
        if n.startswith(p):
            b=n[len(p):]; b=SAME.get(b,b)
            if b=='Fenrir' or b in db: return b if b in db else None
    return None
GAMEPLAY=('Aberrant ','X-','S-','R-','Tek ')   # tameable versions that play like the normal one
def plays_like(n):
    b=base(n)
    if b and (n.startswith('Crystal Wyvern ') or n.startswith(GAMEPLAY) or n.startswith('Zombie ') or n.startswith('Skeletal ') or n.endswith(' Ghost')): return b
WY={'Fire Wyvern','Lightning Wyvern','Poison Wyvern','Ice Wyvern'}
def dodo(n):
    A={'Spinosaurus':'Spino','Sarcosuchus':'Sarco','Therizinosaurus':'Therizinosaur','Plesiosaurus':'Plesiosaur','Tek Stryder':'Tek Stryder','Pachycephalosaurus':'Pachy','R-Reaper King':'Reaper','Aberrant Salmon':'Sabertooth Salmon'}
    if n in WY: return 'Wyvern'
    if n.startswith('Crystal Wyvern') and n!='Crystal Wyvern Queen': return 'Crystal Wyvern'
    if n in('Spring Drakeling','Summer Drakeling','Autumn Drakeling','Winter Drakeling'): return 'Drakeling'
    n=A.get(n,n); return n if n in C['flyers'] or any(n in l for l in TG.values()) else None
def page(n):
    p=P.get(n,{}); 
    if p.get('missing') or not p.get('text'): return None
    t=p['title']
    if base(n) and key(t)!=key(n): return None     # redirect to the normal version: handled as "plays like"
    return p
ATT=re.compile(r'\{\{\s*AttackInfo\s*\|',re.I)
def section(t,name):
    m=re.search(r'^(=+)\s*'+name+r'\s*=+\s*$',t,re.M|re.I)
    if not m: return ''
    e=re.search(r'^={2,%d}[^=].*$'%len(m.group(1)),t[m.end():],re.M); return t[m.end():m.end()+e.start() if e else None]
SKIP={'modes','note','notes','controls','jump','fly','tip','warning','important','damage','example'}
def abilities(p):
    s=section(p['text'],'Abilities'); out=[]
    if not s: return None
    act=re.split(r'^===+\s*Passive',s,flags=re.M|re.I)[0]
    for m in ATT.finditer(act):
        nm=clean(re.split(r'\||\n',act[m.end():],maxsplit=1)[0])
        if nm and '=' not in nm and nm.lower() not in SKIP and nm not in out and len(nm)<45: out.append(nm)
    pas=[]; ps=section(p['text'],'Passive')
    for l in ps.split('\n'):
        m=re.match(r"^\s*(?:\[\[file:[^\]]*\]\]\s*)*'''(.+?)'''\s*:?\s*$",l,re.I)
        if m:
            nm=clean(m.group(1))
            if nm and '=' not in nm and nm.lower() not in SKIP and nm not in pas and len(nm)<45: pas.append(nm)
    return (out,pas) if out or pas else None
ROLE=[('boss',r'\bboss|titan killer|titan-|dragon slayer'),('tank',r'\btank|soak|shield|bullet sponge'),
 ('combat',r'combat|battle|\bwar\b|war ?mount|warship|fighter|damage|hunter|slayer|killer|raider|\bpvp\b|siege|guard|defen[dcs]|attack|swarm|dps|escort|bodyguard|assassin|warfare'),
 ('support',r'support|healer|heal|taming (aid|assist|support)|tame assist|buff|knock-?out|companion medic|nanny|babysit|tamer'),
 ('scout',r'scout|radar|finder|explor|sniffer|seeker|spy'),
 ('transport',r'transport|travel|carrier|pack mule|beast of burden|hauler|cargo|transit|caravan|escape vehicle|taxi|mobile base|teleporter|low level mount|starter mount'),
 ('harvesting',r'gather|harvest|farm|miner|mining|collector|clear-?cutter|lumber|fertiliz|\bcrop'),
 ('pet',r'\bpet\b|companion|mascot|shoulder'),
 ('utility',r'utility|smithy|crafting|storage|backpack|light source|hatchery|insulation|incubat|feeding trough|egg thief|kibble|livestock|refrigerat|forge|jack.of.all')]
def roles(p):
    s=section(p['text'],'Roles'); r=set()
    for x in re.findall(r"^\s*[\*#]+\s*'''\s*(.+?)\s*:?\s*'''",s,re.M):
        x=clean(x).lower()
        food=re.search(r'(leech|gel|meganeura|fish|egg|pearl|meat|toxin|insect|honey|prime) ?(meat )?hunt',x)
        for k,rx in ROLE:
            if k=='combat' and food: k='harvesting'; r.add(k); continue
            if re.search(rx,x): r.add(k)
    return r
levels={key(k):int(m.group(1)) for k,v in SP.items() for m in [re.search(r'\|\s*requiredlevel\s*=\s*(\d+)',v.get('text',''),re.I)] if m}
def lvl(item): return levels.get(key(re.sub(r'\s*\(.*?\)','',item)))
def saddle_for(n):
    """(items, rideable, source)"""
    p=page(n); ib=infobox(p['text']) if p else {}
    eq=[clean(x) for x in re.split(r',|<br\s*/?>|\n',ib.get('equipment','')) if clean(x)]
    di=I.get(key(n)) or {}; dg=(G.get(key(n)) or {}).get('info',{})
    if not eq: eq=[x for x in (di.get('info') or {}).get('tamedEquipment',[]) if x]
    e=db[n]; 
    if not eq: eq=(e.get('equipment') or [])
    sad=[re.sub(r'\s*\(.*?\)','',x) for x in eq if 'saddle' in x.lower()]
    if n in('Therizinosaur','S-Therizinosaurus') and not sad: sad=['Therizinosaurus Saddle']
    # an item page can name the creature directly (new ASA creatures)
    for k,v in SP.items():
        d=re.search(r'\|\s*description\s*=\s*(.*)',v.get('text','')); 
        if d and k.endswith('Saddle') and not k.startswith('Mobile:') and re.search(r'(ItemLink\||\[\[)\s*'+'(?:'+'|'.join(re.escape(z) for z in {p['title'] if p else n,n,{'Therizinosaur':'Therizinosaurus'}.get(n,n)})+')'+r'\s*[|}\]]',d.group(1)) and k not in sad: sad.append(k)
    rd=clean(ib.get('rideable','')).lower(); ride=None
    if rd: ride=not rd.startswith('no')
    elif 'canBeRidden' in dg: ride=str(dg['canBeRidden']).lower() not in('no','false','none')
    elif e.get('rideable') is not None: ride=e['rideable']
    if sad: ride=True
    return sad,ride
ASB={}
for f in ('values','ASA-values','1122696-AstraeosCreatures','1177331-SDinoVariantsFantasticTames','912815-SDinoVariants','928824-Moros_Indomitable_Duo'):
    for x in json.load(open(f'/tmp/ref3/{f}.json'))['species']:
        if x.get('name'): ASB.setdefault(key({'Spino':'Spinosaurus','Sarco':'Sarcosuchus','Moro Rex':'Moro Rex Gen 1','Moro Raptor':'Moro Raptor Gen 1','MoroRex Gen2':'Moro Rex Gen 2'}.get(x['name'],x['name'])),[]).append((x,f))
def asb_flyer(n):
    l=ASB.get(key(n)); return None if not l else any(x.get('isFlyer') for x,_ in l)
def asb_tame(n):
    """Knockout/Passive from the game files, when every tameable blueprint agrees."""
    v={('Knockout' if t.get('violent') else 'Passive') for x,_ in ASB.get(key(n),[]) for t in [x.get('taming') or {}] if bool(t.get('violent'))!=bool(t.get('nonViolent'))}
    return v.pop() if len(v)==1 else None
def movement(n):
    p=page(n); ib=infobox(p['text']) if p else {}; g=ib.get('group','').lower(); e=db[n]
    dg=str((G.get(key(n)) or {}).get('info',{}).get('canBeRidden','')); sp=e.get('speedsCmPerSec') or {}
    if 'aerial' in g and sp.get('walk') and not sp.get('fly') and not asb_flyer(n): return 'land'   # gliders (Rock Drake, Microraptor...)
    if 'aerial' in g or dg=='Flying' or ib.get('flying','').lower().startswith('yes'): return 'flyer'
    if 'amphib' in g: return 'amphibious'
    if 'aquatic' in g or 'fish' in g or dg=='Swimming': return 'water'
    if 'terrestrial' in g: return 'land'
    c=e['category']
    if asb_flyer(n): return 'flyer'
    if c=='aquatic': return 'water'
    if sp.get('fly'): return 'flyer'
    if sp.get('walk'): return 'land'
    kv=(B.get(key(n)) or [[None,None,{}]])[0][2]
    if re.match(r'[1-9]',kv.get('flybase','')): return 'flyer'
    if re.match(r'[1-9]',kv.get('walkbase','')): return 'land'
    if n=='Sarcosuchus': return 'amphibious'   # wiki: hunts on land and in water
    if asb_flyer(n) is False: return 'land'
    if c=='flyer': return 'flyer'
    return None
# Special tames: no taming food, short how-to written from the wiki's Taming section
HOW={
'Concavenator':'Set off an explosive near one buried in the sand to stun it, jump on, then match the arrow prompts while airborne.',
'Khoron':'Down one head at a time (tranqs for the poison head, explosives or a shield for the stone head), mount it, and finish that head\'s mini-game.',
'Gargantar':'Let it inhale you, feed it armor from inside, then mount it and gather the resources it asks for.',
'Xeranox':'Let it eat strong tames of yours until its bar fills, mount it with a Drake Claw, then kill the marked targets in order before time runs out.',
'Vitryon':'Unlock the electric island watchtowers, craft a Vitryon Offering, tranq it, use the offering, then finish the timed tasks.',
'Silvanor':'Unlock 5 forest watchtowers, craft a Silvanor Offering, tranq it, use the offering, then root and burst creatures before time runs out.',
'Nanuqo':'Unlock 5 ice watchtowers, craft a Nanuqo Offering and finish its tasks, then tranq the Nanuqo and use it.',
'Pyraxus':'Unlock 5 volcano watchtowers, craft a Pyraxus Offering, use it on one, then burn creatures to finish the mini-game.',
'Qilin':'Ride it with its food on your hotbar, fly through the wind rings, win the balance mini-game, feed it, and repeat.',
'Zuffin':'Drop meat for it, pick it up, finish the three mini-games, feed it meat, and repeat.',
'Parrot':'Use an emote so it lands on your shoulder, then earn its trust within an hour: alpha kills, treasure caches, supply drops.',
'Enigmasaur':'See which creature it is copying, then ride your own tame of that same creature up to it and let it scan. Repeat.'}
unk=collections.defaultdict(list); chg=collections.Counter(); notes=[]
flyc=C['flyers']; landc=C['landWater']
inv=collections.defaultdict(list)
TEK={'Pachy':'Pachycephalosaurus','Spino':'Spinosaurus','Sarco':'Sarcosuchus','Hati & Sköll':'Hati and Sköll'}
for src in(flyc,landc):
    for a,l in src.items():
        for c in l:
            if c!='Human': inv[c].append(TEK.get(a,a))
out={}
for n,e in db.items():
    if e['obtain']=='hidden': continue
    own=e['obtain']!='wild'; b=plays_like(n); ref=n if page(n) else (b or n); src=[]
    if n in WY and not page(n): pass
    new={}
    # saddle
    if own:
        s,r=saddle_for(n)
        if not s and b:
            s2,r2=saddle_for(b)
            if s2: s,r=s2,True
            elif r is None: r=r2
        if s:
            L={x:lvl(x) for x in s}; reg=[v for x,v in L.items() if v]
            new['saddle']={'items':s,'levels':L,'level':min(reg) if reg else None}; new['rideable']=True
            new['saddleType']=s[0]; new['saddleLevel']=new['saddle']['level']
            for x in s:
                if L[x] is None and 'Tek' not in x: unk['Saddle level'].append(f'{n}: {x}')
        elif r is False: new.update(saddle=None,rideable=False,saddleType=None,saddleLevel=None)
        elif r is True: new.update(saddle=None,rideable=True,saddleType=None,saddleLevel=None)
        else:
            new.update(saddle=None,saddleType=None,saddleLevel=None); unk['Can it be ridden / what saddle'].append(n)
    else: new.update(saddle=None,saddleType=None,saddleLevel=None)
    # dododex tags
    d=dodo(n) or (dodo(b) if b else None)
    tags=[k for k,l in TG.items() if d in l and k!='Passive Taming'] if d else []
    if own:
        new['dododexTags']=tags if d else None
        if not d: unk['Dododex categories (not on Dododex)'].append(n)
        if d:
            new['beginnerFriendly']='Early Game' in tags; new['endGameViable']='Endgame' in tags
            new['difficultyRating']='Easy' if 'Quick & Easy Taming' in tags else None
    # carry
    if own or n=='Yeti':
        if d and d in flyc: new['carriedBy']=flyc[d]+[('Players' if x=='Human' else x) for x in landc.get(d,[])]
        else: new['carriedBy']=None; unk['What can carry it'].append(n)
        new['canCarry']=sorted(set(inv[d])) if d and d in inv else ([] if d and d in flyc else None)
    else: new['carriedBy']=new['canCarry']=None
    # abilities
    p=page(n) or (page(b) if b else None); ab=abilities(p) if p else None
    new['attackTypes']=ab[0] if ab else None; new['specialAbilities']=ab[1] if ab else None
    if not ab: unk['Abilities' if own else 'Abilities (Wild & Bosses)'].append(n)
    # movement + roles
    bb=base(n); mv=(movement(bb) if bb else None) or movement(n)
    new['movement']=mv
    if not mv: unk['How it moves'].append(n)
    if own:
        r=roles(p) if p else set()
        for t,k in(('Battle Creatures','combat'),('Gatherers','harvesting'),('Pack Mules','transport')):
            if t in tags: r.add(k)
        if e.get('shoulderPet') or (b and db[b].get('shoulderPet')): r.add('pet')
        new['roles']=[x for x in('combat','boss','tank','support','scout','transport','harvesting','utility','pet') if x in r]
        if not r: unk['Roles'].append(n)
    # taming
    if own:
        pas=d in TG['Passive Taming'] if d else None; tm=e.get('tamingMethod') or ''
        g=asb_tame(n)
        if g and tm in('Knockout','Passive') and g!=tm:
            agree=(pas is None) or (g=='Passive')==bool(pas) or n.startswith('S-')
            if agree: new['tamingMethod']=g; tm=g; notes.append(f'{n}: taming {e["tamingMethod"]} -> {g} (game files)')
            else: unk['Knockout or passive?'].append(f'{n} (TekOS {tm}, game files {g}, Dododex {"passive" if pas else "not passive"})')
        if False and pas and tm=='Knockout': notes.append(f'{n}: TekOS says Knockout, Dododex says passive')
        if False and d and not pas and tm.startswith('Passive') and e['obtain']=='tame': notes.append(f'{n}: TekOS says {tm}, Dododex does not list it as passive')
        for f in('preferredKibble','favoriteFood'):
            if not e.get(f) and b and db[b].get(f): new[f]=db[b][f]
        hw=HOW.get(n) or (HOW.get(b) if b and not b=='Reaper' else None)
        if hw: new['tamingNotes']=hw
        if e['obtain']=='tame' and not hw and (e.get('tamingMethod') in('Knockout','Passive')) and not (new.get('favoriteFood') or e.get('favoriteFood')) and not (new.get('preferredKibble') or e.get('preferredKibble')): unk['Taming food'].append(n)
    # stats
    bs=e['baseStats']; blk=B.get(key(n)) or (B.get(key(P[n]['title'])) if n.startswith('Enraged') and not P.get(n,{}).get('missing') else None)
    if bs.get('melee') is None and blk:
        kv=blk[0][2]
        def f(x):
            try: return float(x.replace(',',''))
            except: return None
        if f(kv.get('health1','')) is not None and f(kv['health1'])==bs.get('health') and f(kv.get('damage1','')):
            new['baseStats']={**bs,'melee':f(kv['damage1'])}; chg['melee filled']+=1; sc=e.get('statScaling')
            if isinstance(sc,dict) and sc.get('melee') is None and f(kv.get('damageincw','')): new['statScaling']={**sc,'melee':round(f(kv['damage1'])*f(kv['damageincw']),4)}
    bs=new.get('baseStats',bs)
    if not any(isinstance(v,(int,float)) for v in bs.values()): unk['All stats'].append(n)
    elif bs.get('melee') is None: unk['Base melee only'].append(n)
    new['ratings']=None
    for k,v in new.items():
        if e.get(k)!=v: chg[k]+=1
    out[n]=(new,b if (not page(n) and b) else None)
print(dict(chg)); print({k:len(v) for k,v in unk.items()}); print('\n'.join(notes))
for n,(new,like) in out.items():
    if (db[n].get('saddleLevel') or 0)>0 and not new.get('saddle'): print('SADDLE DROPPED',n,db[n]['saddleType'],db[n]['saddleLevel'],'ride',new.get('rideable'))
print('MOVE',{m:[n for n,(x,_) in out.items() if x['movement']==m and not base(n)] for m in('flyer','water','amphibious',None)})
print('LEVEL CHANGES',[(n,db[n]['saddleLevel'],x['saddleLevel']) for n,(x,_) in out.items() if x['saddleLevel'] and db[n].get('saddleLevel')!=x['saddleLevel'] and not base(n)])
json.dump({'unk':unk,'notes':notes,'like':{n:l for n,(x,l) in out.items() if l and db[n]['obtain']!='wild'}},open('/tmp/work/unk.json','w'),ensure_ascii=False,indent=0)
if '-v' in sys.argv:
    for k,v in unk.items(): print('##',k,v)
    for n in ('Rex','Argentavis','S-Rex','Aberrant Raptor','Fire Wyvern','Gigantoraptor','Spinosaurus','Therizinosaur','Anglerfish','Dimetrodon','Beelzebufo','Karkinos','Gargantar','Spring Drakeling','X-Rex','Yeti','Moro Rex Gen 1','Thrall'):
        print(n,json.dumps({k:v for k,v in out[n][0].items() if k not in('ratings',)},ensure_ascii=False)[:1300])
if W:
    for n,(new,like) in out.items():
        e=db[n]; e.update(new); e.pop('ratings',None)
        e.setdefault('audit',{})['fill']={'checkedAt':'2026-12-22','sameAsNormal':like}
    json.dump(db,open(R+'data/species.json','w'),indent=1,ensure_ascii=False)
