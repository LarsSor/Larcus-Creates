# Larcus-Creates

## Deep Delve (first game)

A 1v1 quiz race to the bottom of the world, in chunky 8-bit pixel art. You and your
opponent (a bot, or a friend on the same screen) each ride a rustic mine cage down your
own shaft, side by side. Every right answer drops your cage fast: it speeds up, rushes
through the layers and brakes to a stop. Your cage stays put on screen and the world
flies past. The layers go from topsoil with copper and coal, through clay, limestone
caves and granite, down to crystal caverns, magma veins and an ancient vault full of
diamonds.

- **Match types:** timed (60 or 90 seconds) or a fixed number of questions (7 or 12).
- **Opponents:** a bot (easy / normal / hard) or a friend on the same screen.
- **Controls:** Player 1 uses keys `1 2 3 4`, Player 2 uses `7 8 9 0`. You can also click or tap.
  **Your mouse is a lantern.** Move it around to light up the dark caves.
- **Scoring:** right answers drop you deeper. Answering several in a row, or quickly, drops you extra far.
  You collect the ore chunks in your shaft wall as you pass them. Creatures wait in the tunnels that
  join the two shafts: the first explorer to drop past one defeats it and takes the reward.
  A wrong answer brings a rockfall that stuns you for a moment and ends your streak.
- **A new map every match.** The depth gauge on the right shows both explorers.

### Run it

No install needed. Just open `index.html` in a browser.

In VS Code: install the **Live Server** extension, right-click `index.html` and pick
**Open with Live Server**. The page reloads automatically when you save a file.

### Where things are

| File | What it does |
| --- | --- |
| `index.html` | The page: menu, game screen, results. |
| `css/style.css` | Colours and layout of the menus and buttons. |
| `js/questions.js` | The question list. Add your own here (first answer = the right one). |
| `js/theme.js` | The mining theme: pixel size, drop distance and speed, darkness, lantern size, layers, minerals, creatures, colours. Copy it to make a new theme. |
| `js/game.js` | Pixel-art world generator, game rules, the bot, lighting and all drawing. |
| `.github/workflows/pages.yml` | Publishes the game to GitHub Pages when something is merged into `main`. |

### Play online (GitHub Pages)

Each merge into `main` publishes the game automatically.
One-time setup: in the repo go to **Settings → Pages** and set **Source** to **GitHub Actions**.
The link will be `https://larssor.github.io/Larcus-Creates/`.
Note: GitHub only offers Pages for *private* repos on a paid plan (Pro/Team). On a free
account the repo needs to be public for Pages to work.
