# Reads a Lua table LITERAL as data (no execution). Supports: return {...}, ["k"]=v, k=v, strings, numbers, true/false/nil, nested tables, -- comments.
import re, sys, json
def parse(src):
    i=0; n=len(src)
    def ws():
        nonlocal i
        while i<n:
            c=src[i]
            if c.isspace(): i+=1
            elif src.startswith('--[[',i): j=src.find(']]',i); i=n if j<0 else j+2
            elif src.startswith('--',i): j=src.find('\n',i); i=n if j<0 else j+1
            else: break
    def string():
        nonlocal i
        q=src[i]; i+=1; out=[]
        while src[i]!=q:
            if src[i]=='\\':
                e=src[i+1]; out.append({'n':'\n','t':'\t','\\':'\\','"':'"',"'":"'"}.get(e,e)); i+=2
            else: out.append(src[i]); i+=1
        i+=1; return ''.join(out)
    def longstr():
        nonlocal i
        m=re.match(r'\[(=*)\[',src[i:]); close=']'+m.group(1)+']'; j=src.find(close,i); s=src[i+len(m.group(0)):j]; i=j+len(close); return s
    def value():
        nonlocal i
        ws(); c=src[i]
        if c=='{': return table()
        if c in '"\'': return string()
        if src.startswith('[[',i) or re.match(r'\[=+\[',src[i:i+5]): return longstr()
        m=re.match(r'-?(0x[0-9a-fA-F]+|\d+\.?\d*(e[-+]?\d+)?|\.\d+)',src[i:])
        if m: i+=len(m.group(0)); t=m.group(0); return int(t,16) if 'x' in t else (float(t) if any(x in t for x in '.e') else int(t))
        for w,v in (('true',True),('false',False),('nil',None)):
            if src.startswith(w,i): i+=len(w); return v
        raise ValueError('unexpected at %d: %r'%(i,src[i:i+40]))
    def table():
        nonlocal i
        i+=1; arr=[]; obj={}
        while True:
            ws()
            if src[i]=='}': i+=1; break
            if src[i]=='[' and not src.startswith('[[',i):
                i+=1; k=value(); ws(); assert src[i]==']'; i+=1; ws(); assert src[i]=='='; i+=1; obj[str(k)]=value()
            else:
                m=re.match(r'([A-Za-z_]\w*)\s*=(?!=)',src[i:])
                if m: i+=len(m.group(0)); obj[m.group(1)]=value()
                else: arr.append(value())
            ws()
            if src[i] in ',;': i+=1
        if obj and arr:
            for j,v in enumerate(arr): obj[str(j+1)]=v
            return obj
        return obj if obj else arr
    ws()
    assert src.startswith('return',i); i+=6
    return value()
if __name__=='__main__':
    json.dump(parse(open(sys.argv[1]).read()),open(sys.argv[2],'w'))
