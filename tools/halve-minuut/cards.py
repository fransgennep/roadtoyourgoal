import random,json,collections
R={'a':{"Willem Alexander's broer Constantijn":"Prins Constantijn","Rico Kwadraat":"Enzo Knol","Ali B":"Typhoon","Marco Borsato":"Thomas Acda","Mona Keijzer":"Angela Merkel","Matthijs van Nieuwkerk":"Eva Jinek","Bram Moszkowicz":"Jack van Gelder","Peter R. de Vries":"Wendy van Dijk","Claude":"Douwe Bob"},
'b':{"Kaag":"Loosdrechtse Plassen","Marktplaats":"Vondelpark","Amsterdam Arena":"Johan Cruijff Arena","Disneyland Parijs":"Disneyland"},
'c':{"Hotel Rwanda":"Even tot hier","The Voice of Holland":"X Factor","Zondag met Lubach":"De Avondshow","Hamilton":"Les Misérables"},
'd':{"Marktplaats-koopje":"Marktplaats","Garlic press":"Knoflookpers","Stanley Cup":"Stanley-beker","Hugo":"Espresso Martini","Hema-worst":"HEMA-worst","Barbiepop":"Kleurplaat","Philips":"Douwe Egberts","Stofzuiger":"Dweil","Champagne":"Prosecco"},
'e':{"Freekick":"Vrije trap","Brandweerman":"Dierenarts","Bridge":"Domino","Sinterklaasavond":"Pakjesavond"}}
# Af en toe iets uit Nijmegen, Wijchen en Gennep: hoogstens één per kaartje.
LOCAL={'a':{"Thomas Acda":"Karel de Grote","Wibi Soerjadi":"Frank Boeijen"},
'b':{"Zürich":"Stevenstoren","Kaapverdië":"Waalbrug","Durbuy":"Goffertpark","Cinque Terre":"Keizer Karelplein","Gerlos":"Berendonck","Faeröer":"Kasteel Wijchen","Cappadocië":"Genneperhuis","Petra":"Mookerplas","Serengeti":"De Niers"},
'd':{"Hacky sack":"Page-toiletpapier"},
'e':{"Karten":"NEC","Backgammon":"Nijmeegse Vierdaagse","Aziatische hoornaar":"Via Gladiola","Fileleed":"Zevenheuvelenloop"}}
r=random.Random(2027);L={}
for k in 'abcde':
    w=[x.strip() for l in open(k+'.txt') for x in l.strip().split('|')]
    for o,n in R[k].items(): assert o in w,o; w[w.index(o)]=n
    for o,n in LOCAL.get(k,{}).items(): assert o in w,o; w[w.index(o)]=n
    r.shuffle(w); L[k]=w
al=[x.lower() for w in L.values() for x in w]; assert len(set(al))==1000,[x for x,n in collections.Counter(al).items() if n>1]
local={n for x in LOCAL.values() for n in x.values()}
def clash(c):
    if len(local&set(c))>1: return True
    s=[set(t for t in x.lower().replace('-',' ').split() if len(t)>3) for x in c]
    return any(s[i]&s[j] for i in range(5) for j in range(i)) or any(a!=b and a.lower() in b.lower() for a in c for b in c)
get=lambda i:[L[k][i] for k in 'abcde']
for _ in range(9):
    bad=[i for i in range(200) if clash(get(i))]
    if not bad: break
    for i in bad: j=(i+37)%200; L['d'][i],L['d'][j]=L['d'][j],L['d'][i]; L['e'][i],L['e'][j]=L['e'][j],L['e'][i]
assert not bad
cards=[]
for i in range(200): c=get(i); r.shuffle(c); cards.append(c)
if __name__=='__main__':
    for i,c in enumerate(cards):
        if local&set(c): print(i,c)
