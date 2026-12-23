# Four taming fixes Casper OK'd 2026-12-23. Runs AFTER wikily_2026_12_23.py.
import json
R='/home/claude/tekos/'; d=json.load(open(R+'data/species.json'))
def up(n,src,**k): d[n].update(k); d[n].setdefault('audit',{})['taming']={'checkedAt':'2026-12-23','source':src,'casper':'OK'}
for n in('Araneo','Aberrant Araneo'): up(n,'ARK Smart Breeding ASA file + wiki + May 2026 rework coverage',tamingMethod='Knockout',tamingType='Knock it out, then feed it.',preferredKibble='Superior Kibble',favoriteFood='Superior Kibble',tamingNotes='Spoiled Meat also works.')
up('S-Deinonychus',"the mod's own file (same as the normal one) + mod change log",tamingMethod='Special',tamingType='Steal a fertilized egg from a nest, then hatch and raise it.',preferredKibble=None,favoriteFood='Raw Meat',tamingNotes="Can't be knocked out and tamed. Hatch it from an egg, like the normal Deinonychus.")
up('Scrap Golem','ARK patch notes v59.4 + Steam store page',tamingMethod='Mission Reward',tamingType='Rare reward for beating the Club ARK mission Mad Mark on Alpha.',tamingNotes="Rare reward for beating the Club ARK mission Mad Mark on Alpha. Needs Bob's Tall Tales.",obtain='other',obtainNote='Mad Mark mission reward (patch notes v59.4)')
# the old description claimed darts work: only those false lines are taken out
t=d['S-Deinonychus']['dossierText']
for a,b in((", but the most significant change is its nature. Unlike the wild originals, which can only be propagated by stealing their eggs, this variant can be rendered unconscious and tamed through conventional means. The accessibility of the S-Deinonychus is its greatest asset. Being a knockout tame makes it far easier to acquire for tribes on any map, and its ability",". Like the wild originals, it can only be had by stealing an egg and raising the young. Its ability"),("While it does not receive the bonus levels from taming effectiveness—a curious balancing act of this world's strange mechanics—its widespread availability","Its widespread availability"),("breedability make it","breedability make it")):
    assert a in t,a[:40]; t=t.replace(a,b)
d['S-Deinonychus'].update(dossierText=t,specialRequirements='Must steal eggs from nests')
for n in('Brontosaurus','Carnotaurus','Raptor','Rex','Stegosaurus','Triceratops'): up('Skeletal '+n,'Casper 2026-12-22',tamingMethod='Fear Evolved event')
json.dump(d,open(R+'data/species.json','w'),indent=1,ensure_ascii=False)
