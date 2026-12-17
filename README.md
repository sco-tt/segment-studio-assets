# segment-studio-assets

Public files that the Segment Studio desktop app loads at runtime, served by GitHub Pages at
https://sco-tt.github.io/segment-studio-assets/

- `index.html`: the YouTube embed host. The app puts it in an iframe and controls the player through
  `postMessage`, because YouTube refuses many embeds inside the desktop app's own page (Error 153).
- `technical-warm-up/warm-ups.json`: the Technical Warm Up exercises that start a Practice Session. The app
  downloads this file once per launch and keeps the last good copy for when it's offline.

This repo stays public so GitHub Pages can serve it; the app's own repo can then be private.

## Technical Warm Up

Exercises are grouped by instrument. In Settings, the app lets you pick an instrument, turn exercises on or
off, change how long each runs and put them in order. Each session plays one random item (key) from every
exercise that's on.

```jsonc
{
  "schemaVersion": 1,                  // the app refuses a version it doesn't know
  "instruments": [
    {
      "id": "piano",                   // ids are what the app saves in its settings, so don't rename them
      "name": "Piano",
      "exercises": [
        {
          "id": "major-scales",
          "type": "scale",             // "scale" or "chords"; the app skips types it doesn't know
          "name": "Major scales",      // shown in Settings and the session setup
          "durationSec": 150,          // default length, which Settings can change
          "scaleName": "Major",        // scale only: the card reads "Db Major"
          "diagram": "keyboard",       // scale only, optional: draws a keyboard with the notes
          "formula": [0, 2, 4, 5, 7, 9, 11, 12], // scale only, optional: checked by the script below
          "source": "https://…",       // optional
          "items": [
            { "key": "Db", "altKey": "C#", "notes": ["Db", "Eb", "…", "Db"],
              "fingering": { "lh": [3, 2, 1, 4, 3, 2, 1, 3], "rh": [2, 3, 1, 2, 3, 4, 1, 2] } }
          ]
        },
        {
          "id": "seventh-chord-arpeggios",
          "type": "chords",
          "name": "Seventh-chord arpeggios",
          "durationSec": 180,
          "pattern": "1-3-5-7, 3-5-7-9, then back down", // chords only, optional: shown under the chords
          "items": [{ "key": "C", "chords": ["Cmaj7", "Cm7", "C7"] }]
        }
      ]
    }
  ]
}
```

`fingering` is optional, and so is `lh` inside it. The card says when a hand isn't listed.

Check the file before pushing (Node 18 or later, no install):

```sh
node scripts/check-warm-ups.mjs
```

It checks the shape, that every scale matches its formula and starts and ends on its key, that seven-note
scales use each letter once, that fingerings have one finger per note, and that each exercise covers the 12
keys once.

### Sources
- Major scales: https://www.pianoscales.org/major.html, with F# major's 7th corrected to E#.
- Minor blues scales: notes from https://www.pianoscales.org/blues.html; right-hand fingering from the
  calebnei.com "Minor Blues Scales Piano Fingerings" chart (its flat-named rows matched by pitch, e.g. Abm is
  G#). That chart lists no left-hand fingering.
