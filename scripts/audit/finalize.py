import json,re
db=json.load(open('/tmp/ref/tekos-db.json'))
r1={r['name']:r for r in json.load(open('/tmp/ref/tameable.json'))}
r2=json.load(open('/tmp/ref/tameable2.json'))
OTHER={  # ownable by other means — evidence checked on wiki pages this session
 'Rhyniognatha':'claimed/birthed babies (wiki)','Gigantoraptor':'claimed babies (wiki)','Reaper':'birthed from impregnation (wiki)',
 'Elderclaw':'obtained after defeating a wild one (wiki)','Gigadesmodus':'boss reward egg (wiki)','Drathorak':'boss reward (wiki infobox yes)',
 'SIR-5rM8':'built (wiki)','Exo-mek':'crafted (wiki)','Enforcer':'crafted (wiki)','Scout':'crafted (wiki)',
 'Solwyn':'evolution (wiki infobox comment)','Malwyn':'evolution (wiki infobox comment)','Thrall':'reward from raiding (wiki)',
 'Fire Wyvern':'egg-raised (wiki Wyvern)','Lightning Wyvern':'egg-raised (wiki Wyvern)','Poison Wyvern':'egg-raised (wiki Wyvern)','Ice Wyvern':'egg-raised (wiki Wyvern)',
 'Magmasaur':'egg-raised (wiki)','Rock Drake':'egg-raised (wiki)','Deinonychus':'egg-raised (wiki)',
 'S-Fire Wyvern':'egg-raised (base page + S-Dino mod)','S-Ice Wyvern':'egg-raised (base + mod)','S-Lightning Wyvern':'egg-raised (base + mod)',
 'S-Poison Wyvern':'egg-raised (base + mod)','S-Rock Drake':'egg-raised (base + mod)','S-Deinonychus':'egg-raised (base + mod)',
 'S-Rhyniognatha':'claimed babies (base + mod)','S-Magmasaur':'egg-raised (base + mod)','S-Desmodus':'egg-raised (base + mod)',
 'Crystal Wyvern Ember':'egg-raised (wiki Crystal Wyvern)','Crystal Wyvern Tropical':'egg-raised (wiki Crystal Wyvern)','Crystal Wyvern Blood':'egg-raised (wiki Crystal Wyvern)',
}
BASKET=['Coelacanth','Piranha','Sabertooth Salmon','Trilobite','Leech','Tiktaalik','Aberrant Coelacanth','Aberrant Piranha','Aberrant Salmon','Aberrant Trilobite','X-Sabertooth Salmon']
WILD_EVIDENCE={'Corrupted Master Controller':'wiki group Bosses','Crystal Wyvern Queen':'wiki group Bosses','Fenrisulfr':'wiki tameable No (boss)',
 'Rockwell Prime':'wiki group Bosses','Moeder':'wiki group Bosses','Erymanthian and Kalydonios':'wiki tameable No (boss)',
 'Spirit Direwolf':'wiki Spirit Direwolf & Spirit Dire Bear: tameable No (miniboss)','Spirit Dire Bear':'wiki Spirit Direwolf & Spirit Dire Bear: tameable No (miniboss)',
 'Jug Bug':'wiki: cannot be tamed','GachaClaus':'wiki: only via forcetame','Super Turkey':'wiki group Event/Bosses',
 'Lightning Deathworm':'Lightning family = Astraeos corrupted-style (Casper)','Lightning Fire Wyvern':'Lightning family (Casper)'}
TAME_FAMILY={'Spring Drakeling':'Drakeling variant (wiki Drakeling eggs)','Winter Drakeling':'Drakeling variant','Autumn Drakeling':'Drakeling variant','Drakeling':'wiki infobox yes'}
ASK=['Forest Titan','Polar Bear','Parakeet Fish School','Scrap Golem','Chalk Golem','Ice Golem','Brain Slug','Giant Tortoise','Glowbug',
 'Skeletal Brontosaurus','Skeletal Carnotaurus','Skeletal Raptor','Skeletal Rex','Skeletal Stegosaurus','Skeletal Triceratops',
 'Bone Fire Wyvern','Gargoyle','Macro-Summoner','Experimental Giganotosaurus','X-Spinosaurus']
out={}
for n in db:
    if n in OTHER: out[n]={'status':'other','evidence':OTHER[n]}
    elif n in BASKET: out[n]={'status':'basket','evidence':'Fish Basket (wiki) — vault per Casper'}
    elif n in TAME_FAMILY: out[n]={'status':'tame','evidence':TAME_FAMILY[n]}
    elif n in WILD_EVIDENCE: out[n]={'status':'wild','evidence':WILD_EVIDENCE[n]}
    elif n in ASK: out[n]={'status':'ask','evidence':'no source settles it'}
    elif n.startswith('Aberrant ') and r2.get(n,[None])[0] is None:
        out[n]={'status':'tame','evidence':'Aberrant variant of a tameable base (wiki Aberrant Creatures + base page)'}
    else:
        v,why=r2.get(n,(None,''))
        if v in ('tameable',): out[n]={'status':'tame','evidence':why}
        elif v=='egg-raised': out[n]={'status':'other','evidence':why}
        elif v=='not tameable': out[n]={'status':'wild','evidence':why}
        else: out[n]={'status':'ask','evidence':'no source'}
json.dump(out,open('/home/claude/tekos/.claude/audit/tameable.json','w'),indent=1,ensure_ascii=False)
import collections; print(collections.Counter(v['status'] for v in out.values()))
print('ASK:',[n for n,v in out.items() if v['status']=='ask'])
dbt={n:not re.search(r'cannot be tamed|mission only|boss reward',db[n]['tamingMethod'],re.I) for n in db}
flip=[(n,v['status']) for n,v in out.items() if v['status']!='ask' and (v['status']!='wild')!=dbt[n]]
print('changes vs DB:',len(flip)); print(flip)
