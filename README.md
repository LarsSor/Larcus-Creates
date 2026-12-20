# Larcus-Creates

## MINED (first game)

A 1v1 "name something rare" race to the bottom of the world, in chunky 8-bit pixel art.
You and your opponent (an online rival, or a friend on the same screen) each ride a rustic mine cage
down your own shaft, side by side. Your cage stays put on screen and the world flies past,
through ten layers: topsoil, fossil beds full of giant bones, a glowworm grotto, a forest of
giant glowing mushrooms, frozen ice caves, a crystal geode, a buried lost city, magma veins,
a dragon's hoard of gold, and finally a starfall abyss.

**How a round works: dig deeper.** A prompt appears, like *Name a flavour of ice cream*.
Your miner steps out of the cage and digs a tunnel into the shaft wall. Veins of every
rarity wait in the rock along its path, glinting: Coal close by, then Copper, Silver, Gold,
and Diamond furthest in and deepest. The tunnel slopes down from vein to vein, winding
under boulders, so a rarer answer literally takes you further and deeper. Gold and Diamond
veins sit in open caverns that burst open when you break through, and a cave-in leaves a
rubble-filled wrong turn behind. Then you choose:

- **Dig deeper:** your next answer must be **rarer** than the one you've banked.
- **Cash out** (the button): haul your vein back to the cage. Enter on an empty box does nothing.

**Get out before it comes down.** When the round's clock runs out, the mine collapses.
Cashing out means hauling your ore back to the cage, and that takes longer the deeper you
are (Coal about a second, Gold about three and a half). It only counts once you're back in
the cage. Near the end the roof starts coming down at the far end of your tunnel and sweeps
towards the shaft, reaching it just as the clock hits zero, a little faster than you can haul
ore. If it reaches you, you're **caught**: the blast throws you back into your cage, the bag
bursts and the ore is buried (a few gems stay glinting in the rubble). A **LEAVE** notch on the clock shows the last moment you can set off and make
it. The deeper you are, the more the screen trembles; as you get close to that notch, rock
falls, props crack, lanterns gutter, tremors jolt the shaft, your heartbeat kicks in and the
edges of the screen pulse red.

An answer of the **same** rarity as your vein just leaves you where you are (the clock keeps
running). An answer that isn't in the mine is never a cave-in: you just keep guessing ("Did you
mean...?" helps with typos and half-answers, and "bald" counts for "Bald cat" when the
prompt is about cats). If a dig is less rare, repeats a less rare answer, or hits an
answer your opponent already dug ("mined out"), the tunnel **caves in** and you lose what you banked.
**Every vein in your tunnel adds up** when you get it home: Copper, then Gold, then Diamond scores
30 + 75 + 100 = 205. So it pays to start common and work your way rarer, one vein at a time,
but every extra dig is one more chance of a cave-in that buries the lot. The further in you are, the
creakier it gets: timber frames, lanterns, cracks, falling dust and pebbles. A cave-in
brings the roof down from the far end back to the shaft while your miner runs for it. Diamond is as deep as it goes, so you cash
out automatically.

Each vein you get home scores points; your rarest one drops your cage:

| Tier | Example (ice cream) | Points | Drop |
| --- | --- | --- | --- |
| Coal | vanilla | 10 | 22 m |
| Copper | rocky road | 30 | 40 m |
| Silver | pistachio | 50 | 60 m |
| Gold | matcha | 75 | 85 m |
| Diamond | lavender honey | 100 | 115 m |

Your score is the points added up (a perfect round, Coal through Diamond, is 265; with Classic
rules, one answer per prompt, a Daily 7 is out of 700). You have 30 seconds per prompt
for all your digs; when time runs out you cash out whatever you've banked. Then each
answer's rarity bursts out over its cage, you see both tunnels' paths (e.g. *Vanilla →
Pistachio → ~~Mint~~ Cave-in*), the miners pull their levers and the cages ease down. Your
old tunnels stay in the shaft walls on the way down.

Prefer the original? **Rules: Classic** gives one answer per prompt, no pushing your luck.

The prompt sits at the top of the screen and the answer box at the bottom, with the
two miners in the middle.

- **Match length:** Daily 7 (the same 7 prompts for everyone today; signed in, it's the
  Daily Mineshaft with a leaderboard, below), or 8, 12 or 20 prompts.
- **Weather:** every time you open MINED there's new weather above the mine: clear,
  overcast, fog, windy, rain, thunderstorm, hail, snow, blizzard, ice storm, sandstorm,
  heat wave, tornado, meteor shower or northern lights. It fits the season, is never the
  same as your last visit, and is scenery only (it never changes the game). The menu shows
  it ([js/weather.js](js/weather.js)).
