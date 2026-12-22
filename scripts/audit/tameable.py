import json,sys,re
sys.path.insert(0,'/tmp/refparse'); from infobox import infobox
db=json.load(open('/tmp/ref/tekos-db.json')); pages=json.load(open('/tmp/ref/pages.json'))
game=json.load(open('/tmp/ref/Data_Dv_Game.json'))
def key(s): return re.sub(r'[^a-z0-9]','',s.lower())
def strip(v): return re.sub(r'<[^>]+>|\{\{[^}]*\}\}|\[\[|\]\]','',v).strip()
rows=[]
for n,v in db.items():
    dbt = not re.search(r'cannot be tamed|mission only|boss reward',v['tamingMethod'],re.I)
    pg=pages.get(n,{}); ib=infobox(pg.get('text','')) if not pg.get('missing') else None
    wiki=None; src=None
    if ib and ib.get('tameable'):
        t=strip(ib['tameable']).lower()
        if t.startswith('yes') or 'tame' in t and 'not' not in t and 'no' != t[:2]: wiki=True
        elif t.startswith('no'): wiki=False
        src='infobox:'+strip(ib['tameable'])[:40]
    title=pg.get('title',n)
    if wiki is None:
        g=game.get(key(title)) or game.get(key(n))
        if g and 'info' in g and 'canBeTamed' in g['info']:
            cb=g['info']['canBeTamed']; wiki = bool(cb) and str(cb).lower() not in ('false','no',''); src='dvgame:'+str(cb)
    rows.append((n,dbt,wiki,src,v['tamingMethod']))
json.dump(rows,open('/tmp/ref/tameable.json','w'))
agree=[r for r in rows if r[2] is not None and r[1]==r[2]]
dis=[r for r in rows if r[2] is not None and r[1]!=r[2]]
unk=[r for r in rows if r[2] is None]
print('agree',len(agree),'disagree',len(dis),'no source yet',len(unk))
print('\nDISAGREE:'); [print(' ',r[0],'| DB tameable:',r[1],'| wiki:',r[2],'|',r[3],'| DB says:',r[4][:30]) for r in dis]
print('\nNO SOURCE:',', '.join(r[0] for r in unk))
