"""Builds the TekOS bible workbook from the live data. Usage: python3 -I scripts/bible/build_bible.py <repo> <out.xlsx>"""
import json,re,subprocess,sys,glob,os
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
R,OUT=sys.argv[1],sys.argv[2]
d=json.load(open(R+'/data/species.json'))
batches=[json.load(open(f)) for f in sorted(glob.glob(R+'/data/dossiers/batch-*.json'))]
dos={b['name']:b for x in batches for b in x}
F='Arial'; HEAD=PatternFill('solid',fgColor='12343B'); INP=PatternFill('solid',fgColor='FFF2CC'); thin=Side(style='thin',color='D9D9D9')
wb=Workbook()
def sheet(title,heads,rows,widths,inputs=(),first=False):
    ws=wb.active if first else wb.create_sheet()
    ws.title=title
    ws.append(heads)
    for r in rows: ws.append(r)
    for c in ws[1]:
        c.font=Font(name=F,bold=True,color='FFFFFF',size=10); c.fill=HEAD; c.alignment=Alignment(wrap_text=True,vertical='center')
    ws.row_dimensions[1].height=32
    al=Alignment(wrap_text=True,vertical='top')
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.font=Font(name=F,size=10); c.alignment=al; c.border=Border(bottom=thin)
            if c.column in inputs: c.fill=INP
    for i,w in enumerate(widths,1): ws.column_dimensions[L(i)].width=w
    ws.freeze_panes='B2'; ws.auto_filter.ref=f'A1:{L(len(heads))}{max(2,ws.max_row)}'
    ws.page_setup.orientation='landscape'; ws.page_setup.fitToWidth=1; ws.page_setup.fitToHeight=0; ws.sheet_properties.pageSetUpPr.fitToPage=True; ws.print_title_rows='1:1'
    return ws
def j(v):
    if v is None or v==[] or v=='' or v=={}: return None
    if isinstance(v,bool): return 'Yes' if v else 'No'
    if isinstance(v,(int,float)): return v
    if isinstance(v,(list,tuple)): return ', '.join(str(j(x)) if not isinstance(x,dict) else str(x.get('name') or x) for x in v)
    if isinstance(v,dict): return ', '.join(f'{k}: {j(x)}' for k,x in v.items() if x not in(None,[],{}))
    return str(v)
place={'wild':'Wild & Bosses','hidden':'Hidden'}
def saddle(e):
    s=e.get('saddle')
    if e.get('saddleUnknown'): return 'Not known'
    if not s: return None
    if s.get('tekgram'): return 'Tekgram'
    return ', '.join(f'{k} (level {v})' if v else k for k,v in (s.get('levels') or {}).items()) or j(s.get('items'))
names=sorted(d,key=str.lower)
stat=['health','stamina','oxygen','food','weight','melee']
s0=d['Rex']['baseStats']; keys=list(s0)
cre=[]; 
for n in names:
    e=d[n]; bs=e.get('baseStats') or {}
    cre.append([n,place.get(e['obtain'],'Vault'),j(e.get('diet')),j(e.get('temperament')),j(e.get('tamingMethod')),j(e.get('preferredKibble')) or j(e.get('favoriteFood')),j(e.get('rideable')),saddle(e),j(e.get('movement')),*[bs.get(k) if isinstance(bs.get(k),(int,float)) else None for k in keys],j(e.get('attackTypes')),j(e.get('specialAbilities')),j(e.get('spawnMaps')),j(e.get('variantNotes'))])
ch=['Creature','Where it shows','Diet','Temperament','Taming','Best taming food','Rideable','Saddle','Moves','%s']
ch=ch[:-1]+['Base '+re.sub(r'([A-Z])',r' \1',k).lower() for k in keys]+['Attacks','Special abilities','Maps','What the mod changes']
# sources
SRC={'ASB':'ARK Smart Breeding','wiki':'ark.wiki.gg','dv':'ark.wiki.gg game data','page':'ark.wiki.gg page','ASB+wiki':'ARK Smart Breeding + ark.wiki.gg'}
def src(x):
    if not x: return None
    if isinstance(x,str): return SRC.get(x,x)
    return ' + '.join(dict.fromkeys(SRC.get(i,i) for i in x))
