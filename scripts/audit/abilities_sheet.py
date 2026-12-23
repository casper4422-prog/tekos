import json
from openpyxl import Workbook
from openpyxl.styles import PatternFill,Alignment,Font
from openpyxl.worksheet.datavalidation import DataValidation
d=json.load(open('/home/claude/tekos/data/species.json'))
MOD='Once tamed:'
wb=Workbook(); wb.remove(wb.active); sets={'Regular':[],'Variants':[],'Wild and bosses':[]}
for n,e in sorted(d.items(),key=lambda x:x[0].lower()):
    if e['obtain']=='hidden': continue
    like=(e.get('audit',{}).get('fill') or {}).get('sameAsNormal')
    a=list(dict.fromkeys(e.get('attackTypes') or [])); p=[x for x in dict.fromkeys(e.get('specialAbilities') or []) if x not in a]
    p+=[x for x in e.get('variantNotes') or []]
    src=(f'Copied from {like}' if like else 'Its own wiki page') if (e.get('attackTypes') or e.get('specialAbilities')) else 'Nothing found yet'
    if e.get('variantNotes'): src=(src+' + ' if 'Nothing' not in src else '')+'mod page'
    if n=='S-Titanoscorpius': src='Mod page'
    if n.startswith('Thrall '): src='Shared Thrall page'
    t='Wild and bosses' if e['obtain']=='wild' else 'Variants' if n.startswith(('S-','X-','R-','Aberrant ','Tek ','Skeletal ','Zombie ')) and n!='Tek Stryder' else 'Regular'
    sets[t].append([n,', '.join(a) or None,', '.join(p) or None,None,None,src])
g=PatternFill('solid',fgColor='F3F3F3'); w=Alignment(wrap_text=True,vertical='top')
for t,rows in sets.items():
    s=wb.create_sheet(t); s.append(['Creature','Attacks and moves','Passives and extras','Your check','Your notes','Where it came from'])
    for r in rows: s.append(r)
    for c in s[1]: c.fill=g; c.font=Font(bold=True)
    for r in s.iter_rows(min_row=2):
        for c in r: c.alignment=w
    for c,x in zip('ABCDEF',(20,34,40,16,30,28)): s.column_dimensions[c].width=x
    v=DataValidation(type='list',formula1='"Right,Something wrong,Something missing"',allow_blank=True); s.add_data_validation(v); v.add(f'D2:D{len(rows)+1}')
    s.freeze_panes='B2'; s.auto_filter.ref=f'A1:F{len(rows)+1}'
    print(t,len(rows),'blank',sum(not r[1] and not r[2] for r in rows))
wb.save('/tmp/work/abilities.xlsx')
for r in sets['Regular'][60:64]+sets['Variants'][150:153]: print(r)
