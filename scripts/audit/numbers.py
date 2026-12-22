import json,re,math
data=json.load(open('/home/claude/tekos/data/species.json'))
pages=json.load(open('/tmp/ref/pages.json'))
def key(s): return re.sub(r'[^a-z0-9]','',s.lower())
# --- ASB index (ASA merged over base) + mods
base=json.load(open('/tmp/asbv/values.json'))['species']; asa=json.load(open('/tmp/asbv/asa.json'))['species']
bp={s['blueprintPath']:s for s in base if s.get('blueprintPath')}
asb={}
for s in asa:
    m=dict(bp.get(s.get('blueprintPath'),{})); m.update({k:v for k,v in s.items() if v is not None})
    if m.get('name') and m.get('fullStatsRaw'): asb.setdefault(key(m['name']),[]).append(('ASB',m))
for f in ['912815-SDinoVariants','1177331-SDinoVariantsFantasticTames','1122696-AstraeosCreatures','928824-Moros_Indomitable_Duo']:
    for s in json.load(open(f'/tmp/asbv/{f}.json'))['species']:
        if s.get('name') and s.get('fullStatsRaw'): asb.setdefault(key(s['name']),[]).append(('ASB mod '+f.split('-')[0],s))
ALIAS={'S-Ankylo':'S-Ankylosaurus','S-Spinosaurus':'S-Spino','S-Queen Bee':'S-Giant Queen Bee','S-Therizinosaurus':'S-Therizinosaur',
 'Minotaurus':'Minotaur','Astral Rex':'Astral T-Rex','Astral Mosasaurus':'Astral Mosasaur','Lightning Spinosaurus':'Lightning Spino',
 'S-Reaper':'S-Reaper King','Alpha T-Rex':'Alpha Rex','Sarcosuchus':'Sarco','Spinosaurus':'Spino','Aberrant Sarcosuchus':'Aberrant Sarco',
 'Aberrant Spinosaurus':'Aberrant Spino','X-Spinosaurus':'X-Spino','Pachycephalosaurus':'Pachy','Exo-mek':'Exo-Mek',
 'Skeletal Brontosaurus':'Skeletal Bronto','Skeletal Stegosaurus':'Skeletal Stego','Skeletal Triceratops':'Skeletal Trike'}
IDX={'health':0,'stamina':1,'torpor':2,'oxygen':3,'food':4,'weight':7,'melee':8,'speed':9}
def wiki_stats(n):
    pg=pages.get(n,{})
    if pg.get('missing') or key(pg.get('title',''))!=key(n): return None
    t=pg['text']; m=re.search(r'\{\{\s*CreatureStats',t)
    if not m: return None
    j=m.start(); d=0; k=j
    while True:
        if t.startswith('{{',k): d+=1; k+=2
        elif t.startswith('}}',k): d-=1; k+=2
        else: k+=1
        if d==0 or k>=len(t): break
    out={}
    for line in t[j:k].split('|')[1:]:
        if '=' in line:
            a,b=line.split('=',1); b=b.strip().rstrip('}').strip()
            try: out[a.strip()]=float(b)
            except: pass
    return out