LEFT=['dossierText','habitat','rarity','sizeClass','primaryRole','secondaryRoles','uniqueMechanics','gatheringEfficiency','packBehavior','territorialBehavior','pvpMeta','maintenanceLevel','resourceInvestment','breedingNotes','tips']
rows=[]
for n in names:
    e=d[n]; a=e.get('audit') or {}
    g=lambda k:a.get(k) or {}
    st=src(g('numbers').get('sources')); hasnum=any(isinstance(v,(int,float)) for v in (e.get('baseStats') or {}).values())
    fa=src(g('facts').get('sources')); same=g('fill').get('sameAsNormal'); same=same if isinstance(same,str) else (n if same else None)
    author=[t for k,t in(('modPage','mod page'),('modDocs',"author's docs"),('saddleSheet',"author's saddle list"),('discord',"author's Discord notes")) if k in a]
    cas=g('casper').get('fields')
    un=[k for k in LEFT if e.get(k) not in(None,'',[],{})]
    rows.append([n,place.get(e['obtain'],'Vault'),('No source' if st in(None,'none') else st) if hasnum else 'No stats published',fa or ('Same as '+same if same else ', '.join(author) or 'No source'),src(g('maps').get('source')) or 'No source',same,', '.join(author) or None,j(cas),j(g('numbers').get('disputes')),', '.join(un) or None,max([v.get('checkedAt') for v in a.values() if isinstance(v,dict) and v.get('checkedAt')] or [None],key=lambda x:x or '')])
# unknowns from the list
U=[];h1=h2=None
for line in open(R+'/.claude/plans/find-out-later.md'):
    line=line.rstrip()
    if line.startswith('# '): h1=line[2:]
    elif line.startswith('## '): h2=re.sub(r' \(\d+\)$','',line[3:])
    elif h1=='Creature info to find out later' and re.match(r'\d+\. ',line): U.append(['Question to answer',None,re.sub(r'^\d+\. |\*\*','',line),None])
    elif line.startswith('- ') and h1!='Assumed, worth a glance':
        t=line[2:]; m=re.match(r'\*\*(.+?)\*\* \(\d+\): (.*)',t); grp,t=(m.group(1),m.group(2)) if m else (None,t)
        for x in t.split(', '): U.append([h2,grp,x,h1])
U=[[u[0],(f'{u[1]}: ' if u[1] else '')+u[2],u[3] or 'Check in-game',None] for u in U]
rules=[l for l in json.load(open(R+'/scripts/bible/rules.json'))]
rulings=json.load(open(R+'/scripts/bible/rulings.json'))
log=[x.split('|',3) for x in subprocess.run(['git','-C',R,'log','--format=%h|%ad|%s','--date=format:%Y-%m-%d %H:%M','--','data/species.json'],capture_output=True,text=True).stdout.strip().split('\n')]
# start sheet
ws=wb.active; ws.title='Start here'; ws.sheet_view.showGridLines=False
nC,nS,nU=len(cre)+1,len(rows)+1,len(U)+1
cl=[[b['name'],c['part'],c['claim'],c['source'],None,None] for b in dos.values() for c in b['claims']]
ap=json.load(open(R+'/scripts/bible/approvals.json'))
GR=lambda b:None if not b else 'The Island' if b<=6 else 'Rest of the vault' if b<=12 else 'Variants' if b<=15 else 'Wild & Bosses'
dr=[[n,GR(dos[n]['batch']) if n in dos else None,('Approved' if n in ap else 'Draft, waiting for you') if n in dos else 'Not started',' · '.join(x for x in (dos[n]['diet'],dos[n]['temperament'],dos[n]['taming']) if x and x!='None') if n in dos else None,dos[n]['wild'] if n in dos else None,dos[n]['domesticated'] if n in dos else None,*ap.get(n,[None,None])] for n in names if d[n]['obtain']!='hidden']
dr.sort(key=lambda r:(dos[r[0]]['batch'] if r[0] in dos else 99,r[0].lower()))
order={'The Island':0,'Rest of the vault':1,'Variants':2,'Wild & Bosses':3,None:4}
dr.sort(key=lambda r:(order[r[1]],r[0].lower()))
nD,nK=len(dr)+1,len(cl)+1
T=[('TekOS creature bible',None),(f'Built from data/species.json, commit {log[0][0]} ({log[0][1]}). It is a copy: changing a cell here does not change the site.',None),(None,None),
('The count',None),
('Creatures in the database',f"=COUNTA(Creatures!A2:A{nC})"),('In the vault',f'=COUNTIF(Creatures!B2:B{nC},"Vault")'),('Wild & Bosses',f'=COUNTIF(Creatures!B2:B{nC},"Wild & Bosses")'),('Hidden from the site',f'=COUNTIF(Creatures!B2:B{nC},"Hidden")'),
(None,None),('What is not solid yet',None),
('Creatures with no stats published',f'=COUNTIF(Sources!C2:C{nS},"No stats published")'),('Creatures with stats but no recorded source',f'=COUNTIF(Sources!C2:C{nS},"No source")'),('Creatures whose basic facts have no recorded source',f'=COUNTIF(Sources!D2:D{nS},"No source")'),('Creatures whose maps have no recorded source',f'=COUNTIF(Sources!E2:E{nS},"No source")'),('Creatures still holding old text nobody has checked',f'=COUNTIF(Sources!J2:J{nS},"?*")'),('Gaps on the find-out-later list',f'=COUNTA(Unknowns!B2:B{nU})'),
(None,None),('Dossiers',None),('Drafts waiting for you',f'=COUNTIF(Dossiers!C2:C{nD},"Draft*")'),('Approved by you',f'=COUNTIF(Dossiers!G2:G{nD},"OK")'),('Not started',f'=COUNTIF(Dossiers!C2:C{nD},"Not started")'),('Claims in the drafts',f"=COUNTA('Dossier claims'!C2:C{nK})"),('Claims with no source',f"=COUNTA('Dossier claims'!C2:C{nK})-COUNTA('Dossier claims'!D2:D{nK})"),
(None,None),('How to catch me',None),
('Making things up: find the creature on Sources or the line on Dossier claims. No source there means do not trust it.',None),('Doing too much: check what I did against Rules and Your rulings. If it is on neither, I should have asked.',None),('Quiet changes: every change to the data is on Change log. Totals above should only move when a change there explains it.',None),('Yellow cells are yours. Pick OK or Fix on Dossiers, and Right or Wrong on Dossier claims. For example: Fix, "Argys do not live there on Island".',None)]
for a,b in T: ws.append([a,b])
sec={'The count','What is not solid yet','Dossiers','How to catch me'}
for r in ws.iter_rows(min_row=1,max_row=len(T)):
    a,b=r[0],r[1]; a.font=Font(name=F,size=16 if a.row==1 else 11 if a.value in sec else 10,bold=a.row==1 or a.value in sec); a.alignment=Alignment(wrap_text=True,vertical='top'); b.font=Font(name=F,size=10,bold=True); b.number_format='#,##0'; b.alignment=Alignment(horizontal='right',vertical='top')
    if a.value and len(a.value)>78: ws.row_dimensions[a.row].height=28
    if a.value in sec:
        for c in r[:2]: c.border=Border(bottom=Side(style='medium',color='12343B'))
