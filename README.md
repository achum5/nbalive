# nbalive

Live NBA scores ranked by how exciting each game is right now.

- `index.html`: the page. It reads ESPN's public scoreboard feed every 15 seconds.
- `excite.js`: the excitement score, 0 to 100. Change the scoring here.
- `games.json`: NBA.com game numbers for the 2026-27 regular season, used for the watch links (from sportsdataverse).
- `logos/`: team logos by team code.

No build step. Any static host works, such as GitHub Pages.
