"""
Builds the big answer banks for MINED from Wikidata.

    python tools/build_banks.py                 # build everything
    python tools/build_banks.py dogs foot-*     # build only these (wildcards ok)
    python tools/build_banks.py --probe dogs    # just show what a query finds
    python tools/build_banks.py --cached        # rebuild from saved downloads, no internet

HOW IT WORKS

A *base* is one list of things from Wikidata: every dog breed, every band,
every country... Each item comes with its English name, other names people
use for it, and its fame: how many language editions of Wikipedia have a page
about it ("sitelinks"). Everyone knows things with 100+; obscure ones have 1-5.

From the bases we make three kinds of bank:

  EXTEND    adds answers to a handwritten prompt in js/prompts/*.js. The
            handwritten answers always win; new ones get a tier from their
            fame, calibrated on the handwritten tiers, and never go in Coal.
  VARIANTS  new prompts made by filtering a base with extra Wikidata facts:
            "Name a footballer who has played for Liverpool".
  LETTERS   new prompts made by filtering a base on the name itself:
            "Name a dog breed starting with B", "Name a country with Z in it".

Variant and letter prompts have no handwritten answers. Their tiers come from
fame within the prompt: the most famous few percent are Coal, the long tail
is Diamond. Prompts with too few answers are skipped.

Banks go to js/banks/<id>.js and js/banks/index.js lists them. The game loads
a bank only when its prompt comes up. Downloads are saved in tools/cache/ so
the banks can be rebuilt without asking Wikidata again.

Queries go to QLever (University of Freiburg), a fast copy of Wikidata that
keeps working when Wikidata's own query service is down. Players never talk to
either: the game only reads the files this script writes.
"""
import fnmatch, json, math, os, re, sys, time, unicodedata, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'js', 'banks')
CACHE = os.path.join(ROOT, 'tools', 'cache')
ENDPOINT = 'https://qlever.cs.uni-freiburg.de/api/wikidata'
AGENT = 'MINED-bank-builder/1.0 (hobby quiz game; python urllib)'
PREFIXES = '''PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
'''
# Note: wdt:P54 only gives a player's *current* club (Wikidata's "best" value).
# p:P54/ps:P54 gives every club they ever played for. Use the long form
# whenever the past matters.
MIN_ANSWERS = 40         # fewer than this and an open-ended prompt is too narrow
MIN_ANSWERS_CLOSED = 6   # for complete lists like countries, a handful is fine

# ---------------------------------------------------------------------------
# BASES: id -> (Wikidata pattern for ?item, minimum sitelinks, closed list?)
# The minimum keeps out junk and keeps files small: raise it if a bank is huge.
# "Closed" lists are complete sets (countries, US states): small is fine there.
BASES = {
    # Pop culture
    'bands': ('?item wdt:P31/wdt:P279* wd:Q215380 .', 4, False),
    'pokemon': ('?item wdt:P31/wdt:P279* wd:Q3966183 .', 1, True),
    'disney': ('?item wdt:P31 ?f ; wdt:P272 ?co . VALUES ?f { wd:Q11424 wd:Q202866 wd:Q29168811 } '
               'VALUES ?co { wd:Q191224 wd:Q127552 wd:Q1047410 wd:Q7414 }', 3, False),
    'superheroes': ('{ ?item wdt:P31 wd:Q188784 } UNION { ?item wdt:P106 wd:Q188784 }', 3, False),
    'harrypotter': ('{ ?item wdt:P1441 ?w } UNION { ?item wdt:P1080 ?w } VALUES ?w { wd:Q8337 wd:Q5410773 }', 1, False),
    'starwars': ('{ ?item wdt:P1080 wd:Q19786052 } UNION { ?item wdt:P31 wd:Q33125444 }', 1, False),
    'videogames': ('?item wdt:P31 wd:Q7058673 .', 4, False),
    'boardgames': ('?item wdt:P31/wdt:P279* wd:Q131436 .', 3, False),
    'cartoons': ('?item wdt:P31 ?t . VALUES ?t { wd:Q581714 wd:Q117467246 }', 6, False),
    'films': ('?item wdt:P31/wdt:P279* wd:Q11424 .', 25, False),
    # People
    'footballers': ('?item p:P106/ps:P106 wd:Q937857 .', 12, False),
    'artists': ('?item wdt:P106 ?o . VALUES ?o { wd:Q1028181 wd:Q1281618 wd:Q483501 }', 8, False),
    'scientists': ('?item wdt:P106 ?o . VALUES ?o { wd:Q901 wd:Q169470 wd:Q593644 wd:Q170790 wd:Q864503 '
                   'wd:Q11063 wd:Q205375 wd:Q2374149 wd:Q520549 }', 15, False),
    'explorers': ('?item wdt:P106 wd:Q11900058 .', 6, False),
    'gods': ('?item wdt:P31/wdt:P279* wd:Q178885 .', 3, False),
    'creatures': ('?item wdt:P31/wdt:P279* wd:Q2239243 .', 3, False),
    # Animals & nature
    'dogs': ('?item wdt:P31 wd:Q39367 .', 2, False),
    'cats': ('?item wdt:P31 wd:Q43577 .', 2, False),
    'birds': ('?item wdt:P105 wd:Q7432 ; wdt:P171+ wd:Q5113 .', 12, False),
    'fish': ('?item wdt:P105 wd:Q7432 . { ?item wdt:P171+ wd:Q127282 } UNION { ?item wdt:P171+ wd:Q25371 }', 12, False),
    'insects': ('?item wdt:P105 wd:Q7432 ; wdt:P171+ wd:Q1390 .', 15, False),
    'dinosaurs': ('?item wdt:P105 wd:Q34740 ; wdt:P171+ wd:Q430 .', 3, False),
    'gems': ('{ ?item wdt:P31 wd:Q12089225 } UNION { ?item wdt:P31/wdt:P279* wd:Q83437 } UNION { ?item wdt:P279+ wd:Q83437 }', 6, False),
    # Places
    'countries': ('?item wdt:P31 wd:Q3624078 . MINUS { ?item wdt:P576 ?end }', 30, True),
    'states': ('?item wdt:P31 wd:Q35657 .', 1, True),
    'cities': ('?item wdt:P31 ?t . VALUES ?t { wd:Q515 wd:Q1549591 wd:Q1637706 wd:Q200250 } '
               'MINUS { ?c wdt:P36 ?item . ?c wdt:P31 wd:Q3624078 }', 25, False),
    # Every city, capitals included (the one above leaves capitals out for its prompt).
    'allcities': ('?item wdt:P31/wdt:P279* wd:Q515 .', 25, False),
    'islands': ('?item wdt:P31 wd:Q23442 .', 8, False),
    'rivers': ('?item wdt:P31 wd:Q4022 .', 10, False),
    'mountains': ('?item wdt:P31 ?t . VALUES ?t { wd:Q8502 wd:Q46831 }', 8, False),
    # Science
    'space': ('?item wdt:P31 ?t . VALUES ?t { wd:Q523 wd:Q318 wd:Q44559 wd:Q8928 wd:Q2537 wd:Q3863 wd:Q634 '
              'wd:Q3559 wd:Q1022867 wd:Q3504248 }', 8, False),
    # Sport
    'sports': ('?item wdt:P31 ?t . VALUES ?t { wd:Q31629 wd:Q349 }', 5, False),
    'clubs': ('?item wdt:P31 wd:Q476028 .', 10, False),
    'martialarts': ('{ ?item wdt:P31/wdt:P279* wd:Q11417 } UNION { ?item wdt:P279+ wd:Q11417 }', 3, False),
    # Everyday
    'carbrands': ('?item wdt:P31 ?t . VALUES ?t { wd:Q786820 wd:Q936518 }', 5, False),
    'instruments': ('?item wdt:P279+ wd:Q34379 .', 5, False),
    'languages': ('?item wdt:P31 ?t . VALUES ?t { wd:Q34770 wd:Q1288568 }', 12, False),
    'colours': ('?item wdt:P31 wd:Q1075 .', 3, False),
    'jobs': ('?item wdt:P31 ?t . VALUES ?t { wd:Q28640 wd:Q12737077 }', 12, False),
    'clothing': ('{ ?item wdt:P31/wdt:P279* wd:Q11460 } UNION { ?item wdt:P279+ wd:Q11460 }', 8, False),
    # Food
    'cheese': ('{ ?item wdt:P31/wdt:P279* wd:Q10943 } UNION { ?item wdt:P279+ wd:Q10943 }', 3, False),
    'pasta': ('{ ?item wdt:P31/wdt:P279* wd:Q178 } UNION { ?item wdt:P279+ wd:Q178 }', 2, False),
    'bread': ('{ ?item wdt:P31/wdt:P279* wd:Q7802 } UNION { ?item wdt:P279+ wd:Q7802 }', 3, False),
    'desserts': ('{ ?item wdt:P31/wdt:P279* wd:Q182940 } UNION { ?item wdt:P279+ wd:Q182940 }', 4, False),
    'spices': ('{ ?item wdt:P31 ?t } UNION { ?item wdt:P279 ?t } VALUES ?t { wd:Q42527 wd:Q207123 wd:Q3314483 }', 4, False),
    'softdrinks': ('{ ?item wdt:P31/wdt:P279* wd:Q147538 } UNION { ?item wdt:P31 wd:Q114392939 ; wdt:P279+ wd:Q147538 }', 3, False),
    'fastfood': ('?item wdt:P31 ?t . VALUES ?t { wd:Q1751429 wd:Q18534 }', 4, False),
    'sauces': ('{ ?item wdt:P279 ?t } UNION { ?item wdt:P279/wdt:P279 ?t } UNION { ?item wdt:P31 ?t } '
               'VALUES ?t { wd:Q178359 wd:Q2596997 wd:Q3596097 }', 4, False),
}

