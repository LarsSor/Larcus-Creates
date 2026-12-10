# Optional real recordings

LIFLE makes its background sounds in code, but it never fakes a human voice
(that always sounds robotic). Human sounds only play if you add real
recordings here; until then the game shows the words on screen. To add one:

1. Save it as an `.mp3` named after the sound, e.g. `cry.mp3` or `cafe.mp3`.
2. Add the name (without `.mp3`) to `sounds.json`, e.g. `["cry", "cafe"]`.

A recording always replaces the made-in-code version of the same name.

| Name | What it replaces |
| --- | --- |
| `cry` | the newborn's cry (default: a soft piano chord) |
| `heartbeat`, `whoosh`, `chime`, `click` | one-off sound effects |
| `doctor1` | the doctor saying "It's a healthy baby!" (nothing plays without it) |
| `bingo-call` | a bingo caller, played with each new ball (default: a soft ball drop) |
| `playground`, `musicbox`, `party`, `skatepark`, `hallway`, `lofi`, `apartment`, `cafe`, `concert`, `office`, `kitchen`, `traffic`, `sideline`, `bingo`, `garden`, `fireside`, `hospital` | a scene's background sound (looped) |

Only use recordings you have the right to share (your own, or CC0 / public domain).
Recordings load only when the game is served over http(s), not opened as a file.
