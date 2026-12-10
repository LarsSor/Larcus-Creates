/*
  PROMPTS: FOOD & DRINK
  ---------------------
  Each prompt is: [topic, prompt, Coal, Copper, Silver, Gold, Diamond]
    Coal    = what almost everyone says first
    Copper  = common
    Silver  = good answer, less obvious
    Gold    = niche
    Diamond = very rare, but still right
  Answers are separated by ";". "=" adds other ways to write the same answer
  (the first one is what the game shows). Plurals, capitals, accents and small
  typos are handled by the game, so no need to list those.
*/
(window.PROMPTS = window.PROMPTS || []).push(
  ['Food & Drink', 'Name a flavour of ice cream',
    'vanilla; chocolate; strawberry',
    'mint chocolate chip = mint choc chip = mint chip = mint; cookies and cream = cookies n cream = oreo; cookie dough = chocolate chip cookie dough; salted caramel; caramel; rocky road; neapolitan',
    'pistachio; coffee; butter pecan; raspberry ripple; rum and raisin = rum raisin; banana; mango; lemon; coconut; chocolate chip; toffee; honeycomb; fudge brownie = brownie; peanut butter; birthday cake = cake batter; bubblegum = bubble gum; tutti frutti; moose tracks',
    'black cherry; cherry garcia; cherry; pecan praline = praline; dulce de leche; matcha = green tea; hazelnut; stracciatella; tiramisu; blueberry; peach; raspberry; lemon sorbet; maple walnut; cinnamon; ginger; spumoni; rainbow sherbet = sherbet; superman; cotton candy = candy floss; blue moon; licorice = liquorice; orange; pineapple; passion fruit; cheesecake; banana split; s\'mores = smores; chocolate fudge; white chocolate; malt = malted milk; eggnog; pumpkin',
    'lavender; lavender honey; honey; rose; earl grey; black sesame; ube; taro; lychee; durian; red bean = azuki; olive oil; basil; avocado; sweet corn = corn; cardamom; saffron; kulfi; brown bread; goat cheese; blue cheese; bacon; balsamic; chai; miso caramel = miso; yuzu; elderflower; fig; gooseberry; rhubarb; blackcurrant; grapefruit; watermelon; kiwi; guava; soursop; jackfruit; mamey; chestnut; marzipan; tahini; halva; turkish delight; violet; cucumber; beetroot = beet; jalapeno; chili chocolate = chilli chocolate; horchata; rice pudding; grape nut = grape nuts; pistachio rose; whisky = whiskey'],

  ['Food & Drink', 'Name a pizza topping',
    'pepperoni; cheese = mozzarella; mushroom',
    'ham; pineapple; olive = black olive = green olive; onion = red onion; sausage; bacon; pepper = bell pepper = green pepper; tomato; chicken',
    'jalapeno; spinach; anchovy; salami; beef = ground beef = mince; sweetcorn = corn; basil; garlic; meatball; barbecue chicken = bbq chicken; feta; chorizo; prosciutto = parma ham; tuna; egg',
    'artichoke; sun dried tomato; rocket = arugula; goat cheese = goats cheese; caramelised onion = caramelized onion; nduja; pancetta; ricotta; gorgonzola; parmesan; capers; roasted pepper = roasted red pepper; pulled pork; prawn = shrimp; buffalo chicken; broccoli; zucchini = courgette; eggplant = aubergine; kale; pesto; truffle; ranch',
    'fig; pear; honey; hot honey; clam; mussel; squid = calamari; smoked salmon; burrata; taleggio; fontina; brie; camembert; potato; kimchi; pistachio; walnut; butternut squash; asparagus; fennel; leek; brussels sprout; chili flakes = chilli flakes = red pepper flakes; banana; corn dog; mac and cheese; doner kebab = kebab; haggis; black pudding; lamb; duck; venison; quail egg; cauliflower; tofu; tempeh; jackfruit; pickles = pickle; sauerkraut; date'],

  ['Food & Drink', 'Name a fruit',
    'apple; banana; orange; strawberry',
    'grape; pear; mango; pineapple; watermelon; peach; cherry; lemon; blueberry; kiwi; raspberry',
    'plum; lime; grapefruit; apricot; melon = cantaloupe = honeydew; pomegranate; coconut; blackberry; nectarine; papaya; passion fruit; fig; cranberry; tangerine = clementine = mandarin; avocado; tomato',
    'lychee; dragon fruit = pitaya; guava; persimmon; date; kumquat; star fruit = carambola; gooseberry; quince; rhubarb; elderberry; blackcurrant; redcurrant; boysenberry; mulberry; jackfruit; durian; plantain; olive; yuzu; physalis = cape gooseberry; prickly pear',
    'rambutan; mangosteen; longan; salak = snake fruit; jabuticaba; cherimoya = custard apple; soursop = guanabana; sapodilla; mamey; feijoa; pawpaw; loquat; medlar; ugli fruit; pomelo; bergamot; finger lime; tamarind; ackee; breadfruit; noni; miracle berry = miracle fruit; cloudberry; lingonberry; sea buckthorn; marula; horned melon = kiwano; acerola; camu camu; jujube; santol; langsat; bilberry; huckleberry; salmonberry; wineberry; damson; greengage; sloe'],

  ['Food & Drink', 'Name a vegetable',
    'carrot; potato; broccoli',
    'pea; onion; lettuce; cucumber; tomato; corn = sweetcorn; cabbage; spinach; pepper = bell pepper',
    'cauliflower; celery; mushroom; garlic; green bean; sweet potato; zucchini = courgette; eggplant = aubergine; asparagus; kale; brussels sprout; leek; radish; beetroot = beet; pumpkin',
    'artichoke; parsnip; turnip; swede = rutabaga; fennel; okra; bok choy = pak choi; butternut squash; chard = swiss chard; watercress; rocket = arugula; shallot; spring onion = scallion = green onion; chili = chilli = chili pepper; edamame; mange tout = snow pea = sugar snap pea; endive; chicory; broad bean = fava bean; yam; cassava',
    'kohlrabi; celeriac; jicama; salsify; romanesco; daikon; lotus root; taro; burdock; jerusalem artichoke = sunchoke; samphire; fiddlehead; chayote; bitter melon = bitter gourd; okra pod; mooli; radicchio; sorrel; purslane; nettle; water chestnut; bamboo shoot; mustard greens; collard greens; dandelion greens; ramp = wild garlic; cardoon; oca; ulluco; malanga; kai lan = chinese broccoli; choy sum; tatsoi; mizuna'],

  ['Food & Drink', 'Name a type of cheese',
    'cheddar; mozzarella; parmesan = parmigiano reggiano',
    'swiss; brie; feta; gouda; cream cheese; blue cheese; american; goat cheese = goats cheese',
    'camembert; stilton; ricotta; halloumi; edam; monterey jack = jack; colby; provolone; gruyere; mascarpone; cottage cheese; pepper jack; gorgonzola; roquefort; emmental',
    'manchego; pecorino; burrata; havarti; jarlsberg; wensleydale; red leicester; double gloucester; paneer; queso fresco; asiago; fontina; taleggio; munster; comte; raclette; limburger; string cheese; babybel; boursin; lancashire; caerphilly',
    'epoisses; reblochon; vacherin; pont l\'eveque; morbier; tomme; brillat savarin; saint agur; cambozola; danish blue; stinking bishop; cornish yarg; shropshire blue; cheshire; mimolette; leerdammer; gjetost = brunost = brown cheese; casu marzu; oaxaca; cotija; scamorza; stracchino; robiola; castelmagno; idiazabal; mahon; tete de moine; appenzeller; tilsit; quark; labneh; chhena; kefalotyri; kasseri; manouri; graviera; bryndza; oscypek; sirene'],

  ['Food & Drink', 'Name a type of pasta',
    'spaghetti; penne; macaroni',
    'lasagne = lasagna; fusilli; ravioli; tagliatelle; linguine; fettuccine; farfalle = bow tie; tortellini',
    'rigatoni; cannelloni; conchiglie = shells; orzo; gnocchi; pappardelle; vermicelli; angel hair = capellini; ziti; rotini',
    'orecchiette; bucatini; tortiglioni; gemelli; cavatappi; ditalini; radiatori; campanelle; casarecce; paccheri; mafaldine; trofie; strozzapreti; manicotti; anelli; stelline; alphabet pasta',
    'pici; corzetti; lorighittas; su filindeu; cappelletti; agnolotti; mezzelune; culurgiones; malloreddus; garganelli; trenette; bigoli; maltagliati; sagne; scialatielli; fregola; cavatelli; lumache; lumaconi; rotelle = wagon wheels; quadrettini; tripolini; fideo; spaetzle; pastina; acini di pepe; ziti tagliati; calamarata; candele; fazzoletti; mandilli di seta'],

  ['Food & Drink', 'Name a herb or spice',
    'salt; pepper = black pepper; basil; oregano',
    'cinnamon; garlic; paprika; parsley; thyme; rosemary; mint; chili = chilli = chili powder; ginger; cumin; curry powder',
    'nutmeg; turmeric; coriander = cilantro; dill; sage; bay leaf; chives; cayenne; vanilla; clove; cardamom; mustard seed = mustard',
    'tarragon; saffron; star anise; fennel seed; fenugreek; allspice; marjoram; lemongrass; sumac; za\'atar; garam masala; smoked paprika; five spice = chinese five spice; caraway; celery salt; onion powder; lemon pepper',
    'asafoetida; nigella = kalonji; amchur = mango powder; galangal; kaffir lime leaf = makrut lime leaf; curry leaf; ajwain = carom; grains of paradise; long pepper; sichuan pepper = szechuan pepper; sansho; shiso; epazote; mahlab; mastic; annatto = achiote; juniper; borage; lovage; chervil; savory; hyssop; anise; licorice root; orris root; berbere; ras el hanout; dukkah; baharat; panch phoron; shichimi; togarashi; urfa biber; aleppo pepper; pul biber; kokum; black cardamom; pink peppercorn; cubeb'],

  ['Food & Drink', 'Name a dessert',
    'cake; ice cream; brownie; cookie',
    'cheesecake; apple pie; pie; pudding; tiramisu; cupcake; doughnut = donut; chocolate cake; trifle; crumble',
    'creme brulee; mousse = chocolate mousse; pavlova; eclair; macaron; profiterole; banoffee pie; sticky toffee pudding; panna cotta; baklava; churros; key lime pie; lemon tart; jelly = jello; sundae; waffle; pancake',
    'tarte tatin; eton mess; bread and butter pudding; spotted dick; roly poly = jam roly poly; cannoli; gelato; sorbet; souffle; black forest gateau = black forest cake; red velvet; carrot cake; victoria sponge; madeleine; mille feuille; strudel = apple strudel; flan; tres leches; mochi; gulab jamun; knafeh = kunafa; rice pudding; bakewell tart; treacle tart',
    'clafoutis; kouign amann; paris brest; croquembouche; charlotte; financier; canele; semifreddo; zabaglione; affogato; cassata; sfogliatelle; pastel de nata; brigadeiro; alfajor; churro; halva; ras malai; kheer; jalebi; kulfi; daifuku; dorayaki; taiyaki; bingsu; halo halo; cendol; sachertorte; linzer torte; kaiserschmarrn; princess cake = prinsesstarta; pavlova roll; lamington; pavlova; anzac biscuit; tim tam; nanaimo bar; butter tart; beignet; cobbler; pandowdy; grunt; syllabub; posset; fool = gooseberry fool; cranachan; clootie dumpling'],

  ['Food & Drink', 'Name a soft drink or soda brand',
    'coca cola = coke = coca-cola; pepsi; sprite; fanta',
    '7up = 7 up = seven up; dr pepper; mountain dew; root beer; ginger ale; lemonade; tango; irn bru; schweppes',
    'a&w = a and w; canada dry; sunkist; crush; mug root beer; fresca; sierra mist = starry; tab; tizer; vimto; lilt; ribena; oasis; club; lucozade; 7 up free',
    'barq\'s = barqs; big red; cheerwine; faygo; jarritos; inca kola; guarana antarctica = guarana; kas; orangina; san pellegrino; fever tree; fentimans; dandelion and burdock; cream soda; shasta; rc cola = royal crown; jolt; surge; mello yello; squirt; ting',
    'moxie; vernors; ale 8 one; sun drop; afri cola; club mate; almdudler; solo; fanta exotic; mezzo mix; sinalco; bundaberg; kinnie; schwip schwap; cockta; kofola; pola; tropicana soda; tamarind soda; pinoy kola; ramune; calpis = calpico; mirinda; thums up; limca; frooti; kickapoo; manzanita sol; red pop; nehi; cactus cooler; josta; crystal pepsi; pepsi blue; ecto cooler'],

  ['Food & Drink', 'Name a chocolate bar or sweet',
    'snickers; mars bar = mars; kit kat = kitkat; twix',
    'm&ms = m and ms; reese\'s = reeses = reeses peanut butter cup; milky way; bounty; galaxy; dairy milk; skittles; maltesers; toblerone',
    'twirl; crunchie; aero; wispa; flake; double decker; boost; picnic; yorkie; lion bar; starbursts = starburst; haribo; jelly bean; butterfinger; three musketeers = 3 musketeers; hershey = hersheys; ferrero rocher; kinder bueno = bueno; kinder; milkybar',
    'fudge = cadbury fudge; curly wurly; fry\'s chocolate cream; turkish delight; baby ruth; almond joy; mounds; payday; whatchamacallit; take 5; oh henry; heath bar = heath; milk duds; whoppers; nerds; sour patch kids; airheads; jolly rancher; laffy taffy; tootsie roll; rolo; smarties; drifter; caramac; topic; time out; dime',
    'marathon; texan; spira; wham bar; refreshers; fruit salad; black jack; flying saucer; sherbet fountain; drumstick; parma violets; pear drops; rhubarb and custard; kola cube; fizzer; chomp; freddo; club; penguin; breakaway; blue riband; star bar; bar six; mint aero; tunnock\'s caramel wafer = tunnocks; caramel log; marabou; daim; plopp; kexchoklad; geisha; fazer blue; ritter sport; milka; cote d\'or; mozartkugel; sugus; chupa chups; pocky; hi chew; pocky sticks; meiji; white rabbit'],

  ['Food & Drink', 'Name a fast food chain',
    'mcdonald\'s = mcdonalds; burger king; kfc = kentucky fried chicken; subway',
    'wendy\'s = wendys; taco bell; pizza hut; domino\'s = dominos; starbucks; chick fil a; five guys',
    'papa john\'s = papa johns; dunkin = dunkin donuts; popeyes; arby\'s = arbys; sonic; jack in the box; chipotle; panda express; in n out = in-n-out; greggs; little caesars; nando\'s = nandos; krispy kreme',
    'shake shack; whataburger; white castle; carl\'s jr = carls jr; hardee\'s = hardees; dairy queen; culver\'s = culvers; zaxby\'s = zaxbys; raising cane\'s = raising canes; wingstop; qdoba; del taco; el pollo loco; jollibee; tim hortons; a&w; church\'s chicken = churchs; bojangles; steak n shake; checkers = rally\'s; wimpy; pret a manger = pret; leon',
    'max burgers; hesburger; mos burger; lotteria; tasty; quick; nordsee; vapiano; harvey\'s; mary brown\'s; red rooster; hungry jack\'s; oporto; chicken treat; jack\'s; whataburger; krystal; cook out; bojangles\' famous chicken; long john silver\'s; captain d\'s; skyline chili; gold star chili; portillo\'s; portillos; runza; dick\'s drive in; burgerville; wienerschnitzel; der wienerschnitzel; tastee freez; sbarro; quiznos; jimmy john\'s = jimmy johns; jersey mike\'s = jersey mikes; firehouse subs; potbelly; moe\'s; taco john\'s; taco cabana; bonchon; mr beast burger'],

  ['Food & Drink', 'Name a type of bread',
    'white bread = white; brown bread = brown = wholemeal = whole wheat; sourdough; baguette',
    'bagel; croissant; pitta = pita; naan; rye; brioche; ciabatta; tortilla; roll = bread roll; bun',
    'focaccia; garlic bread; multigrain = granary; soda bread; flatbread; english muffin; crumpet; pretzel; challah; cornbread; pumpernickel; wrap',
    'chapati = roti; paratha; injera; lavash; matzo; arepa; bao = steamed bun; scone; panettone; stollen; teacake; bagel thin; milk bread = hokkaido; potato bread; spelt; cob; bloomer; farl; bap; barm cake = barm; stottie',
    'pandoro; pain de campagne; fougasse; pain d\'epices; grissini; piadina; carta di musica; pane carasau; ensaimada; pan de muerto; bolillo; concha; pao de queijo; simit; pide; barbari; sangak; taftoon; khachapuri; lepinja; pogaca; zopf; vollkornbrot; knackebrod = crispbread; lefse; limpa; rugbrod; tsoureki; pulla; kalach; borodinsky; johnnycake; hush puppy; frybread; bannock; hoe cake; damper; puri; bhatura; kulcha; appam; dosa'],

  ['Food & Drink', 'Name a sauce or condiment',
    'ketchup = tomato ketchup = tomato sauce; mayonnaise = mayo; mustard',
    'bbq sauce = barbecue sauce; soy sauce; hot sauce; ranch; salsa; gravy; brown sauce = hp sauce; sweet chilli sauce = sweet chili sauce',
    'sriracha; tabasco; pesto; hummus; guacamole; tartare sauce = tartar sauce; mint sauce; horseradish; worcestershire sauce = worcester sauce; teriyaki; honey mustard; vinegar; relish; aioli; thousand island; caesar dressing; blue cheese dressing',
    'hoisin; oyster sauce; fish sauce; tahini; tzatziki; chimichurri; harissa; gochujang; tahini sauce; hollandaise; bearnaise; bechamel; salsa verde; piccalilli; chutney = mango chutney; branston pickle; peri peri = piri piri; buffalo sauce; marinara; alfredo; cranberry sauce; apple sauce; bread sauce',
    'nam pla; nuoc cham; ponzu; tonkatsu sauce; kewpie; yuzu kosho; sambal = sambal oelek; chili crisp = chilli crisp; lao gan ma; doubanjiang; xo sauce; black bean sauce; mole; adobo; zhug = zhoug; amba; toum; muhammara; romesco; skordalia; ajvar; tkemali; adjika; pistou; gremolata; sauce gribiche; remoulade; ravigote; agrodolce; mostarda; colatura; garum; ketjap manis = kecap manis; banana ketchup; salad cream; marmite; vegemite; bovril; nutella'],

  ['Food & Drink', 'Name a breakfast cereal',
    'cornflakes = corn flakes; cheerios; rice krispies = rice bubbles; frosties = frosted flakes',
    'coco pops = cocoa puffs = coco krispies; weetabix; shreddies; special k; bran flakes; froot loops = fruit loops; lucky charms; crunchy nut; muesli; granola; porridge = oatmeal',
    'cinnamon toast crunch; honey nut cheerios; shredded wheat; cheerio; cap\'n crunch = captain crunch; golden grahams; cookie crisp; trix; reese\'s puffs; fruit and fibre; all bran; raisin bran; alpen; ready brek; cocoa krispies; honey monster puffs = sugar puffs; crunchy nut cornflakes',
    'golden nuggets; krave; curiously cinnamon; cinnamon grahams; lion cereal; nesquik cereal; oat so simple; quaker oats; fruity pebbles; cocoa pebbles; apple jacks; corn pops; honey smacks = honey loops; kix; chex; life; grape nuts; mini wheats = frosted mini wheats; puffed wheat; puffed rice; clusters; oatibix; start',
    'ricicles; golden crisp; boo berry; count chocula; franken berry; trix yogurt; french toast crunch; oreo o\'s; mr t cereal; urkel o\'s; c-3pos; smurf berry crunch; quisp; king vitaman; post toasties; wheaties; total; fiber one; kashi; mueslix; just right; optivita; crunchy bran; country store; hooplas; cookie crunch; honey hoops; frubes; force flakes; grape nut flakes; weetos; coco shreddies; frosted shreddies; cheerios multigrain'],

  ['Food & Drink', 'Name a nut or seed',
    'peanut; almond; walnut; cashew',
    'hazelnut; pistachio; pecan; brazil nut; macadamia; coconut; sunflower seed',
    'chestnut; pine nut; pumpkin seed = pepita; sesame seed; chia seed; flax seed = linseed; poppy seed',
    'acorn; tiger nut; hemp seed; candlenut; kola nut; betel nut; ginkgo nut; pili nut; quinoa; watermelon seed; caraway seed; nigella seed; fennel seed; mustard seed; cumin seed',
    'beech nut; hickory nut; butternut; heartnut; monkey puzzle nut; bunya nut; kukui nut; marula nut; mongongo; sacha inchi; baru nut; cashew apple; lotus seed; jackfruit seed; breadnut; chufa; cempedak seed; shea nut; argan; brazil cherry; sapucaia; paradise nut; water caltrop; perilla seed; basil seed = sabja; psyllium; amaranth seed; teff'],

  ['Food & Drink', 'Name a coffee or tea drink',
    'latte; cappuccino; espresso; americano',
    'mocha; flat white; macchiato; green tea; black tea; earl grey; iced coffee; hot chocolate; chai = chai latte',
    'frappuccino = frappe; cold brew; english breakfast; peppermint tea; chamomile; matcha = matcha latte; cortado; lungo; ristretto; decaf; iced tea; bubble tea = boba; herbal tea; rooibos',
    'affogato; irish coffee; turkish coffee; greek coffee; vietnamese coffee; dalgona; nitro cold brew; red eye; doppio; breve; con panna; piccolo; long black; oolong; darjeeling; assam; jasmine tea; white tea; lapsang souchong; sencha; genmaicha; hojicha; masala chai; yerba mate = mate; kombucha',
    'cafe de olla; cafe bombon; cafe cubano = cuban coffee; cortadito; galao; mazagran; einspanner; wiener melange = melange; kaffeost; egg coffee; yuanyang; kopi luwak; kopi tubruk; bulletproof coffee; dirty chai; london fog; teh tarik; thai iced tea; pu erh; gyokuro; kukicha; bancha; tieguanyin; da hong pao; keemun; ceylon; silver needle; white peony; butter tea = po cha; sweet tea; arnold palmer; sahlab; karak; noon chai = kashmiri chai = pink tea; qahwa; cascara']
);