# ---------------------------------------------------------------------------
# EXTEND: (bank id, base, exact handwritten prompt, extra filter or '')
EXTEND = [
    ('bands', 'bands', 'Name a band or music group', ''),
    ('pokemon', 'pokemon', 'Name a Pokemon', ''),
    ('disney', 'disney', 'Name a Disney or Pixar film', ''),
    ('superheroes', 'superheroes', 'Name a superhero', ''),
    ('harrypotter', 'harrypotter', 'Name a Harry Potter character', ''),
    ('starwars', 'starwars', 'Name a Star Wars character', ''),
    ('videogames', 'videogames', 'Name a video game series', ''),
    ('boardgames', 'boardgames', 'Name a board game', ''),
    ('cartoons', 'cartoons', 'Name an animated TV show', ''),
    ('footballers', 'footballers', 'Name a famous footballer (soccer player), past or present', ''),
    ('artists', 'artists', 'Name a famous artist or painter', ''),
    ('scientists', 'scientists', 'Name a famous scientist or inventor', ''),
    ('explorers', 'explorers', 'Name a famous explorer', ''),
    ('gods', 'gods', 'Name a god or goddess from mythology', ''),
    ('creatures', 'creatures', 'Name a mythical creature', ''),
    ('dogs', 'dogs', 'Name a dog breed', ''),
    ('cats', 'cats', 'Name a cat breed', ''),
    ('birds', 'birds', 'Name a bird', ''),
    ('fish', 'fish', 'Name a fish', ''),
    ('insects', 'insects', 'Name an insect', ''),
    ('dinosaurs', 'dinosaurs', 'Name a dinosaur or prehistoric animal', ''),
    ('gems', 'gems', 'Name a gemstone or crystal', ''),
    ('countries-europe', 'countries', 'Name a country in Europe', '?item wdt:P30 wd:Q46 .'),
    ('countries-africa', 'countries', 'Name a country in Africa', '?item wdt:P30 wd:Q15 .'),
    ('countries-asia', 'countries', 'Name a country in Asia', '?item wdt:P30 wd:Q48 .'),
    ('countries-americas', 'countries', 'Name a country in North or South America', '?item wdt:P30 ?c . VALUES ?c { wd:Q49 wd:Q18 }'),
    ('states', 'states', 'Name a US state', ''),
    ('cities', 'cities', 'Name a city in the world that is NOT a capital', ''),
    ('islands', 'islands', 'Name an island', ''),
    ('rivers', 'rivers', 'Name a river', ''),
    ('mountains', 'mountains', 'Name a mountain or mountain range', ''),
    ('space', 'space', 'Name something in space', ''),
    ('sports', 'sports', 'Name a sport', ''),
    ('clubs', 'clubs', 'Name a football (soccer) club', ''),
    ('martialarts', 'martialarts', 'Name a martial art or combat sport', ''),
    ('carbrands', 'carbrands', 'Name a car brand', ''),
    ('instruments', 'instruments', 'Name a musical instrument', ''),
    ('languages', 'languages', 'Name a language', ''),
    ('colours', 'colours', 'Name a colour', ''),
    ('jobs', 'jobs', 'Name a job', ''),
    ('clothing', 'clothing', 'Name an item of clothing', ''),
    ('cheese', 'cheese', 'Name a type of cheese', ''),
    ('pasta', 'pasta', 'Name a type of pasta', ''),
    ('bread', 'bread', 'Name a type of bread', ''),
    ('desserts', 'desserts', 'Name a dessert', ''),
    ('spices', 'spices', 'Name a herb or spice', ''),
    ('softdrinks', 'softdrinks', 'Name a soft drink or soda brand', ''),
    ('fastfood', 'fastfood', 'Name a fast food chain', ''),
    ('sauces', 'sauces', 'Name a sauce or condiment', ''),
]

# ---------------------------------------------------------------------------
# VARIANTS: (bank id, topic, prompt, base, extra filter, minimum sitelinks or None for the base's)
def a_or_an(word):
    return ('an ' if word[:1].lower() in 'aeiou' else 'a ') + word


def _nat(country, word):  # footballers by the country they play for
    return (f'foot-{word.lower()}', 'Sport', f'Name {a_or_an(word)} footballer, past or present', 'footballers',
            f'{{ ?item p:P1532/ps:P1532 wd:{country} }} UNION {{ ?item wdt:P27 wd:{country} . MINUS {{ ?item wdt:P1532 ?other }} }}', 6)

def _club(club, name):
    return (f'foot-{name.lower().replace(" ", "")}', 'Sport', f'Name a footballer who has played for {name}', 'footballers',
            f'?item p:P54/ps:P54 wd:{club} .', 4)

def _cont(q, name, base, noun, cat, min_sl, idp=None):
    return (f'{idp or base}-{name.lower().replace(" ", "")}', cat, f'Name {noun} in {name}', base,
            f'{{ ?item wdt:P30 wd:{q} }} UNION {{ ?item wdt:P17 ?cc . ?cc wdt:P30 wd:{q} }}', min_sl)