- **Days:** a new day (for the Daily 7) starts at midnight Eastern time, for everyone at once.
- **Topics:** mixed, or one of Food & Drink, Animals & Nature, Places, Pop Culture, Sport,
  Everyday Stuff, Science & History.
- **Opponents:** **Online 1v1** (a rival matched to your level; when few players are online
  you're matched with a practice miner so you never wait, as the little ⓘ by the button says) or a friend on the same screen (you take turns;
  Player 1's answer stays hidden until Player 2 has answered).
- **Typing is forgiving:** case, accents, plurals, "the", "&" and small typos are all fine,
  and many answers have aliases (e.g. "sausage dog" counts as dachshund).
- **Bonuses:** a streak of valid answers and answering within 6 seconds both add extra metres.
- **Your mouse is a lantern.** Move it around to light up the dark caves.
- **A new map every match.** The depth gauge on the right shows both explorers.

### Ranked

**Play Ranked** (top of the menu) is always the same format: 7 prompts, Dig deeper, mixed
topics, against a rival at your rank. Your rating goes up when you win and down when you
lose: more for beating a stronger rival or winning by a lot, less for a narrow win. The
first 5 games are **placement** games, then you get a rank:

Coal III, II, I → Copper → Silver → Gold → Diamond (each III, II, I, 100 rating apart) → **Obsidian**.

Everyone starts at 1000 (Copper II). Reaching a rank for the first time pays out ore, and
ranked matches earn the normal haul too. Leaving a ranked match early counts as a loss.
For now your rival is an AI miner that plays like a player of its rating (it's sharper, greedier
and better at timing its escape the higher you go). `Ranked.findOpponent()` in
`js/ranked.js` is the one place to swap in real players later, e.g. racing a recorded run
of someone near your rating on the same prompts. Your rank is saved on this device.

### The Trading Post (cosmetics)

Every answer you give earns one ore of its rarity: Coal, Copper, Silver, Gold or Diamond.
Beating your rival earns a bonus ore (Copper, Silver or Gold, the stronger the rival), and your
first Daily 7 of the day earns a Gold. You start with a small stash.

Spend ores in the **Trading Post** (from the menu or the results screen) on hats, faces,
outfits, cages, pets, trails left behind as you ride down, and flags. Click an item to try
it on in the live preview before you buy. The smelter turns 4 of an ore into 1 of the next,
so even Diamond items are within reach. Rivals dress up at random, mostly in everyday gear.
Your ores, items and rank are saved in your browser on this device.

There are 88 items in all, plus **Titles** shown under your name on your player card. Each item
has a rarity, set by its price in Diamonds (with the smelter's 4-to-1 rate):

| Rarity | Worth | Takes about |
|---|---|---|
| Common / Rare | under 1.5 Diamonds | a few matches |
| Epic | up to 10 Diamonds | an evening |
| Legendary | 12–90 Diamonds | days of digging |
| Mythic | 110–160 Diamonds | a week or more |

The top gear is animated: glowing helmets, a Halo, a Crown of Embers, the rainbow Starfall
Crown, a scanning Laser Visor, shimmering Molten, Aurora and Galaxy outfits, Magma, Void and
Sunforged cages that pulse with rising motes, a Phoenix and a Crystal Dragon, and ember, coin,
ghostfire, lightning and starfield trails. Pick an item you can't afford yet and a bar shows how
far along you are, counting the lower ores you could smelt up.

### Accounts and cloud saves

You can play straight away as a guest: progress is saved in your browser, on that device.
Press **Sign in to save** on the menu, enter your email, and click the link we send (no
password). Your ores, items, title and rank are then saved to your account and follow you
to any device. A brand-new account can bring what you earned as a guest on that device, up
to about 3 matches' worth (150 Coal, counting each ore as 4 of the one below). You pick a miner name (2 to 14 characters, unique, nothing rude),
which rivals see in matches.

This runs on [Supabase](https://supabase.com): sign-in by email link, plus a database with
one row per player (`profiles`). Its security rules only let a player read their own row.

**The server keeps the books.** A player can change only their name and what they're
wearing. Ores, items and rank can only be changed by the database functions in
[supabase/referee.sql](supabase/referee.sql), which check everything first:

- `mined_buy` and `mined_smelt`: the Trading Post and the smelter, at the prices in
  `supabase/shop_items.sql`.
- `mined_start_match` gives every signed-in match a ticket, and picks the rival's rating.
- `mined_finish_match` pays a ticket once: one ore per answer (no more answers than prompts,
  and no impossibly fast matches), plus the win bonus, the Daily 7 Gold and rank rewards,
  which it works out itself. It also moves your ranked rating.

The game does each of these at once on your screen, then takes the server's answer. Until
Stage 2 part B, the game still reports which answers you gave. Part B moves the
re-checking of every answer onto the server too.

Setting up a new Supabase project: run `supabase/setup.sql`, then `supabase/shop_items.sql`,
then `supabase/referee.sql`, then `supabase/live.sql`, then `supabase/friends.sql`, then `supabase/daily.sql`, then `supabase/cups.sql`, then `supabase/parties.sql` (SQL Editor → New query → Run). After changing items or prices in
`js/cosmetics.js`, run `node tools/make_shop_sql.js` and paste `supabase/shop_items.sql` in again.
The public (publishable) key in `js/cloud.js` is meant to be in website code; the secret
keys and the database password never go in this repo. If Supabase can't be reached, the
game still works as a guest. What we store is explained in [privacy.html](privacy.html).

### Live 1v1 (being built)

Real players against each other, in steps:

1. **One answer checker.** [js/judge.js](js/judge.js) is used by the game and by the
   referee, a Supabase Edge Function ([supabase/functions/referee](supabase/functions/referee/index.ts))
   that reads the checker, prompts and answer banks from the website. Deploy it with
   `npx.cmd supabase functions deploy referee --remote=hvqaqavqedzlbpyzdenb --no-verify-jwt --use-api`.
2. **Matchmaking** ([supabase/live.sql](supabase/live.sql)). A signed-in player looks for
   someone waiting for the same kind of match near their rating for up to 15 seconds (the
   allowed gap widens as they wait), then gets an AI miner. Paired players meet on a
   Supabase Realtime channel and start once each sees the other. It's on for every
   signed-in player; open the game once with `?live=0` to switch it off in that browser
   (`?live=1` switches it back on).
3. **Live rounds run by the server** ([live.js](supabase/functions/referee/live.js)). The
   referee picks the prompts, so both players get the same ones, checks every dig, and
   ends a round only when both are done or the clock runs out. Both players may give the
   same answer.
4. Results, ratings and payouts from the server, and forfeits when someone drops out (next).

### Friends

Signed-in players have a **Friends** button next to their name ([js/friends.js](js/friends.js),
[supabase/friends.sql](supabase/friends.sql)). Find a miner by name and send a request; once
they accept you're friends. The list shows who's online (the game checks in every few
seconds while it's open). **Challenge** a friend to a live match with your menu settings
(match length, topic, rules): they get a pop-up and have a minute to accept, then the
referee runs the match like any live 1v1. Friendly matches are never ranked. The game only
ever sees miner names, never account ids. After a friendly match, **Rematch** asks your friend
for another with the same settings (if they pressed it first, you join theirs).

### The Daily Mineshaft (daily tournament)

Signed in, the Daily 7 is the **Daily Mineshaft** ([js/daily.js](js/daily.js),
[supabase/daily.sql](supabase/daily.sql)): everyone digs the same 7 prompts, one run a day,
and a new mineshaft opens at midnight Eastern time. The referee runs it like a live match
(every answer checked on the server, the same 30-second clock), so the scores are real.
Today's leader digs beside you: their finished run plays back in the other shaft, vein by
vein at the moments they dug them (only how rare until the reveal). Finished runs go on
today's leaderboard, ranked by score, then veins dug, then who finished first; anyone can
look, and your friends are marked. Every dig is kept by the referee as it happens, so a
reload or a closed tab loses nothing: the Daily button turns into **Continue** and picks the run up where it stands.
Its clock keeps running meanwhile (a prompt that times out while you're away scores
nothing), so reloading never buys time or a fresh start. Tournament runs work the same way.
Guests play today's 7 against an AI miner, off the board.

### Tournaments with friends

Signed in, the **Tournaments** strip on the menu hosts two kinds.

**Mineshaft (any time)** ([js/cups.js](js/cups.js), [supabase/cups.sql](supabase/cups.sql)): pick the prompts
(8, 12 or 20), rules, topic and how long it stays open (1 hour, 1 day or 3 days), and invite
up to 15 friends. Everyone digs the same prompts, one run each, any time before it closes,
and the referee runs every run like the Daily Mineshaft, with the leader so far digging
beside you. The standings rank finished runs by score, then veins, then who finished first;
the host can end it early. Free miners may host 3 of these a week.

**Bracket (live, together)** ([js/party.js](js/party.js), [supabase/parties.sql](supabase/parties.sql)),
for a group of friends in the same room: the host opens a lobby and reads out its 4-letter
room code (anyone signed in joins with **Join code**; friends can also be invited). Start
shuffles up to 16 players into a knockout bracket; spare places are byes, straight through
to round 2. Every match in a round is a live 1v1 run by the referee, all at once, each on
their own device, and the bracket fills in as they end, up to the champion. Bracket matches
can't tie: more veins wins, then faster cash-outs. If a match is stuck for 2 minutes, the
host can hand it to a player.

**2v2 bracket (live)** works the same way with teams of two (an even number of players, at
least 4). Teams fill in as people join; the host can shuffle them or tap two players to swap
them before Start. The host picks the 2v2 mode for the whole bracket: **Combined** (a tunnel
each, the team's scores added, and teammates can't give the same answer) or **Relay** (one
shared tunnel, teammates take turns digging, and both must press Cash out to bank it).

### Run it

No install needed. Just open `index.html` in a browser.

In VS Code: install the **Live Server** extension, right-click `index.html` and pick
**Open with Live Server**. The page reloads automatically when you save a file.

### Where things are

| File | What it does |
| --- | --- |
| `index.html` | The page: menu, game screen, results. |
| `css/style.css` | The 8-bit look: pixel borders, buttons, HUD and question panels (font sizes on an 8px grid). |
| `css/pixel-font.css` | The 'Mined Pixel' web font, generated by `tools/make_font.py`. Don't edit by hand. |
| `js/prompts/r2/*.js` | The prompts in play now (rotation 2), one file per topic. See *Prompt rotations* and *Adding prompts* below. |
| `js/prompts/*.js` | Rotation 1's prompts: kept, but not loaded. |
| `js/banks/` | Big answer lists from Wikidata, made by `tools/build_banks.py`: rotation 1 in `js/banks/`, rotation 2 in `js/banks/r2/`. Don't edit by hand. |
| `tools/build_banks.py` | Builds the banks: extra answers for the handwritten prompts, plus new prompts like *Name a footballer who has played for Liverpool*. Run `python tools/build_banks.py --rotation 2`. |
| `tools/check_prompts.js` | Checks a folder of prompt files for repeated prompts, answers listed twice and missing tiers: `node tools/check_prompts.js js/prompts/r2`. |
| `js/theme.js` | The mining theme: pixel size, drop distance and speed, darkness, lantern size, layers, minerals, creatures, colours. Copy it to make a new theme. |
| `js/cosmetics.js` | The Trading Post catalogue (every item, its pixel sprite and price) and your saved ores. |
| `js/ranked.js` | Ranked: rating maths, rank names, placement, rank-up rewards, and who you play. |
| `js/shop.js` | The Trading Post screen: live preview, try-on, buying, smelter. |
| `js/cloud.js` | Accounts and cloud saves: email sign-in, the miner name, syncing your progress with Supabase. |
| `supabase/setup.sql` | Creates the players table and its security rules in Supabase (run once). |
| `supabase/shop_items.sql` | The Trading Post price list for the server, made by `tools/make_shop_sql.js`. Don't edit by hand. |
| `supabase/live.sql` | Live 1v1 matchmaking: the waiting list and the pairing rules. |
| `supabase/friends.sql` | Friends, who's online, and friendly challenges. |
| `js/friends.js` | The Friends panel and the challenge pop-up. |
| `supabase/daily.sql` | The Daily Mineshaft: daily runs and the leaderboard. |
| `js/daily.js` | The Daily Mineshaft note on the menu and the leaderboard panel. |
| `supabase/cups.sql` | Hosted tournaments: hosting, invites, runs and standings. |
| `js/cups.js` | The Tournaments strip on the menu, hosting one, and the standings. |
| `supabase/parties.sql` | Party brackets: lobby, room codes, invites, the bracket and byes. |
| `js/party.js` | The party strip on the menu, joining with a code, the lobby and the bracket. |
| `supabase/stats.sql` | Play statistics: the events table, and ready-made reports (listed at the top of the file). |
| `js/stats.js` | Sends the anonymous play statistics. Only counts on minedgame.ca, not when testing on your computer. |
| `js/weather.js` | What day it is (Eastern time) and this visit's weather (it changes again when you come back up after a match). |
| `js/judge.js` | The answer checker, shared by the game and the server's referee. |
| `supabase/functions/referee/` | The referee Edge Function (live 1v1). |
| `supabase/referee.sql` | The server keeps the books: locks ores, items and rank, and adds the shop, smelter and match-payout functions. |
| `tools/make_shop_sql.js` | Writes `supabase/shop_items.sql` from `js/cosmetics.js`. Run `node tools/make_shop_sql.js` after changing prices. |
| `privacy.html` | What we store about signed-in players, and why. |
| `js/font.js` | The two bitmap fonts (3x5 and 5x7), drawn as rows of `#`. |
| `js/pixel.js` | Draws pixel text with those fonts and makes sprites. |
| `js/sfx.js` | Chiptune sound engine (Web Audio, no files) and the Sound on/off buttons. |
| `js/music.js` | Background chiptune: "Lantern Light" (menu), "Deep Shaft" (rounds, builds up as the clock runs down) and "Trading Post" (shop), plus the Music on/off buttons. |
| `js/home.js` | The home screen: the menu over the live mine, the gold MINED logo, How to Play. |
| `js/game.js` | Pixel-art world generator, game rules, the AI rivals, lighting and all drawing. |
| `tools/make_font.py` | Turns the 5x7 font in `js/font.js` into `css/pixel-font.css`. Run `python tools/make_font.py` after changing the font. |
| `.github/workflows/pages.yml` | Publishes the game to GitHub Pages when something is merged into `main`. |

### Play online: https://minedgame.ca

The game is hosted on GitHub Pages, at our own domain **[minedgame.ca](https://minedgame.ca)**.
Each merge into `main` publishes it automatically (Settings → Pages → Source: **GitHub Actions**).

The domain is registered with Cloudflare, whose DNS points it at GitHub: four `A` records for
`minedgame.ca` (185.199.108.153, .109.153, .110.153, .111.153) and a `CNAME` for `www` to
`larssor.github.io`, all set to **DNS only** (not proxied) so GitHub can issue the HTTPS
certificate. The custom domain and **Enforce HTTPS** are set in Settings → Pages. The old
address, `https://larssor.github.io/Larcus-Creates/`, forwards to the new one.

If the domain ever changes, also update Supabase → Authentication → URL Configuration
(Site URL and Redirect URLs), or sign-in links won't bring players back to the game.
Note: GitHub only offers Pages for *private* repos on a paid plan (Pro/Team). On a free
account the repo needs to be public for Pages to work.

### Prompt rotations

The prompts come in rotations of about 100. Only one is in play: `index.html` loads its
prompt files and its banks index. Now that's rotation 2 (`js/prompts/r2/*.js` and
`js/banks/r2/index.js`). Rotation 1 (`js/prompts/*.js` and `js/banks/index.js`) is still in the
project, untouched; to bring it back, point those script tags at it again. The Daily 7 and the
referee follow whatever `index.html` loads (redeploy the referee after a switch, so it reads the
new set straight away). Players' saved stats and history aren't affected.

### Adding prompts

Each prompt in `js/prompts/r2/*.js` is one line:

```js
['Food & Drink', 'Name a flavour of ice cream',
  'vanilla; chocolate; strawberry',          // Coal: the obvious answers
  'rocky road; cookie dough',                // Copper
  'pistachio; rum and raisin',               // Silver
  'matcha = green tea; dulce de leche',      // Gold
  'lavender honey; black sesame'],           // Diamond: the really niche ones
```

- Separate answers with `;`. Join spellings of the same answer with `=`, e.g.
  `united kingdom = uk = britain`. The first one is what players see.
- The topic must be one of the seven names above, or it won't show up in the Topics menu.
- The tiers are best guesses at how common each answer is. If one feels too easy or too
  rare, just move it to another tier.

### The big answer lists (js/banks/)

`python tools/build_banks.py` asks Wikidata (through QLever, a fast copy of it) for long lists:
every band, footballer, dog breed and so on, with how famous each one is. It then writes:

- **extra answers** for the handwritten prompts. Your handwritten answers always win;
  new ones get a tier from how famous they are.
- **new prompts** made by filtering those lists, e.g. *Name a Fire-type Pokemon* or
  *Name a country starting with S*. Their tiers come from fame: the most famous few are Coal,
  the obscure ones Diamond. Prompts where most people couldn't name a few answers are skipped.

The game only reads the files, so it keeps working even when Wikidata is down. Rerun the
script now and then to pick up new players, bands and so on (`--cached` rebuilds from the last
download without going online). Wikidata's data has quirks, so if a list looks wrong, fix the
filter in the script or delete that file from `js/banks/r2/` and its line from `js/banks/r2/index.js`.
`--rotation 2` builds rotation 2 (its own lists are the `R2_...` ones in the script); without it,
the script builds rotation 1.
