import json, urllib.request, urllib.parse, time, os, sys
db=json.load(open('/tmp/ref/tekos-db.json'))
names=list(db)
out='/tmp/ref/pages'
def api(params):
    q=urllib.parse.urlencode(params)
    req=urllib.request.Request('https://ark.wiki.gg/api.php?'+q, headers={'User-Agent':'TekOS-species-audit/1.0 (casper4422)'})
    return json.load(urllib.request.urlopen(req, timeout=60))
result={}
for i in range(0,len(names),50):
    batch=names[i:i+50]
    d=api({'action':'query','prop':'revisions','rvprop':'content|timestamp','rvslots':'main','titles':'|'.join(batch),'redirects':1,'format':'json'})
    q=d['query']
    norm={x['from']:x['to'] for x in q.get('normalized',[])}
    red={x['from']:x['to'] for x in q.get('redirects',[])}
    pages={p['title']:p for p in q['pages'].values()}
    for n in batch:
        t=norm.get(n,n); t=red.get(t,t); p=pages.get(t)
        if p and 'revisions' in p:
            r=p['revisions'][0]; result[n]={'title':t,'ts':r['timestamp'],'text':r['slots']['main']['*']}
        else: result[n]={'title':t,'missing':True}
    time.sleep(1)
json.dump(result,open('/tmp/ref/pages.json','w'))
miss=[n for n,v in result.items() if v.get('missing')]
print('found',len(names)-len(miss),'missing',len(miss)); print(miss)
