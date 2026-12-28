// Live excitement score, 0 to 100. Works on ESPN scoreboard events.
(function (root) {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // Chance-style curve: 1 when z is 0, near 0 when z is large.
  const tail = z => { const t = 1 / (1 + .2316419 * z), d = .3989423 * Math.exp(-z * z / 2); return clamp(2 * d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))), 0, 1); };
  const CODE = { GS: 'GSW', SA: 'SAS', NO: 'NOP', NY: 'NYK', UTAH: 'UTA', WSH: 'WAS', PHO: 'PHX', BRK: 'BKN' };
  const secs = s => { const p = String(s || '0').split(':').map(Number); return (p.length > 1 ? p[0] * 60 + p[1] : p[0]) || 0; };
  const pct = r => { const m = /^(\d+)-(\d+)/.exec(r || ''); return m && +m[1] + +m[2] > 0 ? +m[1] / (+m[1] + +m[2]) : .5; };

  // Boil one ESPN event down to what the page needs.
  function read(e) {
    const c = (e.competitions || [])[0] || {}, st = e.status || c.status || {}, ty = st.type || {};
    const side = h => {
      const x = (c.competitors || []).find(k => k.homeAway === h) || {}, ab = (x.team || {}).abbreviation || '';
      const rec = (x.records || []).find(r => r.type === 'total' || r.name === 'overall') || {};
      const L = ((x.leaders || []).find(l => l.name === 'points') || {}).leaders || [], a = L[0] || {};
      return { code: CODE[ab] || ab, name: (x.team || {}).name || (x.team || {}).shortDisplayName || ab, score: +x.score || 0, rec: rec.summary || '',
        q: (x.linescores || []).map(l => +(l.value ?? l.displayValue) || 0), star: a.athlete ? { n: a.athlete.shortName || a.athlete.displayName, p: +a.value || +a.displayValue || 0 } : null };
    };
    const od = (c.odds || [])[0] || {}, sp = /(-?\d+(\.\d+)?)\s*$/.exec(od.details || '');
    const tv = (c.broadcasts || []).filter(b => b.market === 'national').flatMap(b => b.names || []).filter(n => !/NBA TV|League Pass/i.test(n));
    const link = ((e.links || []).find(l => /^https:\/\//.test(l.href || '')) || {}).href || '';
    return { id: String(e.id), date: e.date, state: ty.state || 'pre', off: /POSTPONED|CANCEL/i.test(ty.name || ''), detail: ty.shortDetail || '', period: +st.period || 0, clock: st.clock ?? secs(st.displayClock),
      away: side('away'), home: side('home'), spread: typeof od.spread === 'number' ? Math.abs(od.spread) : /^(even|pk)/i.test(od.details || '') ? 0 : sp ? Math.abs(+sp[1]) : null, tv, link };
  }

  // past: optional list of earlier margins (home minus away) seen while the page was open.
  function rate(g, past) {
    const quality = clamp(((pct(g.away.rec) + pct(g.home.rec)) / 2 - .3) / .45, 0, 1), why = [];
    if (g.state === 'pre') {
      const c = g.spread == null ? clamp(1 - Math.abs(pct(g.away.rec) - pct(g.home.rec)) * 1.4, .1, 1) : tail(g.spread / 12.5);
      return { x: Math.round(45 * c + 45 * quality), why };
    }
    const m = g.home.score - g.away.score, lead = Math.abs(m), ot = Math.max(0, g.period - 4), over = g.state === 'post';
    const left = over ? 0 : g.period > 4 ? g.clock / 60 : (4 - Math.max(1, g.period)) * 12 + g.clock / 60;
    const done = g.period > 4 || over ? 1 : clamp(1 - left / 48, 0, 1);
    const close = (d, t) => tail(Math.max(0, d - 2.5) / (2.6 * Math.sqrt(t + 1.2)));
    const weight = p => .42 + .58 * p ** 1.6;
    // Margins at the end of each finished quarter.
    const ends = []; let a = 0, h = 0; const n = Math.min(g.away.q.length, g.home.q.length);
    for (let i = 0; i < n - (over ? 0 : 1); i++) { a += g.away.q[i]; h += g.home.q[i]; ends.push(h - a); }
    let c = close(lead, left), tension = c * weight(done);
    if (over) { // Late free throws hide close games, so also credit the fourth-quarter drama.
      const q3 = ends[2]; c = Math.max(close(lead, 1), ot ? 1 : 0, q3 == null ? 0 : .8 * close(Math.abs(q3), 12) * close(lead, 6)); tension = c;
    }
    const seen = ends.concat(past || []);
    const down = Math.max(0, ...seen.map(k => -k)), downA = Math.max(0, ...seen); // biggest hole: home, away
    const hole = Math.max(down, downA), who = down >= downA ? g.home : g.away, now = down >= downA ? -m : m; // now = how far that team still trails
    const comeback = hole >= 12 && now <= 8 ? clamp((hole - Math.max(0, now) - 6) * .6, 0, 10) * (now < -12 ? .4 : 1) : 0;
    const star = [g.away.star, g.home.star].filter(Boolean).sort((p, q) => q.p - p.p)[0], pts = star ? star.p : 0;
    const hot = clamp((Math.max(pts, .8 * pts / Math.max(done, .4)) - 30) * .5, 0, 8) * (.4 + .6 * c);
    const x = 80 * tension + 14 * quality * (.25 + .75 * c) + comeback * (.3 + .7 * c) + hot + (ot ? 4 + 3 * ot : 0);
    if (ot) why.push({ t: ot > 1 ? `${ot} overtimes` : 'Overtime', s: 1 });
    if (!over && g.period === 4 && lead <= 5 && left <= 5) why.push({ t: lead ? `${lead}-point game, under ${Math.max(1, Math.ceil(left))} min left` : 'Tied late', s: 1 });
    if (comeback >= 2) why.push({ t: now > 0 ? over ? `${who.name} cut a ${hole}-point deficit to ${now}` : `${who.name} were down ${hole}, now down ${now}` : `${who.name} came back from ${hole} down`, s: 1 });
    if (hot >= 2) why.push({ t: `${star.n} ${over ? 'had' : 'has'} ${pts}` });
    if (quality >= .75) why.push({ t: 'Two strong teams' });
    if (!over && done > .5 && c < .12) why.push({ t: 'Getting out of hand', s: 1 });
    return { x: Math.round(clamp(x, 0, 100)), why };
  }
  const word = (x, over) => over ? (x >= 80 ? 'Classic finish' : x >= 65 ? 'Good one to replay' : x >= 45 ? 'Decent game' : 'Skip the replay')
    : x >= 80 ? 'Turn it on now' : x >= 65 ? 'Worth switching to' : x >= 45 ? 'Keep an eye on it' : x >= 25 ? 'Not much yet' : 'Leave it';
  root.Excite = { read, rate, word };
})(typeof window === 'undefined' ? globalThis : window);
