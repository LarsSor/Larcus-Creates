# Larcus-Creates

## Deep Delve (first game)

A 1v1 quiz race. Every right answer drills your mining explorer deeper down a
mineshaft. Deeper layers hold rarer, more valuable minerals, and your explorer
fights the creatures it meets on the way, all automatically. Whoever has the most loot
at the end wins.

- **Match types:** timed dig (60 or 90 seconds) or a fixed number of questions (7 or 12).
- **Opponents:** a bot (easy / normal / hard) or a friend on the same screen.
- **Controls:** Player 1 uses keys `1 2 3 4`, Player 2 uses `7 8 9 0`. You can also click or tap.
- **Scoring:** right answers dig you deeper. Answering several in a row or quickly digs extra far.
  A wrong answer jams your drill for a moment and ends your streak.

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
| `js/theme.js` | The mining theme: layers, minerals, creatures, colours, dig speed. Copy it to make a new theme. |
| `js/game.js` | Game rules, the bot, and the drawing of the mine. |
| `.github/workflows/pages.yml` | Publishes the game to GitHub Pages when something is merged into `main`. |

### Play online (GitHub Pages)

Each merge into `main` publishes the game automatically.
One-time setup: in the repo go to **Settings → Pages** and set **Source** to **GitHub Actions**.
The link will be `https://larssor.github.io/Larcus-Creates/`.
Note: GitHub only offers Pages for *private* repos on a paid plan (Pro/Team). On a free
account the repo needs to be public for Pages to work.
