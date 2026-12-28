// Rates finished games by how the ending actually played out, so a one-point thriller that ended
// with free throws still scores high. Saves to data/replays.json as { gameId: [score, closest margin in the last minute] }.
import { readFile, writeFile } from 'node:fs/promises';
import '../excite.js';
const { read, rate } = globalThis.Excite, API = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/', MAX = 60;
const et = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
const secs = s => { const p = String(s || '0').split(':').map(Number); return p.length > 1 ? p[0] * 60 + p[1] : p[0]; };
export function replay(g, plays) {
  const xs = [], margins = []; let last = null;
  for (const p of plays) {
    const q = p.period?.number, left = secs(p.clock?.displayValue), m = p.homeScore - p.awayScore; if (!q || !Number.isFinite(m)) continue;
    if (q > 4 || (q === 4 && left <= 300)) {
      const live = { ...g, state: 'in', period: q, clock: left, away: { ...g.away, score: p.awayScore }, home: { ...g.home, score: p.homeScore } };
      xs.push(rate(live, margins).x); if (q > 4 || left <= 60) last = Math.min(last ?? 99, Math.abs(m));
    }
    margins.push(m);
  }
  if (xs.length < 5) return null;
  const top = [...xs].sort((a, b) => b - a).slice(0, Math.ceil(xs.length / 4)), avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  return [Math.round(Math.max(rate(g).x, .7 * avg(top) + .3 * avg(xs))), last];
}
if (process.argv[1]?.endsWith('replays.mjs')) {
  const file = new URL('../data/replays.json', import.meta.url), out = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'));
  const j = async u => { const r = await fetch(API + u); if (!r.ok) throw Error(r.status + ' ' + u); return r.json(); };
  let n = 0;
  for (let i = 0; i < 100 && n < MAX; i++) {
    const d = et(Date.now() - 6 * 36e5 - i * 864e5); if (d < '2026-10-20') break;
    if (i > 2 && out['d' + d]) continue;
    let games; try { games = ((await j(`scoreboard?dates=${d.replaceAll('-', '')}&limit=50`)).events || []).map(read); } catch (e) { console.log(e.message); continue; }
    let left = 0;
    for (const g of games) {
      if (g.off || out[g.id]) continue; if (g.state !== 'post' || n >= MAX) { left++; continue; }
      try { const v = replay(g, (await j('summary?event=' + g.id)).plays || []); if (v) { out[g.id] = v; n++; console.log(d, g.away.code, g.away.score, g.home.code, g.home.score, 'final-only', rate(g).x, '->', v.join(' / ')); } } catch (e) { left++; console.log(e.message); }
      await new Promise(r => setTimeout(r, 250));
    }
    if (!left && i > 1) out['d' + d] = 1;
  }
  if (n) await writeFile(file, JSON.stringify(out) + '\n');
  console.log(n, 'games rated');
}