ws.column_dimensions['A'].width=88; ws.column_dimensions['B'].width=12; ws.page_setup.fitToWidth=1; ws.page_setup.fitToHeight=0; ws.sheet_properties.pageSetUpPr.fitToPage=True
sheet('Rules',['Rule','What it covers','Where it came from'],rules,[80,22,34])
sheet('Your rulings',['Date','You decided','About'],rulings,[13,90,24])
x=sheet('Dossiers',['Creature','Group','Status','Diet, temperament, taming','Wild','Domesticated','Your call','Your notes'],dr,[24,17,22,34,70,70,12,36],(7,8))
dv=DataValidation(type='list',formula1='"OK,Fix"',allow_blank=True); x.add_data_validation(dv); dv.add(f'G2:G{nD}')
x=sheet('Dossier claims',['Creature','Section','What the dossier says','Source','Your check','Your notes'],cl,[20,15,64,58,12,36],(5,6))
dv=DataValidation(type='list',formula1='"Right,Wrong"',allow_blank=True); x.add_data_validation(dv); dv.add(f'E2:E{nK}')
sheet('Creatures',ch,cre,[26,15,14,18,14,24,10,30,12]+[10]*len(keys)+[36,44,44,60])
x=sheet('Sources',['Creature','Where it shows','Stats from','Basic facts from','Maps from','Copied from the normal version of','Mod author source','Fields you answered','Sources disagreed on','Old text, never checked','Last checked'],rows,[26,15,26,30,36,20,26,24,34,40,13])
for col,val in(('C','No stats published'),('C','No source'),('D','No source'),('E','No source')): x.conditional_formatting.add(f'{col}2:{col}{nS}',FormulaRule(formula=[f'{col}2="{val}"'],fill=PatternFill('solid',bgColor='F8CBAD')))
sheet('Unknowns',['What is missing','Creature or question','Group','Answer (yours)'],U,[34,70,28,50],(4,))
sheet('Change log',['Commit','When','What changed'],log,[12,18,100])
wb.save(OUT); print({k:wb[k].max_row-1 for k in wb.sheetnames})
