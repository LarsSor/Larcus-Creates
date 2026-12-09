# LIFLE

A daily browser game: live one whole human life in about two minutes.

You pass through four life stages: **Kid (7)**, **Teen (16)**, **Adult (35)** and **Elderly (80)**.
Each stage asks one question, and you score by answering the way a typical person *of that age*
would. "What's your favourite thing to do?" wants "playing" from a kid and "gardening" from a grandparent.

- Every day has a new set of four questions, the same for everyone (like Wordle).
- One life per day. Coming back the same day shows your results and a countdown to the next LIFLE.
- Each stage scores out of 100 (400 total), with a rating ("Gifted Kid", "Wise Elder"), a percentile
  and a life title. **Share** copies an emoji summary.

## Run it

Plain HTML, CSS and JavaScript, no build step. In VS Code, right-click `lifle/index.html` and pick
**Open with Live Server** (or just open the file in a browser).

To replay today while testing, run this in the browser console and reload:
`localStorage.removeItem('lifle-save-v1')`

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page: menu, stage screen, results, how-to-play panel. |
| `style.css` | Layout, buttons, eyelids, points flash and all the scene animations. |
| `prompts.js` | The question bank: 30 prompts per stage, each with accepted answers and points. |
| `scenes.js` | The four first-person scenes (playground, skatepark, office desk, bingo hall), drawn as SVG. |
| `game.js` | Daily prompt picking, forgiving answer matching, scoring, percentile, saving, and the whole flow. |

## Adding or editing prompts

Each prompt in `prompts.js` looks like this:

```js
["What's your favourite thing to do?",
  "Playing, play, play games = 100 | Video games, gaming, minecraft = 90 | Toys, lego = 85 | Taxes = 5"],
```

- Groups are separated by `|`, and each ends with `= points`. The first word of a group is what
  players see (for example as the "best answer").
- Exactly one group scores 100. Other good answers score 40 to 90. Off-age answers can be listed at 0 to 10.
- Matching ignores case, punctuation, plurals and simple word forms (play / playing / played), and allows
  one typo in longer words. A group matches if its words appear anywhere in the answer. If one match sits
  inside a longer one ("games" inside "video games"), the longer one wins.
- Don't use commas, `|` or `=` inside an answer.

Each stage cycles through its prompts in a fixed shuffled order, one per day, so nothing repeats for
30 days. Adding prompts changes that order, so add them before launch, or expect the days to reshuffle.

## The percentile

There is no server yet, so "better than N% of players" is estimated from a built-in bell curve in
`percentile()` in `game.js`. That one function is the only thing to replace when a real leaderboard exists.
