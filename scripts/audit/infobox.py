import re
def infobox(text):
    m=re.search(r'\{\{\s*Infobox creature',text,re.I)
    if not m: return None
    i=m.end(); depth=1; start=i
    while i<len(text) and depth:
        if text.startswith('{{',i): depth+=1; i+=2
        elif text.startswith('}}',i): depth-=1; i+=2
        else: i+=1
    body=text[start:i-2]
    body=re.sub(r'<!--.*?-->','',body,flags=re.S)
    out={}; parts=[]; d=0; cur=''
    j=0
    while j<len(body):
        if body.startswith('{{',j) or body.startswith('[[',j): d+=1; cur+=body[j:j+2]; j+=2; continue
        if body.startswith('}}',j) or body.startswith(']]',j): d-=1; cur+=body[j:j+2]; j+=2; continue
        if body[j]=='|' and d==0: parts.append(cur); cur=''; j+=1; continue
        cur+=body[j]; j+=1
    parts.append(cur)
    for p in parts:
        if '=' in p:
            k,v=p.split('=',1); out[k.strip().lower()]=v.strip()
    return out
