// Sends NBA home's phone notifications. Runs free on Cloudflare Workers, once a minute.
// It makes its own keys the first time it runs, so there is nothing secret to set up.
import './excite.js';
const { read, rate } = globalThis.Excite;
const SITE = 'https://achum5.github.io', HOME = SITE + '/nbalive/', RAW = 'https://raw.githubusercontent.com/achum5/nbalive/main/data/';
const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

export async function keys(KV) {
  let k = await KV.get('vapid', 'json');
  if (!k) { const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); k = { pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)), jwk: await crypto.subtle.exportKey('jwk', p.privateKey) }; await KV.put('vapid', JSON.stringify(k)); }
  return k;
}
async function hkdf(salt, ikm, info, len) { const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']); return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8)); }
// RFC 8291 message encryption (aes128gcm)
export async function seal(sub, text) {
  const ua = un64(sub.keys.p256dh), auth = un64(sub.keys.auth), salt = crypto.getRandomValues(new Uint8Array(16));
  const me = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), pub = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey));
  const them = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: them }, me.privateKey, 256));
  const ikm = await hkdf(auth, secret, join(enc.encode('WebPush: info\0'), ua, pub), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), pub, body);
}
export async function vapid(k, endpoint) {
  const key = await crypto.subtle.importKey('jwk', k.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const part = o => b64(enc.encode(JSON.stringify(o))), head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: HOME })}`;
  return `vapid t=${head}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head)))}, k=${k.pub}`;
}
async function send(k, sub, msg) {
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { Authorization: await vapid(k, sub.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '1800', Urgency: 'high' }, body: await seal(sub, JSON.stringify(msg)) });
  return r.status;
}

const et = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));
// What's new since last time? done remembers what was already sent today.
export function news(games, done, now = Date.now()) {
  const out = [], once = (id, m) => { if (!done[id]) { done[id] = 1; out.push(m); } };
  for (const g of games) {
    if (g.off) continue;
    const vs = `${g.away.name} at ${g.home.name}`, teams = [g.away.code, g.home.code], tv = g.tv.length ? g.tv.join(', ') : 'League Pass', url = `#game-${g.id}`, sc = `${g.away.name} ${g.away.score}, ${g.home.name} ${g.home.score}`, { x, why } = rate(g);
    if (g.state === 'pre' && new Date(g.date) - now < 10 * 6e4 && new Date(g.date) - now > -20 * 6e4) once(`${g.id}t`, { k: 'tip', teams, tv: g.tv, url, tag: g.id, title: `${vs} tips off soon`, body: `On ${tv}`, safe: `On ${tv}` });
    if (g.state === 'in' && x >= 80 && g.period >= 3) once(`${g.id}h`, { k: 'hot', teams, tv: g.tv, url, tag: g.id, title: `Turn on ${vs}`, body: `${sc}, ${g.detail}. ${why.map(w => w.t).slice(0, 2).join('. ')}`, safe: `Rated ${x} right now. On ${tv}` });
    if (g.state === 'in' && g.period > 4) once(`${g.id}o${g.period}`, { k: 'ot', teams, tv: g.tv, url, tag: g.id, title: `${vs} is in ${g.period > 5 ? 'another ' : ''}overtime`, body: `${sc}. On ${tv}`, safe: `On ${tv}` });
    if (g.state === 'post') { if (done[`${g.id}s`]) once(`${g.id}f`, { k: 'final', teams, tv: g.tv, url, tag: g.id, title: `Final: ${sc}`, body: `Replay score: ${x}`, title2: `${vs} is over`, safe: `Replay score: ${x}` }); }
    else if (g.state === 'in') done[`${g.id}s`] = 1;
  }
  return out;
}
export const wants = (p, m) => !!p?.[m.k] && (!m.teams || (m.k === 'tip' || m.k === 'final' ? m.teams.some(t => (p.fav || []).includes(t)) : m.tv?.length || !m.teams.some(t => (p.local || []).includes(t))));

