# LIFLE

A daily browser game: live one whole human life in about two minutes.

You pass through five life stages: **Kid (7)**, **Teen (16)**, **Young Adult (25)**, **Older Adult (45)**
and **Elderly (80)**.
Each stage asks one question, and you score by answering the way a typical person *of that age*
would. "What's your favourite thing to do?" wants "playing" from a kid and "gardening" from a grandparent.

- You type your name first. You're born (eyes opening on doctors above you), and the game uses your
  name throughout: the birthday banner, the stage label, captions, results and the share text.
- Every day has a new set of five questions, the same for everyone (like Wordle). There are 40 per stage (200 in all).
- Every day also mixes a new set of places: each stage has several scenes, and each day picks one per
  stage (never the same one two days running). Everyone sees the same places on the same day.
- Everything has sound: a calm ambience per scene, a soft piano moment at birth, a slowing heartbeat at the end,
  and the rattle of the bingo cage. It is all generated in code, with no audio files. The 🔊 button mutes it.
- You have **30 seconds** per question (5 words max). The bar turns amber at 10s and red at 5s; when it runs out,
  whatever you've typed is sent (an empty box scores 0). The clock pauses if you switch tabs.
- The scenes are lit like a film: a glow from each light source, sun shafts and lens flare outdoors,
  dust and pollen drifting through the light, embers by the fire, and fine film grain (`fx.js`).
- One life per day. Coming back the same day shows your results and a countdown to the next LIFLE.
- Each stage scores out of 100 (500 total), with a rating ("Gifted Kid", "Wise Elder"), a percentile
  and a life title. The results also show the other popular answers for each question.
- Your stats are kept on your device: lives lived, daily streak 🔥, best and average score.
- **Share** opens the share sheet on phones (or copies to the clipboard on computers): an emoji summary with your streak.

## Run it

Plain HTML, CSS and JavaScript, no build step. In VS Code, right-click `lifle/index.html` and pick
**Open with Live Server** (or just open the file in a browser).

To replay today while testing, run this in the browser console and reload:
`localStorage.removeItem('lifle-save-v2')`

Sound starts after the first click (browsers require that). Background sound is made in code and
kept to things code can make convincingly: rain, fire, wind, room hum, footsteps, cups, soft piano.
Nothing fakes a human voice; spoken lines appear as captions. To add real recordings (a baby's cry,
the doctor, a bingo caller), see `sounds/README.md`.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page: menu, stage screen, results, how-to-play panel. |
| `style.css` | Layout, buttons, captions, points flash, scene layers and the shared scene animations. |
| `prompts.js` | The question bank: 40 prompts per stage, each with accepted answers and points. |
| `scenes/kit.js` | Drawing helpers every scene uses: people (who blink and breathe), trees, clouds, windows, gradients. Explains the scene format. |
| `scenes/birth.js` | The delivery room you are born into. |
| `scenes/kid.js` | Playground, bedroom at night, your 7th birthday party. |
| `scenes/teen.js` | Skatepark at sunset, school hallway, gaming setup. |
| `scenes/young.js` | Your first apartment, the coffee shop, a music festival. |
| `scenes/older.js` | Office desk, kitchen at dinner time, driving home in the rain, your kid's football match. |
| `scenes/elder.js` | Bingo night, your garden, by the fire. |
| `fx.js` | The cinematic look over every scene: colour grading, lighting, light shafts, lens flare, floating particles, film grain. Each scene's light is set in `LOOK`. |
| `audio.js` | All sound, made with the Web Audio API: ambiences, sound effects, speech. |
| `game.js` | Daily prompt and scene picking, answer matching, scoring, percentile, saving, eyelids and the whole flow. |

## Adding a scene

Add one to the right file in `scenes/` with `K.add('kid', { ... })` (see the top of `scenes/kit.js`).
A scene is a few SVG layers in a 1600 x 900 drawing, back to front. Each layer has a `depth` (how
much it moves with the mouse) and an optional `blur` (depth of field). `sound` names an ambience in
`audio.js`. Write `{NAME}` anywhere in the SVG to show the player's name. Adding a scene changes
which scene falls on which day, just like adding prompts. Give the new scene an entry in `LOOK` in
`fx.js` (where its light comes from, and which particles float in it), or it gets a plain default.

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
  one typo in longer words. Common synonyms count as the same word everywhere (mom / mum / mother,
  tv / telly, film / movie, uni / college...): see `SAME` in `game.js`. A group matches if its words appear anywhere in the answer. If one match sits
  inside a longer one ("games" inside "video games"), the longer one wins.
- Don't use commas, `|` or `=` inside an answer.

Each stage cycles through its prompts in a fixed shuffled order, one per day, so nothing repeats for
40 days. Adding prompts changes that order, so add them before launch, or expect the days to reshuffle.

## The percentile

There is no server yet, so "better than N% of players" is estimated from a built-in bell curve in
`percentile()` in `game.js`. That one function is the only thing to replace when a real leaderboard exists.
