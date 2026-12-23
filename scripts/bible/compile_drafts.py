"""Turns scripts/bible/drafts/*.txt into data/dossiers/*.json and checks them.
Usage: python3 -I scripts/bible/compile_drafts.py <repo> [wiki pages.json for the copied-phrase check]
Draft format:  # Name | taming line [| diet=.. | temp=..]   then  W: wild   D: domesticated   and claim lines  w Section: claim / claim   (d = domesticated)
"""
import json,re,sys,glob,os
R=sys.argv[1]; P=json.load(open(sys.argv[2])) if len(sys.argv)>2 else {}
d=json.load(open(R+'/data/species.json')); w=lambda s:re.findall(r"[a-z']+",s.lower().replace('’',"'"))
cl=lambda t:re.sub(r'\s+',' ',re.sub(r"'''?|<[^>]+>|\{\{sic[^{}]*\}\}",'',re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]',r'\1',t)))
seen={}; bad=0
for f in sorted(glob.glob(R+'/scripts/bible/drafts/*.txt')):
    num=int(re.search(r'(\d+)',os.path.basename(f)).group(1)); out=[]
    for blk in re.split(r'\n(?=# )','\n'+open(f).read())[1:]:
        L=[x for x in blk.strip().split('\n') if x.strip()]; h=[x.strip() for x in L[0][2:].split('|')]; n=h[0]; o=dict(x.split('=',1) for x in h[2:] if '=' in x)
        if n not in d: print('!! unknown name',n); bad+=1; continue
        if n in seen: print('!! twice',n); bad+=1
        seen[n]=1; page=o.get('page',((P.get(n) or {}).get('title') or n).replace(' ','_')); t=(P.get(n) or {}).get('text') or ''
        m=re.search(r'\{\{\s*DossierText.*?(?:\n\}\}|\}\}\s*\n)',t,re.S); raw=m.group(0) if m else ''; g=cl(raw)
        F=lambda k:(re.search(r'\|\s*'+k+r'\s*=\s*([^|]*)',g) or [0,''])[1].strip()
        e=d[n]; b=dict(name=n,batch=num,species=F('species') or None,time=F('time') or None,diet=o.get('diet') or str(e['diet'] or '').capitalize(),temperament=o.get('temp') or e['temperament'],taming=h[1] or None,wild=None,domesticated=None,claims=[])
        for x in L[1:]:
            if x.startswith('W: '): b['wild']=x[3:].strip()
            elif x.startswith('D: '): b['domesticated']=x[3:].strip()
            else:
                k,rest=x.split(' ',1); s,c=rest.split(': ',1)
                for q in c.split(' / '): b['claims'].append(dict(claim=q.strip(),part={'w':'Wild','d':'Domesticated'}[k],source=(s[1:] if s.startswith('@') else f'ark.wiki.gg/wiki/{page} ({s})')))
        G=w(g); G={tuple(G[i:i+5]) for i in range(len(G)-4)}; T=w((b['wild'] or '')+' '+(b['domesticated'] or '')); hit=[' '.join(T[i:i+5]) for i in range(len(T)-4) if tuple(T[i:i+5]) in G]
        why=[]
        if hit: why.append('COPIED '+str(hit[:3]))
        if not b['claims']: why.append('no claims')
        if '—' in (b['wild'] or '')+(b['domesticated'] or ''): why.append('dash')
        lw,ld=len(w(b['wild'] or '')),len(w(b['domesticated'] or ''))
        if lw>110 or ld>105: why.append(f'long {lw}/{ld}')
        a=str(e.get('tamingMethod')).lower(); tl=(h[1] or '').lower()
        if h[1] and a in('knockout','passive') and a not in tl: why.append(f'taming: data {a}, draft {tl}')
        k=e.get('preferredKibble')
        if k and h[1] and k.lower() not in tl: why.append(f'kibble in data: {k}')
        if why: bad+=1; print(n,'|',' | '.join(why))
        out.append(b)
    json.dump(out,open(f'{R}/data/dossiers/batch-{num:02d}.json','w'),indent=1,ensure_ascii=False); print(os.path.basename(f),len(out),'dossiers')
print('total',len(seen),'flagged',bad)