def _taxon(word, qs, min_sl):  # everything below one or more branches of the tree of life
    branches = ' UNION '.join(f'{{ ?item wdt:P171+ wd:{q} }}' for q in qs.split())
    return (f'animals-{word.split()[0]}', 'Animals & Nature', f'Name a {word}', None,
            f'?item wdt:P105 ?rank . VALUES ?rank {{ wd:Q7432 wd:Q34740 wd:Q35409 }} {branches}', min_sl)

VARIANTS = [
    # Footballers
    _club('Q1130849', 'Liverpool'), _club('Q18656', 'Manchester United'), _club('Q9617', 'Arsenal'),
    _club('Q9616', 'Chelsea'), _club('Q8682', 'Real Madrid'), _club('Q7156', 'Barcelona'),
    _club('Q1422', 'Juventus'), _club('Q15789', 'Bayern Munich'),
    _nat('Q155', 'Brazilian'), _nat('Q414', 'Argentine'), _nat('Q21', 'English'), _nat('Q142', 'French'),
    _nat('Q183', 'German'), _nat('Q38', 'Italian'), _nat('Q29', 'Spanish'), _nat('Q55', 'Dutch'),
    _nat('Q45', 'Portuguese'), _nat('Q20', 'Norwegian'),
    ('foot-keepers', 'Sport', 'Name a goalkeeper', 'footballers', '?item wdt:P413 wd:Q201330 .', 8),
    # Pokemon types
    *[(f'pokemon-{t}', 'Pop Culture', f'Name {a_or_an(t.capitalize())}-type Pokemon', 'pokemon', f'?item wdt:P31 wd:{q} .', None)
      for t, q in (('fire', 'Q25930490'), ('water', 'Q25930495'), ('grass', 'Q25930653'), ('psychic', 'Q25930740'),
                   ('dragon', 'Q25930759'), ('ghost', 'Q25930806'), ('electric', 'Q25930719'))],
    ('pokemon-legendary', 'Pop Culture', 'Name a Legendary Pokemon', 'pokemon', '?item wdt:P31 wd:Q2251118 .', None),
    # Football clubs
    ('clubs-spain', 'Sport', 'Name a Spanish football club', 'clubs', '?item wdt:P17 wd:Q29 .', 4),
    ('clubs-italy', 'Sport', 'Name an Italian football club', 'clubs', '?item wdt:P17 wd:Q38 .', 4),
    ('clubs-germany', 'Sport', 'Name a German football club', 'clubs', '?item wdt:P17 wd:Q183 .', 4),
    # Bands
    # "Around in the 70s": formed before the decade ended, and not split up before it began.
    *[(f'bands-{d}s', 'Pop Culture', f'Name a band that was around in the {d}s', 'bands',
       f'?item wdt:P571 ?f . FILTER(YEAR(?f) < 19{d} + 10) '
       f'OPTIONAL {{ ?item wdt:P576 ?e }} FILTER(!BOUND(?e) || YEAR(?e) >= 19{d})', None) for d in (60, 70, 80, 90)],
    ('bands-uk', 'Pop Culture', 'Name a British band', 'bands', '?item wdt:P495 wd:Q145 .', None),
    ('bands-metal', 'Pop Culture', 'Name a heavy metal band', 'bands', '?item wdt:P136/wdt:P279* wd:Q38848 .', None),
    ('bands-punk', 'Pop Culture', 'Name a punk band', 'bands', '?item wdt:P136/wdt:P279* wd:Q3071 .', None),
    ('bands-kpop', 'Pop Culture', 'Name a K-pop group', 'bands', '?item wdt:P136 wd:Q213665 .', 2),
    # Films
    *[(f'films-{d}s', 'Pop Culture', f'Name a film from the {d}s', 'films',
       f'?item wdt:P577 ?r . FILTER(YEAR(?r) >= 19{d} && YEAR(?r) < 19{d} + 10)', None) for d in (70, 80, 90)],
    ('films-horror', 'Pop Culture', 'Name a horror film', 'films', '?item wdt:P136 wd:Q200092 .', 15),
    ('films-animated', 'Pop Culture', 'Name an animated film', None, '?item wdt:P31/wdt:P279* wd:Q202866 .', 15),
    # People
    ('art-impressionist', 'Science & History', 'Name an Impressionist painter', 'artists', '?item wdt:P135 wd:Q40415 .', 3),
    ('sci-physicists', 'Science & History', 'Name a physicist', None, '?item wdt:P106 wd:Q169470 .', 25),
    ('sci-mathematicians', 'Science & History', 'Name a mathematician', None, '?item wdt:P106 wd:Q170790 .', 25),
    # Countries
    ('countries-landlocked', 'Places', 'Name a landlocked country', 'countries', '?item wdt:P31 wd:Q123480 .', None),
    ('countries-island', 'Places', 'Name a country that is an island (or islands)', 'countries', '?item wdt:P31 wd:Q112099 .', None),
    ('countries-spanish', 'Places', 'Name a country where Spanish is an official language', 'countries', '?item wdt:P37 wd:Q1321 . FILTER(?item != wd:Q30)', None),
    ('countries-french', 'Places', 'Name a country where French is an official language', 'countries', '?item wdt:P37 wd:Q150 .', None),
    ('countries-arabic', 'Places', 'Name a country where Arabic is an official language', 'countries', '?item wdt:P37 wd:Q13955 .', None),
    ('countries-small', 'Places', 'Name a country with fewer than 1 million people', 'countries',
     '?item wdt:P1082 ?p . FILTER(?p < 1000000)', None),
    ('countries-big', 'Places', 'Name a country with more than 50 million people', 'countries',
     '?item wdt:P1082 ?p . FILTER(?p > 50000000)', None),
    # Cities, rivers, islands
    _cont('Q46', 'Europe', 'allcities', 'a city', 'Places', 15, 'cities'), _cont('Q48', 'Asia', 'allcities', 'a city', 'Places', 15, 'cities'),
    _cont('Q15', 'Africa', 'allcities', 'a city', 'Places', 12, 'cities'), _cont('Q18', 'South America', 'allcities', 'a city', 'Places', 12, 'cities'),
    ('cities-us', 'Places', 'Name a city in the USA', None,
     '?item wdt:P31/wdt:P279* wd:Q1093829 ; wdt:P17 wd:Q30 ; wdt:P1082 ?pop . FILTER(?pop > 50000)', 10),
    _cont('Q46', 'Europe', 'rivers', 'a river', 'Places', 6), _cont('Q15', 'Africa', 'rivers', 'a river', 'Places', 6),
    _cont('Q46', 'Europe', 'islands', 'an island', 'Places', 6),
    # Space
    ('space-stars', 'Science & History', 'Name a star', None, '?item wdt:P31/wdt:P279* wd:Q523 .', 15),
    ('space-moons', 'Science & History', 'Name a moon in our solar system', None, '?item wdt:P31/wdt:P279* wd:Q2537 .', 3),
    # Animals: everything below one branch of the tree of life
    _taxon('shark', 'Q7372', 6), _taxon('snake', 'Q940396', 8), _taxon('frog or toad', 'Q53636', 10),
    _taxon('whale or dolphin', 'Q160', 4), _taxon('primate (monkeys, apes and relatives)', 'Q7380', 8),
    _taxon('butterfly or moth', 'Q28319', 12), _taxon('bird of prey (eagles, hawks, falcons, owls...)', 'Q21736 Q25370 Q25222', 8),
    _taxon('beetle', 'Q22671', 12),
    # Everyday
    ('cars-german', 'Everyday Stuff', 'Name a German car brand', 'carbrands', '?item wdt:P17 wd:Q183 .', 3),
    ('cheese-french', 'Food & Drink', 'Name a French cheese', 'cheese', '?item wdt:P495 wd:Q142 .', 2),
]

