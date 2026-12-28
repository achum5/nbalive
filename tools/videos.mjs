// Finds the NBA's nightly recap on YouTube, where each game starts in it, the top plays and wild finishes,
// and saves them to data/videos.json. (The NBA's single-game highlight videos are blocked in the US, so they're skipped.)
// Uses YouTube's public playlist feeds, which list the 15 newest videos each. Run by .github/workflows/videos.yml.
import { readFile, writeFile } from 'node:fs/promises';
const NAMES = { HAWKS: 'ATL', CELTICS: 'BOS', NETS: 'BKN', HORNETS: 'CHA', BULLS: 'CHI', CAVALIERS: 'CLE', CAVS: 'CLE', MAVERICKS: 'DAL', MAVS: 'DAL', NUGGETS: 'DEN', PISTONS: 'DET', WARRIORS: 'GSW', ROCKETS: 'HOU', PACERS: 'IND', CLIPPERS: 'LAC', LAKERS: 'LAL', GRIZZLIES: 'MEM', HEAT: 'MIA', BUCKS: 'MIL', TIMBERWOLVES: 'MIN', WOLVES: 'MIN', PELICANS: 'NOP', KNICKS: 'NYK', THUNDER: 'OKC', MAGIC: 'ORL', '76ERS': 'PHI', SIXERS: 'PHI', SUNS: 'PHX', 'TRAIL BLAZERS': 'POR', BLAZERS: 'POR', KINGS: 'SAC', SPURS: 'SAS', RAPTORS: 'TOR', JAZZ: 'UTA', WIZARDS: 'WAS' };
// uploads: the NBA channel's newest full-length videos. latest: everything it posts, Shorts included.
const LISTS = { recaps: 'PLaMWIRum7wA0', plays: 'PLfdv4i71uWHI', uploads: 'UULFWJ2lWNubArHWmf3FIHbfcQ', latest: 'UUWJ2lWNubArHWmf3FIHbfcQ' };
const TEAMS = Object.keys(NAMES).sort((a, b) => b.length - a.length).join('|');
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export const day = t => { const m = /([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/.exec(t.replace(/^.*\|/, '')) || /([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/.exec(t); const i = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1; return i < 0 ? '' : `${m[3]}-${String(i + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`; };
const plain = s => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
export const entries = x => [...x.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m => ({ id: /<yt:videoId>([\w-]{11})</.exec(m[1])?.[1], title: plain(/<title>([^<]*)</.exec(m[1])?.[1] || ''), desc: plain(/<media:description>([\s\S]*?)<\/media:description>/.exec(m[1])?.[1] || '') })).filter(e => e.id);
const pair = t => { const m = new RegExp(`\\b(${TEAMS}) (?:AT|VS\\.?|@) (${TEAMS})\\b`).exec(t.toUpperCase()); return m ? NAMES[m[1]] + NAMES[m[2]] : ''; };
export function chapters(desc) {
  const out = {};
  for (const m of desc.matchAll(/(?:^|\s)((?:\d+:)?\d{1,2}:\d\d)\s+([^\n]*?)(?=\s+(?:\d+:)?\d{1,2}:\d\d\s|\n|$)/g)) { const k = pair(m[2]); if (k) out[k] ??= m[1].split(':').reduce((a, b) => a * 60 + +b, 0); }
  return out;
}
export function sort(e, out) {
  const d = day(e.title), t = e.title.toUpperCase(); if (!d) return false;
  if (/NIGHTLY RECAP/.test(t)) { const c = chapters(e.desc || ''), isNew = !out.recaps[d]; out.recaps[d] ??= e.id; if (out.recaps[d] === e.id && Object.keys(c).length > Object.keys(out.chapters[d] || {}).length) { out.chapters[d] = c; return true; } return isNew; }
  if (/TOP \d* ?PLAYS OF THE NIGHT/.test(t)) { if (out.plays[d]) return false; out.plays[d] = e.id; return true; }
  if (/^FINAL \d/.test(t) && pair(t)) { const k = `${d}:${pair(t)}`; if (out.endings[k]) return false; out.endings[k] = e.id; return true; }
  return false;
}
if (process.argv[1]?.endsWith('videos.mjs')) {
  const file = new URL('../data/videos.json', import.meta.url), out = { recaps: {}, chapters: {}, plays: {}, endings: {}, ...JSON.parse(await readFile(file, 'utf8').catch(() => '{}')) };
  delete out.games;
  let added = 0, ok = 0;
  for (const [name, id] of Object.entries(LISTS)) {
    try { const r = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${id}`); if (!r.ok) throw Error(r.status); const l = entries(await r.text()); ok++; let n = 0; for (const e of l) if (sort(e, out)) { added++; n++; console.log('+', e.title); } console.log(name, l.length, 'listed,', n, 'new'); }
    catch (err) { console.log(name, 'feed failed:', err.message); }
  }
  if (added) { for (const k of Object.keys(out)) out[k] = Object.fromEntries(Object.entries(out[k]).sort((a, b) => b[0].localeCompare(a[0]))); await writeFile(file, JSON.stringify(out, null, 1) + '\n'); }
  if (!ok) process.exit(1);
}
