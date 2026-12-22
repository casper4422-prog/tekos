# Non-number facts from the wiki: page infobox first (covers ASA-era creatures), then the wiki's game-file data (Data:Dv/*).
import json,re,sys
sys.path.insert(0,'/tmp/refparse'); from infobox import infobox
D='/home/claude/tekos/data/species.json'
data=json.load(open(D)); pages=json.load(open('/tmp/ref/pages.json'))
info=json.load(open('/tmp/ref/Data_Dv_Info.json')); game=json.load(open('/tmp/ref/Data_Dv_Game.json'))
def key(s): return re.sub(r'[^a-z0-9]','',s.lower())
def clean(v):
    v=re.sub(r'<!--.*?-->|<[^>]+>','',v or '',flags=re.S)
    v=re.sub(r'\{\{ItemLink\|([^|}]+)[^}]*\}\}',r'\1',v); v=re.sub(r'\{\{[^}]*\}\}','',v)
    v=re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]+)\]\]',r'\1',v)
    return re.sub(r'\s+',' ',v).strip(' ,')
def lst(v): return [x.strip() for x in re.split(r',|<br\s*/?>|\n',clean(v)) if x.strip()]
DIET={'carnivore':'carnivore','herbivore':'herbivore','omnivore':'omnivore','piscivore':'piscivore','carrion':'carrion',
      'carrion feeder':'carrion','carrion-feeder':'carrion','flexible':'flexible','minerals':'minerals','coprophagic':'coprophagic',
      'sanguinivore':'sanguinivore','insectivore':'insectivore','omnivorous':'omnivore'}
UNKNOWN={'n/a','none','none.','not listed','not yet documented','unknown','n/a.','-','—'}
report={}; counts={'page':0,'dv':0,'none':0}
for n,e in data.items():
    pg=pages.get(n,{}); exact=(not pg.get('missing')) and key(pg.get('title',''))==key(n)
    ib=infobox(pg['text']) if exact else None
    ib=ib or {}
    di=info.get(key(n)) if exact or n.startswith('Aberrant ') is False else None
    di=info.get(key(n)); dg=game.get(key(n))
    src=[]; ch={}
    def put(field,val,s):
        if val in (None,'',[]): return
        if e.get(field)!=val: ch[field]=[e.get(field),val]
        e[field]=val; src.append(f'{field}:{s}')
    # taming method (only for creatures tamed normally — other/basket/wild keep their own wording)
    if e.get('obtain')=='tame':
        ko=clean(ib.get('knockouttame','')).lower(); nv=clean(ib.get('nonviolenttame','')).lower()
        if ko.startswith('yes'): put('tamingMethod','Knockout','page')
        elif nv.startswith('yes'): put('tamingMethod','Passive','page')
        elif dg and dg.get('info',{}).get('canBeTamed') in ('knockout','passive'):
            put('tamingMethod',dg['info']['canBeTamed'].capitalize(),'dv')
    # food
    k=clean(ib.get('kibble',''))
    if k: put('preferredKibble',k,'page')
    elif di and di.get('taming',{}).get('kibble'): put('preferredKibble',di['taming']['kibble'],'dv')
    f=clean(ib.get('favoritefood',''))
    if f: put('favoriteFood',f,'page')
    elif di and di.get('taming',{}).get('favoriteFood'): put('favoriteFood',di['taming']['favoriteFood'],'dv')
    # saddle / equipment
    eq=lst(ib.get('equipment',''))
    if not eq and di: eq=[x for x in di.get('info',{}).get('tamedEquipment',[]) if x]
    if eq:
        s_eq='page' if ib.get('equipment') else 'dv'
        put('equipment',eq,s_eq)
        sad=[x for x in eq if 'saddle' in x.lower()]
        put('saddle',{'items':sad,'level':None} if sad else None,s_eq) if sad else None
    # rideable / rider weapons / shoulder
    rd=clean(ib.get('rideable','')).lower()
    if rd: put('rideable', not rd.startswith('no'),'page')
    elif dg and 'canBeRidden' in dg.get('info',{}): put('rideable', bool(dg['info']['canBeRidden']) and str(dg['info']['canBeRidden']).lower() not in('no','false'),'dv')
    if dg and 'canRiderUseWeapons' in dg.get('info',{}): put('riderWeapons', bool(dg['info']['canRiderUseWeapons']),'dv')
    hc=clean(ib.get('humans can carry','') or ib.get('humanscancarry','')).lower()
    if 'shoulder' in hc: put('shoulderPet',True,'page')
    elif dg and dg.get('info',{}).get('canBeCarriedByHumans') is not None and not hc:
        put('shoulderPet', bool(dg['info']['canBeCarriedByHumans']),'dv')
    # diet / temperament / egg
    dt=clean(ib.get('diet','')).lower() or (di or {}).get('info',{}).get('diet','').lower()
    if dt: put('diet', DIET.get(dt, dt),'page' if ib.get('diet') else 'dv')
    tp=clean(ib.get('temperament','')) or (di or {}).get('info',{}).get('temperament','')
    if tp: put('temperament',tp,'page' if ib.get('temperament') else 'dv')
    eg=lst(ib.get('egg','')) or ([di['breeding']['egg']] if di and di.get('breeding',{}).get('egg') else [])
    if eg: put('eggs',eg,'page' if ib.get('egg') else 'dv')
    # what it can harvest / damage (wiki game data)
    if dg:
        h=dg.get('info',{}).get('harvests'); 
        if h: put('harvests',sorted(h),'dv')
        cd=dg.get('info',{}).get('canDamage')
        if cd: put('canDamage',cd,'dv')
    cr=(di or {}).get('colorRegions')
    if cr: put('colorRegionNames',[x.get('name') if x else None for x in cr],'dv')
    # uniform format: unknown = null, never placeholder text
    for f,v in list(e.items()):
        if isinstance(v,str) and (v.strip().lower() in UNKNOWN or re.match(r'^(n/a|none)\b',v.strip().lower())): e[f]=None
    if isinstance(e.get('diet'),str):
        dl=e['diet'].lower(); e['diet']=next((DIET[k] for k in sorted(DIET,key=len,reverse=True) if dl.startswith(k)), e['diet'])
    if src: counts['page' if any(s.endswith(':page') for s in src) else 'dv']+=1
    else: counts['none']+=1
    e.setdefault('audit',{})['facts']={'checkedAt':'2026-12-22','sources':sorted(set(s.split(':')[1] for s in src)),'fields':sorted(set(s.split(':')[0] for s in src))}
    report[n]={'changed':ch,'sources':src}
json.dump(data,open(D,'w'),indent=1,ensure_ascii=False)
json.dump(report,open('/home/claude/tekos/.claude/audit/facts.json','w'),indent=1,ensure_ascii=False)
print(counts)
import collections
c=collections.Counter(f for r in report.values() for f in r['changed']); print('fields changed:',dict(c))
for n in ['Argentavis','Rex','Gargantar','Drakeling','Achatina','S-Rex']:
    e=data[n]; print(n,'|',e.get('tamingMethod'),'|',e.get('preferredKibble'),'|',e.get('favoriteFood'),'|',e.get('saddle'),'|',e.get('diet'),'|',e.get('temperament'),'| ride',e.get('rideable'),'| eggs',e.get('eggs'))