# Prompts most players can't answer (you need to be a fan). They're kept here
# but only built with --niche, e.g. for a future hard mode.
NICHE = ['foot-*', 'footballers-start-*', 'pokemon-*', 'clubs-*', 'bands-metal', 'bands-punk', 'bands-kpop',
         'art-*', 'sci-*', 'space-*', 'animals-butterfly', 'rivers-africa',
         'countries-french', 'countries-arabic', 'countries-small', 'animals-frog', 'animals-beetle']

# Everyday answers that must always count (as Coal) for a new prompt: the
# general words people actually say, which Wikidata files under other names.
SEEDS = {
    'animals-snake': 'cobra; rattlesnake; python; boa constrictor = boa; anaconda; viper; black mamba = mamba; king cobra; '
                     'adder; sea snake; coral snake; grass snake; corn snake; garter snake; tree snake',
    'animals-whale': 'blue whale; orca = killer whale; humpback whale = humpback; dolphin; sperm whale; beluga; narwhal; '
                     'porpoise; bottlenose dolphin; grey whale = gray whale; minke whale; pilot whale',
    'animals-primate': 'monkey; ape; gorilla; chimpanzee = chimp; orangutan; baboon; lemur; capuchin; marmoset; gibbon; '
                       'spider monkey; howler monkey; macaque; mandrill; bonobo; human = humans',
    'animals-bird': 'eagle; hawk; falcon; owl; vulture; kestrel; buzzard; osprey; kite; condor; harrier; sparrowhawk; '
                    'bald eagle; golden eagle; barn owl; peregrine falcon = peregrine',
    'cities-southamerica': 'Rio de Janeiro = Rio',
    'cities-us': 'Los Angeles = LA = L.A.; New York City = New York = NYC; San Francisco = SF; Washington, D.C. = Washington DC = Washington = DC',
    'cars-german': 'Mercedes-Benz = Mercedes = Merc; Volkswagen = VW; BMW; Audi; Porsche; Opel',
    'animals-shark': 'great white shark = great white; hammerhead shark = hammerhead; tiger shark; whale shark; bull shark; '
                     'mako shark = mako; basking shark; megalodon; nurse shark; blue shark',
}

# ---------------------------------------------------------------------------
# LETTERS: (base, how to say one, topic, how many letter prompts to make from it)
# For each base we try "starting with X" for every letter and "with X in its
# name" for the awkward letters, keep the ones with a fun number of answers,
# and pick the best few.
LETTERS = [
    ('countries', 'a country', 'Places', 3),
    ('states', 'a US state', 'Places', 1),
    ('allcities', 'a city', 'Places', 2),
    ('dogs', 'a dog breed', 'Animals & Nature', 1),
    ('bands', 'a band', 'Pop Culture', 2),
    ('footballers', 'a footballer', 'Sport', 2),
    ('films', 'a film', 'Pop Culture', 2),
]
AWKWARD = 'ZXQ'  # "with Z in its name" only for countries: elsewhere it's more puzzle than fun

# ---------------------------------------------------------------------------
# ROTATION 2 (python tools/build_banks.py --rotation 2)
# A second set of prompts: handwritten ones in js/prompts/r2/, banks written to
# js/banks/r2/. Rotation 1 (everything above) stays in the project, untouched;
# index.html says which rotation the game plays.
BASES.update({
    'horses': ('?item wdt:P31 wd:Q1160573 .', 2, False),
    'lakes': ('?item wdt:P31 wd:Q23397 .', 15, False),
    'volcanoes': ('?item wdt:P31/wdt:P279* wd:Q8072 .', 6, False),
    'museums': ('?item wdt:P31 ?t . VALUES ?t { wd:Q33506 wd:Q207694 wd:Q588140 wd:Q1007870 }', 25, False),
    'waterfalls': ('?item wdt:P31 wd:Q34038 .', 4, False),
    'deserts': ('?item wdt:P31 wd:Q8514 .', 4, False),
    'rappers': ('?item wdt:P106 wd:Q2252262 .', 20, False),
    'actors': ('?item wdt:P106 ?o . VALUES ?o { wd:Q33999 wd:Q10800557 wd:Q10798782 }', 45, False),
    'authors': ('?item wdt:P106 ?o . VALUES ?o { wd:Q36180 wd:Q6625963 wd:Q49757 wd:Q214917 }', 45, False),
    'sitcoms': ('?item wdt:P31 wd:Q5398426 ; wdt:P136 wd:Q170238 .', 6, False),
    'tennis': ('?item wdt:P106 wd:Q10833314 .', 15, False),
    'basketball': ('?item wdt:P106 wd:Q3665646 .', 15, False),
    'f1': ('?item wdt:P106 wd:Q10841764 .', 6, False),
    'constellations': ('?item wdt:P31 wd:Q8928 .', 1, True),
    'diseases': ('?item wdt:P31 wd:Q12136 .', 30, False),
    'cocktails': ('{ ?item wdt:P31/wdt:P279* wd:Q134768 } UNION { ?item wdt:P279+ wd:Q134768 }', 3, False),
    'cakes': ('{ ?item wdt:P31/wdt:P279* wd:Q13276 } UNION { ?item wdt:P279+ wd:Q13276 }', 3, False),
    'soups': ('{ ?item wdt:P31/wdt:P279* wd:Q41415 } UNION { ?item wdt:P279+ wd:Q41415 }', 3, False),
    'cardgames': ('?item wdt:P31/wdt:P279* wd:Q142714 .', 4, False),
    'games': ('?item wdt:P31 wd:Q7889 .', 15, False),
})

R2_EXTEND = [
    ('horses', 'horses', 'Name a breed of horse', ''),
    ('lakes', 'lakes', 'Name a lake', ''),
    ('volcanoes', 'volcanoes', 'Name a volcano', ''),
    ('museums', 'museums', 'Name a famous museum', ''),
    ('waterfalls', 'waterfalls', 'Name a waterfall', ''),
    ('deserts', 'deserts', 'Name a desert', ''),
    ('rappers', 'rappers', 'Name a rapper', ''),
    ('actors', 'actors', 'Name a famous actor or actress', ''),
    ('authors', 'authors', 'Name a famous author', ''),
    ('sitcoms', 'sitcoms', 'Name a TV sitcom', ''),
    ('tennis', 'tennis', 'Name a famous tennis player', ''),
    ('basketball', 'basketball', 'Name a famous basketball player', ''),
    ('f1', 'f1', 'Name a Formula 1 driver, past or present', ''),
    ('constellations', 'constellations', 'Name a constellation', ''),
    ('diseases', 'diseases', 'Name a disease or illness', ''),
    ('cocktails', 'cocktails', 'Name a cocktail', ''),
    ('cakes', 'cakes', 'Name a type of cake', ''),
    ('soups', 'soups', 'Name a soup', ''),
    ('cardgames', 'cardgames', 'Name a card game', ''),
]

def _country(q, name, base='allcities', noun='a city', cat='Places', min_sl=12):
    return (f'{base.replace("all", "")}-{name.lower().replace(" ", "")}', cat, f'Name {noun} in {name}', base,
            f'?item wdt:P17 wd:{q} .', min_sl)

def _taxon2(bid, prompt, qs, min_sl):
    branches = ' UNION '.join(f'{{ ?item wdt:P171+ wd:{q} }}' for q in qs.split())
    return (f'animals-{bid}', 'Animals & Nature', prompt, None,
            f'?item wdt:P105 ?rank . VALUES ?rank {{ wd:Q7432 wd:Q34740 wd:Q35409 }} {branches}', min_sl)