async function tick(env) {
  const subs = await env.KV.get('subs', 'json') || []; if (!subs.length) return;
  const day = et(Date.now() - 6 * 36e5), was = await env.KV.get('done', 'json') || {}, done = was.day === day ? { ...was } : { day, recap: was.recap, guide: was.guide }, before = JSON.stringify(done), msgs = [];
  const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${day.replaceAll('-', '')}&limit=50`);
  if (r.ok) msgs.push(...news(((await r.json()).events || []).map(read), done));
  if (new Date().getUTCMinutes() % 10 === 0) {
    const v = await fetch(RAW + 'videos.json').then(r => r.json()).catch(() => null), last = Object.keys(v?.recaps || {}).sort().pop();
    if (last && last !== done.recap) { if (done.recap) msgs.push({ k: 'recap', url: `#day-${last}`, tag: 'recap', title: 'The nightly recap is up', body: 'Every game from last night in one video.' }); done.recap = last; }
    if (done.guide !== day && (await fetch(`${RAW}guide/${day}.json`)).ok) { const g = await fetch(`${RAW}guide/${day}.json`).then(r => r.json()).catch(() => null); done.guide = day; if (g?.games?.length) msgs.push({ k: 'guide', url: '#games', tag: 'guide', title: "Today's guide is ready", body: String(g.headline || '') }); }
  }
  if (JSON.stringify(done) !== before || was.day !== day) await env.KV.put('done', JSON.stringify(done));
  if (!msgs.length) return;
  const k = await keys(env.KV), gone = new Set();
  await Promise.all(subs.flatMap(s => msgs.filter(m => wants(s.prefs, m)).slice(0, 6).map(async m => { const q = s.prefs.quiet, st = await send(k, s.sub, { title: q && m.title2 || m.title, body: q && m.safe || m.body, url: m.url, tag: m.tag }).catch(() => 0); if (st === 404 || st === 410) gone.add(s.sub.endpoint); })));
  if (gone.size) await env.KV.put('subs', JSON.stringify(subs.filter(s => !gone.has(s.sub.endpoint))));
}

const PUSH = /^https:\/\/([\w-]+\.)*(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
const clean = p => ({ ...Object.fromEntries(['hot', 'ot', 'tip', 'final', 'recap', 'guide', 'quiet'].map(k => [k, !!p?.[k]])), fav: (p?.fav || []).filter(x => /^[A-Z]{3}$/.test(x)).slice(0, 30), local: (p?.local || []).filter(x => /^[A-Z]{3}$/.test(x)).slice(0, 30) });
export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Allow-Headers': 'Content-Type' }, say = (o, status = 200) => Response.json(o, { status, headers: cors });
    const path = new URL(req.url).pathname;
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (path === '/') return new Response('NBA home notifications are running. Paste this address into the site\'s Settings.', { headers: cors });
    if (path === '/key') return say({ key: (await keys(env.KV)).pub });
    if (req.headers.get('Origin') !== SITE) return say({ error: 'Wrong site' }, 403);
    const b = await req.json().catch(() => null), sub = b?.sub;
    if (!PUSH.test(sub?.endpoint || '')) return say({ error: 'Bad subscription' }, 400);
    const subs = await env.KV.get('subs', 'json') || [], rest = subs.filter(s => s.sub.endpoint !== sub.endpoint);
    if (path === '/sub' && req.method === 'DELETE') { await env.KV.put('subs', JSON.stringify(rest)); return say({ ok: true }); }
    const hi = { title: 'NBA home notifications are on', body: "You'll hear from it when a game gets good.", url: './', tag: 'hello' };
    if (path === '/sub' && req.method === 'POST') {
      if (!sub.keys?.p256dh || !sub.keys?.auth || rest.length >= 20) return say({ error: 'Not saved' }, 400);
      await env.KV.put('subs', JSON.stringify([...rest, { sub: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, prefs: clean(b.prefs) }]));
      if (b.hello) await send(await keys(env.KV), sub, hi).catch(() => {});
      return say({ ok: true });
    }
    if (path === '/test') { const s = subs.find(s => s.sub.endpoint === sub.endpoint); if (!s) return say({ error: 'Not signed up' }, 404); const st = await send(await keys(env.KV), s.sub, { ...hi, title: 'Test from NBA home' }); return say({ ok: st < 300, status: st }, st < 300 ? 200 : 502); }
    return say({ error: 'Not found' }, 404);
  },
  async scheduled(_, env, ctx) { ctx.waitUntil(tick(env)); }
};