def close(a,b): return a is not None and b is not None and math.isclose(a,b,rel_tol=0.006,abs_tol=0.0005)
report={}; stats={'both_agree':0,'disagree':0,'asb_only':0,'wiki_only':0,'none':0}
for n,e in data.items():
    hits=asb.get(key(ALIAS.get(n,n)),[])
    # Skip copies that aren't the creature itself: Genesis missions/Gauntlet (STA), summoned clones, Lost Colony outposts,
    # Dragontopia taming stand-ins, boss-fight/minion copies.
    SKIP=re.compile(r'/Missions?/|_STA\b|STA\.|Summoned|Retrieve|Outpost|Taming\.|_Taming|Gauntlet|Minion|BossFight|Chibi|_Corrupt|VDay|_Bunny|_Turkey',re.I)
    main=[h for h in hits if not SKIP.search(h[1].get('blueprintPath',''))]
    a=None; asrc=None
    if main:
        sets={}
        for h in main: sets.setdefault(json.dumps([r[:3] if r else None for r in h[1]['fullStatsRaw'][:10]]),[]).append(h)
        best=max(sets.values(), key=lambda g:(len(g), -min(len(x[1].get('blueprintPath','')) for x in g)))
        a=best[0][1]; asrc=best[0][0]+('' if len(sets)==1 else f' (main of {len(sets)} stat sets)')
    w=wiki_stats(n)
    rec={'asb':asrc,'wiki':bool(w),'disputes':[],'changed':{}}
    def A(stat,col):
        if not a: return None
        r=a['fullStatsRaw'][IDX[stat]] if IDX[stat]<len(a['fullStatsRaw']) else None
        return None if r is None else r[col]
    WK={'health':'health','stamina':'stamina','oxygen':'oxygen','food':'food','weight':'weight','torpor':'torpor','melee':'damage','speed':'speed'}
    def W(stat,suffix):
        return None if not w else w.get(WK[stat]+suffix)
    new_base=dict(e.get('baseStats') or {}); new_scale=dict(e.get('statScaling') or {}); tamed={}
    for st in ['health','stamina','oxygen','food','weight','torpor']:
        ab,aw,ad=A(st,0),A(st,1),A(st,2); wb,ww,wd=W(st,'1'),W(st,'IncW'),W(st,'IncD')
        if a and w and wb is not None:
            if not close(ab,wb) or (ww is not None and not close(aw,ww)):
                rec['disputes'].append(f'{st}: ASB {ab}/{aw} vs wiki {wb}/{ww}'); continue
        b=ab if ab is not None else wb; iw=aw if aw is not None else ww; idd=ad if ad is not None else wd
        if b is None: continue
        if new_base.get(st)!=b: rec['changed'][f'baseStats.{st}']=[new_base.get(st),b]
        new_base[st]=b
        if st!='torpor' and iw is not None:
            v=round(b*iw,4)
            if new_scale.get(st)!=v: rec['changed'][f'statScaling.{st}']=[new_scale.get(st),v]
            new_scale[st]=v
        if idd is not None: tamed[st]=idd
    # melee: base damage from wiki only; per-level % from ASB or wiki
    mw=W('melee','1'); maw=A('melee',1); mww=W('melee','IncW')
    if a and w and maw is not None and mww is not None and not close(maw,mww): rec['disputes'].append(f'melee/level: ASB {maw} vs wiki {mww}')
    else:
        if mw is not None:
            if new_base.get('melee')!=mw: rec['changed']['baseStats.melee']=[new_base.get('melee'),mw]
            new_base['melee']=mw
        inc=maw if maw is not None else mww
        if inc is not None and new_base.get('melee') is not None:
            v=round(new_base['melee']*inc,4)
            if new_scale.get('melee')!=v: rec['changed']['statScaling.melee']=[new_scale.get('melee'),v]
            new_scale['melee']=v
        md=A('melee',2) if a else W('melee','IncD')
        if md is not None: tamed['melee']=md
    # speed: 100% base, wild per level from ASB/wiki
    si=A('speed',1) if a else W('speed','IncW')
    if si is not None:
        new_base['speed']=100; v=round(100*si,4)
        if new_scale.get('speed')!=v: rec['changed']['statScaling.speed']=[new_scale.get('speed'),v]
        new_scale['speed']=v
        sd=A('speed',2) if a else W('speed','IncD')
        if sd is not None: tamed['speed']=sd
    if a or w:
        e['baseStats']=new_base; e['statScaling']=new_scale
        if tamed: e['statScalingTamed']=tamed
        if 'torpor' in new_base: e['torpor']={'baseValue':new_base['torpor'],'depleteRate':(e.get('torpor') or {}).get('depleteRate')}
    # movement speeds (cm/s) — wiki only
    if w and w.get('walkBase') is not None:
        sp={k2:w.get(k) for k2,k in [('walk','walkBase'),('walkSprintTamed','walkSprintD'),('swim','swimBase'),('fly','flyBase'),('flySprintTamed','flySprintD')] if w.get(k) is not None}
        rec['changed']['speeds']=[e.get('speeds'),sp]; e['speedsCmPerSec']=sp; e.pop('speeds',None)
    # breeding from ASB
    if a:
        br=a.get('breeding') or {}
        old=e.get('breeding') or {}
        nb={'method': ('gestation' if br.get('gestationTime') else 'egg' if br.get('incubationTime') else None),
            'eggTempMin':br.get('eggTempMin'),'eggTempMax':br.get('eggTempMax'),
            'incubationSeconds':round(br['incubationTime'],1) if br.get('incubationTime') else None,
            'gestationSeconds':round(br['gestationTime'],1) if br.get('gestationTime') else None,
            'maturationSeconds':round(br['maturationTime'],1) if br.get('maturationTime') else None,
            'matingCooldownMin':br.get('matingCooldownMin'),'matingCooldownMax':br.get('matingCooldownMax'),
            'colorRegionNames':old.get('colorRegionNames'),'colorRegions':old.get('colorRegions')}
        if not br: nb['method']=None
        rec['changed']['breeding']=['(old text values)','ASB numbers']
        e['breeding']=nb
        e.pop('temperatureRange',None)
    if a and w: stats['both_agree' if not rec['disputes'] else 'disagree']+=1
    elif a: stats['asb_only']+=1
    elif w: stats['wiki_only']+=1
    else: stats['none']+=1
    rec['sources']=('ASB+wiki' if a and w else 'ASB' if a else 'wiki' if w else 'none')
    e.setdefault('audit',{})['numbers']={'checkedAt':'2026-12-22','sources':rec['sources'],'disputes':rec['disputes']}
    report[n]=rec
json.dump(data,open('/home/claude/tekos/data/species.json','w'),indent=1,ensure_ascii=False)
json.dump(report,open('/home/claude/tekos/.claude/audit/numbers.json','w'),indent=1,ensure_ascii=False)
print(stats)
print('species with disputes:',[(n,r['disputes']) for n,r in report.items() if r['disputes']][:25])
print('no source:',[n for n,r in report.items() if r['sources']=='none'])