R2_VARIANTS = [
    # Films
    *[(f'films-{d}s', 'Pop Culture', f'Name a film from the {d}s', 'films',
       f'?item wdt:P577 ?r . FILTER(YEAR(?r) >= {d} && YEAR(?r) < {d} + 10)', None) for d in (2000, 2010)],
    ('films-scifi', 'Pop Culture', 'Name a science fiction film', 'films', '?item wdt:P136 wd:Q471839 .', 15),
    ('films-comedy', 'Pop Culture', 'Name a comedy film', 'films', '?item wdt:P136 wd:Q157443 .', 15),
    ('films-action', 'Pop Culture', 'Name an action film', 'films', '?item wdt:P136 wd:Q188473 .', 15),
    # Music, games, heroes
    ('bands-us', 'Pop Culture', 'Name an American band', 'bands', '?item wdt:P495 wd:Q30 .', None),
    ('heroes-marvel', 'Pop Culture', 'Name a Marvel character', None,
     '?item wdt:P1080 wd:Q931597 ; wdt:P31/wdt:P279* wd:Q1114461 .', 8),
    ('heroes-dc', 'Pop Culture', 'Name a DC Comics character', None,
     '?item wdt:P1080 wd:Q1152150 ; wdt:P31/wdt:P279* wd:Q1114461 .', 8),
    ('gods-greek', 'Science & History', 'Name a Greek god or goddess', None, '?item wdt:P31 wd:Q22989102 .', 5),
    ('gods-norse', 'Science & History', 'Name a Norse god or goddess', None, '?item wdt:P31 wd:Q16513881 .', 4),
    # Countries
    # Land borders only: Wikidata's "shares border with" also counts sea borders (Japan, the Philippines...).
    ('countries-borderchina', 'Places', 'Name a country that borders China', 'countries',
     '?item wdt:P47 wd:Q148 . MINUS { ?item wdt:P31 wd:Q112099 } FILTER(?item NOT IN (wd:Q884, wd:Q865))', None),
    ('countries-english', 'Places', 'Name a country where English is an official language', 'countries', '?item wdt:P37 wd:Q1860 .', None),
    ('countries-eu', 'Places', 'Name a country in the European Union', 'countries', '?item wdt:P463 wd:Q458 .', None),
    ('countries-commonwealth', 'Places', 'Name a Commonwealth country', 'countries', '?item wdt:P463 wd:Q7785 .', None),
    ('countries-oceania', 'Places', 'Name a country in Oceania', 'countries', '?item wdt:P30 wd:Q538 .', None),
    # Cities by country
    _country('Q183', 'Germany'), _country('Q142', 'France'), _country('Q38', 'Italy'), _country('Q29', 'Spain'),
    _country('Q145', 'the UK'), _country('Q17', 'Japan'), _country('Q668', 'India'), _country('Q155', 'Brazil'),
    # Rivers, mountains, islands
    # Russia counts as Asia in Wikidata, so its rivers (the Volga...) only count if they're in Asia themselves.
    ('rivers-asia', 'Places', 'Name a river in Asia', 'rivers',
     '{ ?item wdt:P30 wd:Q48 } UNION { ?item wdt:P17 ?cc . ?cc wdt:P30 wd:Q48 . FILTER(?cc NOT IN (wd:Q159, wd:Q43)) }', 12), _cont('Q49', 'North America', 'rivers', 'a river', 'Places', 6),
    _cont('Q18', 'South America', 'rivers', 'a river', 'Places', 5),
    _cont('Q46', 'Europe', 'mountains', 'a mountain', 'Places', 14), _cont('Q48', 'Asia', 'islands', 'an island', 'Places', 6),
    # Animals
    _taxon2('owl', 'Name an owl', 'Q25222', 5), _taxon2('parrot', 'Name a parrot', 'Q31431', 6),
    _taxon2('wildcat', 'Name a wild cat (lions, lynxes, ocelots...)', 'Q25265', 5),
    _taxon2('lizard', 'Name a lizard', 'Q15879', 8), _taxon2('turtle', 'Name a turtle or tortoise', 'Q223044', 6),
    _taxon2('spider', 'Name a spider', 'Q1357', 6), _taxon2('duck', 'Name a duck, goose or swan', 'Q7556', 8),
    # Everyday & food
    ('cars-japanese', 'Everyday Stuff', 'Name a Japanese car brand', 'carbrands', '?item wdt:P17 wd:Q17 .', 3),
    ('cars-italian', 'Everyday Stuff', 'Name an Italian car brand', 'carbrands', '?item wdt:P17 wd:Q38 .', 3),
    ('cars-american', 'Everyday Stuff', 'Name an American car brand', 'carbrands', '?item wdt:P17 wd:Q30 ; wdt:P31 wd:Q786820 .', 3),
    ('cheese-italian', 'Food & Drink', 'Name an Italian cheese', 'cheese', '?item wdt:P495 wd:Q38 .', 2),
    ('desserts-french', 'Food & Drink', 'Name a French dessert or pastry', 'desserts', '?item wdt:P495 wd:Q142 .', 3),
]

R2_SEEDS = {
    'animals-owl': 'barn owl; snowy owl; great horned owl; tawny owl; eagle owl; burrowing owl; screech owl; little owl; '
                   'long-eared owl; short-eared owl',
    'animals-parrot': 'macaw; cockatoo; parakeet; budgie = budgerigar; cockatiel; lovebird; African grey = African grey parrot; '
                      'kea; kakapo; lorikeet; conure; amazon parrot',
    'animals-wildcat': 'lion; tiger; leopard; cheetah; jaguar; lynx; puma = cougar = mountain lion; panther; ocelot; bobcat; '
                       'snow leopard; serval; caracal; wildcat',
    'animals-lizard': 'gecko; iguana; chameleon; komodo dragon; monitor lizard; bearded dragon; skink; gila monster; '
                      'frilled lizard; horned lizard',
    'animals-turtle': 'sea turtle; tortoise; snapping turtle; leatherback turtle = leatherback; green turtle; loggerhead turtle; '
                      'box turtle; terrapin; giant tortoise; galapagos tortoise',
    'animals-spider': 'tarantula; black widow; wolf spider; jumping spider; huntsman spider; daddy long legs; '
                      'funnel-web spider; redback spider; brown recluse; orb weaver; trapdoor spider',
    'animals-duck': 'mallard; swan; goose; mute swan; black swan; canada goose; wood duck; mandarin duck; eider; teal; '
                    'pintail; shoveler',
    'cities-theuk': 'London; Manchester; Birmingham; Liverpool; Glasgow; Edinburgh; Leeds; Bristol; Cardiff; Belfast',
    'cities-germany': 'Berlin; Munich; Hamburg; Frankfurt; Cologne; Stuttgart; Dusseldorf; Dresden',
    'cities-france': 'Paris; Marseille; Lyon; Nice; Bordeaux; Toulouse; Lille; Strasbourg',
    'cities-italy': 'Rome; Milan; Venice; Florence; Naples; Turin; Pisa; Bologna',
    'cities-spain': 'Madrid; Barcelona; Seville; Valencia; Malaga; Bilbao; Granada',
    'cities-japan': 'Tokyo; Osaka; Kyoto; Hiroshima; Nagoya; Yokohama; Sapporo',
    'cities-india': 'Mumbai = Bombay; Delhi = New Delhi; Bangalore = Bengaluru; Kolkata = Calcutta; Chennai = Madras; Hyderabad',
    'cities-brazil': 'Rio de Janeiro = Rio; Sao Paulo; Brasilia; Salvador',
    'cars-american': 'Ford; Chevrolet = Chevy; Tesla; Jeep; Cadillac; Dodge; Chrysler; GMC; Lincoln; Buick',
    'cars-japanese': 'Toyota; Honda; Nissan; Mazda; Subaru; Mitsubishi; Suzuki; Lexus',
    'cars-italian': 'Ferrari; Lamborghini; Fiat; Maserati; Alfa Romeo; Lancia',
}

