# segment-studio-assets

Public web pages that the Segment Studio desktop app loads at runtime, served by GitHub Pages at
https://sco-tt.github.io/segment-studio-assets/

- `index.html`: the YouTube embed host. The app puts it in an iframe and controls the player through
  `postMessage`, because YouTube refuses many embeds inside the desktop app's own page (Error 153).

This repo stays public so GitHub Pages can serve it; the app's own repo can then be private.
