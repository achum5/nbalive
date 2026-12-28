# nbalive

A home page for watching the NBA: live scores ranked by excitement, the nightly recap and highlights for every day, box scores, play by play, shot charts, standings, stats, news and a daily guide. Works as a phone app from the Home Screen.

- `index.html`, `app.js`, `style.css`: the site. Scores and stats come from ESPN's public feeds.
- `excite.js`: the excitement score, 0 to 100. If you change it, copy it to `push/excite.js` too.
- `sw.js`, `manifest.webmanifest`: make it installable and show notifications. When you change the site, raise the `v=` numbers in `index.html` and `sw.js`.
- `data/guide/YYYY-MM-DD.json`: the daily guide, one file a day.
- `data/videos.json`: YouTube ids for recaps and highlights, filled in by `tools/videos.mjs` through GitHub Actions.
- `data/config.json`: the notification server's address.
- `games.json`: NBA.com game numbers for 2026-27 (from sportsdataverse), used for League Pass links.
- `push/`: the notification server, a Cloudflare Worker.