# Answers Wikidata gets wrong for one prompt: left out.
DROP = {'films-2010s': {'Bad Cat'}, 'cars-american': {'America', 'American'}}

R2_LETTERS = [  # rotation 1's letter prompts are skipped, so these are new ones
    ('countries', 'a country', 'Places', 2),
    ('allcities', 'a city', 'Places', 2),
    ('dogs', 'a dog breed', 'Animals & Nature', 1),
    ('bands', 'a band', 'Pop Culture', 1),
    ('films', 'a film', 'Pop Culture', 1),
    ('states', 'a US state', 'Places', 1),
]
ROTATION = 1  # set by --rotation N

# A prompt is only fun if normal players can think of a few answers. "Well
# known" = among the most famous 5% of its base list (50% for complete lists
# like countries), or 50+ sitelinks when there's no base list. Prompts with
# fewer well-known answers than this are skipped as too hard.
MIN_KNOWN, MIN_KNOWN_CLOSED, KNOWN_SITELINKS = 8, 4, 50


def known_cut(base_rows, closed):
    sls = sorted((r['sl'] for r in base_rows), reverse=True)
    return sls[min(len(sls) - 1, int(len(sls) * (0.5 if closed else 0.05)))] if sls else KNOWN_SITELINKS


def known_count(rows, cut, keep=None):
    return sum(1 for r in rows if r['sl'] >= cut and clean(r['label']) and (not keep or keep(clean(r['label']))))

# Answers containing any of these words are left out (the game is 16+, not 18+).
BLOCK = re.compile(r'\b(fuck\w*|shit\w*|cunt\w*|cock\w*|dick\w*|pussy|porn\w*|sex\w*|nigg\w*|fag\w*|'
                   r'rape\w*|nazi\w*|hitler|slut\w*|whore\w*|bitch\w*|anal|penis\w*|vagina\w*|orgasm\w*|'
                   r'cum|tits?|boobs?|retard\w*|kkk|isis)\b', re.I)


# ---------------------------------------------------------------------------
def sparql(query, tries=3):
    url = ENDPOINT + '?' + urllib.parse.urlencode({'query': PREFIXES + query})
    for n in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': AGENT, 'Accept': 'application/sparql-results+json'})
            with urllib.request.urlopen(req, timeout=180) as r:
                return json.load(r)['results']['bindings']
        except urllib.error.HTTPError as e:
            msg = e.read()[:300].decode('utf-8', 'replace')
            if e.code == 400 or n == tries - 1:  # 400 = our query is wrong: retrying won't help
                raise RuntimeError(f'HTTP {e.code}: {msg}')
            print(f'    retry in {10 * (n + 1)}s (HTTP {e.code})'); time.sleep(10 * (n + 1))
        except Exception as e:
            if n == tries - 1:
                raise
            print(f'    retry in {10 * (n + 1)}s ({e})'); time.sleep(10 * (n + 1))


def fetch(bank_id, where, min_sl, offline=False):
    """Every item matching `where`, as {label, sl, alts}. Saved in tools/cache/."""
    path = os.path.join(CACHE, bank_id + '.json')
    if offline:
        if not os.path.exists(path):
            raise RuntimeError('not downloaded yet')
        return json.load(open(path, encoding='utf-8'))
    # Names: English if there is one. Wikidata now often stores a name once as
    # "mul" (the same in every language) instead of "en", e.g. The Rolling
    # Stones, so take that next, then British/Canadian/US English.
    q = f'''SELECT ?item ?sl (GROUP_CONCAT(DISTINCT ?ln; separator="|") AS ?labels) (GROUP_CONCAT(DISTINCT ?alt; separator="|") AS ?alts) WHERE {{
  {{ SELECT DISTINCT ?item WHERE {{ {where} }} }}
  ?item wikibase:sitelinks ?sl . FILTER(?sl >= {min_sl})
  ?item rdfs:label ?l . FILTER(LANG(?l) IN ("en", "mul", "en-gb", "en-ca", "en-us"))
  BIND(CONCAT(LANG(?l), "~", STR(?l)) AS ?ln)
  OPTIONAL {{ ?item skos:altLabel ?alt . FILTER(LANG(?alt) IN ("en", "mul")) }}
}} GROUP BY ?item ?sl'''
    rank = {'en': 0, 'mul': 1, 'en-gb': 2, 'en-ca': 3, 'en-us': 4}
    rows = []
    for b in sparql(q):
        labels = sorted((x.split('~', 1) for x in b['labels']['value'].split('|') if '~' in x), key=lambda x: rank.get(x[0], 9))
        if not labels:
            continue
        others = {l for _, l in labels[1:] if l != labels[0][1]}
        alts = sorted({a for a in b.get('alts', {}).get('value', '').split('|') if a} | others, key=lambda a: (len(a), a))
        rows.append({'id': b['item']['value'].rsplit('/', 1)[-1], 'label': labels[0][1],
                     'sl': int(float(b['sl']['value'])), 'alts': alts})
    rows.sort(key=lambda r: (-r['sl'], r['label']))
    os.makedirs(CACHE, exist_ok=True)
    json.dump(rows, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    return rows


# Same rules as norm() in js/game.js, so we know which answers clash.
def norm(s):
    s = unicodedata.normalize('NFD', str(s).lower())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    for x, y in (('ø', 'o'), ('æ', 'ae'), ('œ', 'oe'), ('ß', 'ss'), ('ł', 'l'), ('đ', 'd'), ('ð', 'd'), ('þ', 'th'), ('ı', 'i')):
        s = s.replace(x, y)
    s = re.sub(r'&', ' and ', s)
    s = re.sub(r"['’.]", '', s)
    s = re.sub(r'[^a-z0-9]+', ' ', s).strip()
    s = re.sub(r'^(the|a|an) ', '', s)
    out = []
    for w in s.split(' '):
        if len(w) > 4 and w.endswith('ies'): w = w[:-3] + 'y'
        elif len(w) > 4 and re.search(r'(ches|shes|sses|xes|oes)$', w): w = w[:-2]
        elif len(w) > 3 and w.endswith('s') and not re.search(r'(ss|us|is)$', w): w = w[:-1]
        out.append(w)
    return ' '.join(out)


SHORTEN = re.compile(r"^(the )?(((people's|democratic|federal|islamic|united|socialist|arab|plurinational|bolivarian|"
                     r"co-?operative|independent|oriental|hashemite) )*(republic|kingdom|state|commonwealth|federation|"
                     r"principality|grand duchy|sultanate|emirate|union) of (the )?)", re.I)

def shorter(name):
    """'People's Republic of China' -> 'China', 'Kingdom of Spain' -> 'Spain'. None if nothing to strip."""
    m = SHORTEN.match(name)
    return name[m.end():].strip() if m and len(name[m.end():].strip()) >= 3 else None


def clean(label):
    """Tidy a Wikidata name into something a player would type, or None to skip it."""
    s = re.sub(r'\s*\([^)]*\)\s*$', '', label).strip()  # "Mercury (planet)" -> "Mercury"
    s = s.replace(';', ',').replace('=', '-')
    if not s or len(s) > 40 or re.match(r'^Q\d+$', s) or BLOCK.search(s):
        return None
    if re.match(r'^[\d\W]+$', s):  # only numbers / symbols, e.g. catalogue codes
        return None
    return s


def handwritten():
    """The handwritten prompts in js/prompts/*.js: {prompt: [tier][answer][names]}."""
    prompts = {}
    pdir = os.path.join(ROOT, 'js', 'prompts', *([f'r{ROTATION}'] if ROTATION > 1 else []))
    for f in sorted(x for x in os.listdir(pdir) if x.endswith('.js')):
        text = open(os.path.join(pdir, f), encoding='utf-8').read()
        for m in re.finditer(r"\[\s*'([^']*)'\s*,\s*'([^']*)'\s*,((?:\s*'(?:[^'\\]|\\.)*'\s*,?){5})\s*\]", text):
            tiers = re.findall(r"'((?:[^'\\]|\\.)*)'", m.group(3))
            prompts[m.group(2)] = [[[n.strip() for n in e.split('=') if n.strip()] for e in t.split(';') if e.strip()] for t in tiers]
    return prompts


# ---------------------------------------------------------------------------
def calibrated_cuts(rows, hand):
    """Fame thresholds for Copper/Silver/Gold/Diamond when extending a handwritten
    prompt: halfway (on a log scale) between the typical fame of neighbouring
    handwritten tiers. Falls back to splitting by rank."""
    fame = {}
    for r in rows:
        for n in [r['label']] + r['alts']:
            fame.setdefault(norm(n), r['sl'])
    med = []
    for tier in hand:
        vals = sorted(fame[norm(e[0])] for e in tier if norm(e[0]) in fame)
        med.append(math.log(vals[len(vals) // 2]) if len(vals) >= 2 else None)
    known = [(t, m) for t, m in enumerate(med) if m is not None and t >= 1]
    if len(known) >= 3 and all(a[1] > b[1] for a, b in zip(known, known[1:])):
        def at(t):
            for (t1, m1), (t2, m2) in zip(known, known[1:]):
                if t1 <= t <= t2:
                    return m1 + (m2 - m1) * (t - t1) / (t2 - t1)
            return known[0][1] if t < known[0][0] else known[-1][1]
        return [float('inf')] + [math.exp((at(t) + at(t + 1)) / 2) for t in (1, 2, 3)], 'calibrated'
    sls = sorted((r['sl'] for r in rows), reverse=True)
    pick = lambda p: sls[min(len(sls) - 1, int(len(sls) * p))]
    return [float('inf'), pick(0.04), pick(0.18), pick(0.48)], 'by rank'


def rank_cuts(rows):
    """For new prompts: top 3% Coal, next 10% Copper, 20% Silver, 30% Gold, the rest Diamond.
    Small lists get at least one Coal and one Copper answer."""
    sls = sorted((r['sl'] for r in rows), reverse=True)
    n = len(sls)
    at = lambda p, least: sls[min(n - 1, max(least, int(n * p)) - 1)]
    return [at(0.03, 1), at(0.13, 2), at(0.33, 3), at(0.63, 4)], 'by rank'


PARTICLES = {'van', 'von', 'de', 'da', 'di', 'del', 'della', 'der', 'den', 'la', 'le', 'dos', 'das', 'du', 'ten', 'ter', 'mac', 'st'}

def surname(name):
    """'Federico Chiesa' -> 'Chiesa', 'Virgil van Dijk' -> 'van Dijk'. None for one-word names."""
    w = name.split()
    if len(w) < 2 or any(ch.isdigit() for ch in name):
        return None
    i = len(w) - 1
    while i > 1 and w[i - 1].lower() in PARTICLES:
        i -= 1
    last = ' '.join(w[i:])
    return last if len(norm(last).replace(' ', '')) >= 4 else None


def is_people(bank_id):
    return bank_id.split('-')[0] in ('footballers', 'foot', 'artists', 'art', 'scientists', 'sci', 'explorers',
                                     'rappers', 'actors', 'authors', 'tennis', 'basketball', 'f1')


def write_bank(bank_id, prompt, rows, hand=None, closed=False, keep=None):
    """Sort rows into tiers and write js/banks/<bank_id>.js. `keep(name)` can
    reject names (used by letter prompts). Returns the number of answers, or 0."""
    picked = []
    for r in rows:
        main = clean(r['label'])
        if not main or (keep and not keep(main)):  # letter rules apply to the real name, not nicknames
            continue
        if main in DROP.get(bank_id, ()):
            continue
        names = [main] + [n for n in (clean(x) for x in r['alts']) if n and (not keep or keep(n))]
        short = shorter(main)
        if short and (not keep or keep(short)):
            names.insert(1, short)
        picked.append((r, names))
    if is_people(bank_id):
        # People are usually called by their surname ("Chiesa"). A surname counts
        # for the most famous person with it, unless someone else with that
        # surname is nearly as famous (then it's ambiguous: type the full name).
        by = {}
        for r, names in picked:
            sn = surname(names[0])
            if sn: by.setdefault(norm(sn), []).append((r['sl'], sn, names))
        for group in by.values():
            group.sort(key=lambda g: -g[0])
            if len(group) == 1 or group[0][0] >= 2 * group[1][0]:
                group[0][2].insert(1, group[0][1])
    need = MIN_ANSWERS_CLOSED if closed else MIN_ANSWERS
    if hand is None and len(picked) < need:
        print(f'    {bank_id}: only {len(picked)} answers, too narrow: skipped')
        return 0
    taken = {norm(n) for tier in (hand or []) for e in tier for n in e}
    seeds = [[n.strip() for n in e.split('=') if n.strip()] for e in SEEDS.get(bank_id, '').split(';') if e.strip()]
    for e in seeds:
        taken.update(norm(n) for n in e)
    cuts, how = calibrated_cuts(rows, hand) if hand else rank_cuts([r for r, _ in picked])
    tiers = [[] for _ in range(5)]
    tiers[0] += [' = '.join(e) for e in seeds]
    for r, names in picked:
        fresh = []
        for n in names:
            k = norm(n)
            if k and k not in taken and (len(fresh) == 0 or len(n) >= 3) and len(fresh) < 8:
                fresh.append(n); taken.add(k)
        if norm(names[0]) not in {norm(f) for f in fresh}:
            # Its main name is already an answer (usually a handwritten one): add
            # its other names to that answer. The game spots these because the
            # first name is one it already knows.
            if fresh and hand:
                tiers[0].append(' = '.join([names[0]] + fresh))
            continue
        t = next((i for i, c in enumerate(cuts) if r['sl'] >= c), 4)
        tiers[t].append(' = '.join(fresh))
    counts = '/'.join(str(len(t)) for t in tiers)
    cut_txt = ', '.join('-' if c == float('inf') else str(round(c)) for c in cuts)
    print(f'    {bank_id}: {sum(map(len, tiers))} answers, tiers {how} (fame cuts {cut_txt}): {counts}')
    os.makedirs(OUT, exist_ok=True)
    body = ',\n'.join(json.dumps('; '.join(t), ensure_ascii=False) for t in tiers)
    with open(os.path.join(OUT, bank_id + '.js'), 'w', encoding='utf-8') as f:
        f.write("// Made by tools/build_banks.py from Wikidata. Don't edit by hand: edit js/prompts/ or the script.\n")
        f.write(f'(window.MINED_BANK || function () {{}})({json.dumps(prompt)}, [\n{body}\n]);\n')
    return sum(map(len, tiers))


def first_letter(name):
    s = norm(name)
    return s[:1].upper() if s and s[0].isalpha() else ''


def letter_prompts(base, noun, cat, how_many, rows, closed, skip=()):
    """The easiest letter prompts for one base (most well-known answers first): (id, prompt, keep)."""
    need = MIN_ANSWERS_CLOSED if closed else MIN_ANSWERS
    cut, min_known = known_cut(rows, closed), (MIN_KNOWN_CLOSED if closed else MIN_KNOWN)
    found = []
    for L in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ':
        rules = [('start', f'Name {noun} starting with {L}', lambda n, L=L: first_letter(n) == L)]
        if L in AWKWARD and base == 'countries':
            rules.append(('has', f'Name {noun} with {L} in its name', lambda n, L=L: L.lower() in norm(n).replace(' ', '')))
        for kind, prompt, keep in rules:
            count = sum(1 for r in rows if clean(r['label']) and keep(clean(r['label'])))
            known = known_count(rows, cut, keep)
            if count >= need and known >= min_known:
                found.append((-known, f'{base}-{kind}-{L.lower()}', prompt, keep))
    found.sort(key=lambda x: x[0])
    found = [f for f in found if f[1] not in skip]
    return [(i, p, k) for _, i, p, k in found[:how_many]]


# ---------------------------------------------------------------------------
def main():
    global ROTATION, OUT, EXTEND, VARIANTS, LETTERS, SEEDS
    argv = sys.argv[1:]
    if '--rotation' in argv:
        i = argv.index('--rotation'); ROTATION = int(argv[i + 1]); del argv[i:i + 2]
    skip_letters = set()
    if ROTATION > 1:
        if ROTATION != 2:
            sys.exit('only rotations 1 and 2 exist')
        r1 = open(os.path.join(OUT, 'index.js'), encoding='utf-8').read()
        skip_letters = set(re.findall(r'"([a-z]+-(?:start|has)-[a-z])"', r1))
        OUT = os.path.join(OUT, f'r{ROTATION}')
        EXTEND, VARIANTS, LETTERS, SEEDS = R2_EXTEND, R2_VARIANTS, R2_LETTERS, R2_SEEDS
    args = [a for a in argv if not a.startswith('--')]
    probe, offline = '--probe' in sys.argv, '--cached' in sys.argv
    niche_ok = '--niche' in sys.argv
    wanted = lambda i: (not args or any(fnmatch.fnmatch(i, a) for a in args)) and \
        (niche_ok or not any(fnmatch.fnmatch(i, n) for n in NICHE))
    hand = handwritten()
    base_rows, made, polite = {}, {'extend': {}, 'new': []}, (lambda: None if offline else time.sleep(1))

    def rows_for(bank_id, base, extra='', min_sl=None, alone=False):
        where = extra if alone else (BASES[base][0] + ' ' + extra).strip()
        ms = min_sl if min_sl is not None else (BASES[base][1] if base else 1)
        t = time.time()
        rows = fetch(bank_id, where, ms, offline)
        if not offline:
            print(f'  {bank_id}: {len(rows)} items from Wikidata in {time.time() - t:.1f}s'); polite()
        if probe:
            print('    most famous:', ', '.join(r['label'] for r in rows[:12]))
            print('    least famous:', ', '.join(r['label'] for r in rows[-6:]))
        return rows

    for bank_id, base, prompt, extra in EXTEND:
        if not wanted(bank_id): continue
        if prompt not in hand:
            print(f'  {bank_id}: !! no handwritten prompt "{prompt}"'); continue
        try:
            rows = rows_for(bank_id, base, extra)
            if not extra: base_rows[base] = rows
            if not probe and write_bank(bank_id, prompt, rows, hand=hand[prompt], closed=BASES[base][2]):
                made['extend'][prompt] = bank_id
        except Exception as e:
            print(f'  {bank_id}: FAILED ({e})')

    for bank_id, cat, prompt, base, extra, min_sl in VARIANTS:
        if not wanted(bank_id): continue
        try:
            rows = rows_for(bank_id, base, extra, min_sl, alone=base is None)
            closed = bool(base and BASES[base][2])
            if base and base not in base_rows:
                base_rows[base] = rows_for(base, base)
            cut = known_cut(base_rows[base], closed) if base else KNOWN_SITELINKS
            known, need = known_count(rows, cut), (MIN_KNOWN_CLOSED if closed else MIN_KNOWN)
            if known < need:
                print(f'    {bank_id}: only {known} well-known answers, too hard: skipped'); continue
            if not probe and write_bank(bank_id, prompt, rows, closed=bool(base and BASES[base][2])):
                made['new'].append([cat, prompt, bank_id])
        except Exception as e:
            print(f'  {bank_id}: FAILED ({e})')

    for base, noun, cat, how_many in LETTERS:
        if probe or not any(wanted(f'{base}-start-{c}') or wanted(f'{base}-has-{c}') for c in 'abcdefghijklmnopqrstuvwxyz'):
            continue
        try:
            rows = base_rows.get(base) or rows_for(base, base)
            for bank_id, prompt, keep in letter_prompts(base, noun, cat, how_many, rows, BASES[base][2], skip_letters):
                if write_bank(bank_id, prompt, rows, closed=BASES[base][2], keep=keep):
                    made['new'].append([cat, prompt, bank_id])
        except Exception as e:
            print(f'  letters from {base}: FAILED ({e})')

    if not probe:
        write_index(made, partial=bool(args))


def write_index(made, partial):
    """js/banks/index.js tells the game which banks exist. On a partial run,
    banks built earlier are kept in the list."""
    path = os.path.join(OUT, 'index.js')
    old_extend, old_new = {}, []
    if partial and os.path.exists(path):
        text = open(path, encoding='utf-8').read()
        m1 = re.search(r'BANK_FILES = (\{.*?\});', text, re.S); m2 = re.search(r'BANK_PROMPTS = (\[.*?\]);\s*$', text, re.S)
        old_extend = json.loads(m1.group(1)) if m1 else {}
        old_new = json.loads(m2.group(1)) if m2 else []
    # The game loads 'js/banks/' + file + '.js', so rotation 2's files are 'r2/<id>'.
    pre = f'r{ROTATION}/' if ROTATION > 1 else ''
    made = {'extend': {p: pre + b for p, b in made['extend'].items()}, 'new': [[c, p, pre + b] for c, p, b in made['new']]}
    extend = {**old_extend, **made['extend']}
    ids = {b for _, _, b in made['new']}
    new = [v for v in old_new if v[2] not in ids] + made['new']
    exists = lambda b: os.path.exists(os.path.join(ROOT, 'js', 'banks', b + '.js'))
    extend = {p: b for p, b in extend.items() if exists(b)}
    new = [v for v in new if exists(v[2])]
    os.makedirs(OUT, exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write('// Made by tools/build_banks.py: which big answer banks exist in js/banks/.\n')
        f.write('window.BANK_FILES = ' + json.dumps(extend, indent=1, ensure_ascii=False) + ';\n')
        f.write('window.BANK_PROMPTS = ' + json.dumps(new, indent=1, ensure_ascii=False) + ';\n')
    print(f'index: {len(extend)} handwritten prompts made bigger, {len(new)} new prompts')


if __name__ == '__main__':
    main()
