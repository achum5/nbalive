'use strict';
// Teams: city, name, color, ESPN id slug
const T={ATL:['Atlanta','Hawks','#C8102E'],BOS:['Boston','Celtics','#007A33'],BKN:['Brooklyn','Nets','#1B1B1D'],CHA:['Charlotte','Hornets','#00788C'],CHI:['Chicago','Bulls','#CE1141'],CLE:['Cleveland','Cavaliers','#860038'],DAL:['Dallas','Mavericks','#00538C'],DEN:['Denver','Nuggets','#0E2240'],DET:['Detroit','Pistons','#1D42BA'],GSW:['Golden State','Warriors','#1D428A','gs'],HOU:['Houston','Rockets','#BA0C2F'],IND:['Indiana','Pacers','#002D62'],LAC:['LA','Clippers','#0C2340'],LAL:['Los Angeles','Lakers','#552583'],MEM:['Memphis','Grizzlies','#4F6A9E'],MIA:['Miami','Heat','#98002E'],MIL:['Milwaukee','Bucks','#00471B'],MIN:['Minnesota','Timberwolves','#236192'],NOP:['New Orleans','Pelicans','#0C2340','no'],NYK:['New York','Knicks','#006BB6','ny'],OKC:['Oklahoma City','Thunder','#0072B5'],ORL:['Orlando','Magic','#0070B8'],PHI:['Philadelphia','76ers','#0062A8'],PHX:['Phoenix','Suns','#1D1160'],POR:['Portland','Trail Blazers','#C9282D'],SAC:['Sacramento','Kings','#5A2D81'],SAS:['San Antonio','Spurs','#26282A','sa'],TOR:['Toronto','Raptors','#BD0F3A'],UTA:['Utah','Jazz','#3E2680','utah'],WAS:['Washington','Wizards','#002B5C','wsh']};
const ALT={GS:'GSW',SA:'SAS',NO:'NOP',NY:'NYK',UTAH:'UTA',WSH:'WAS',PHO:'PHX',BRK:'BKN'},code=a=>ALT[a]||a||'';
const E='https://site.api.espn.com/apis/',W='https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/',N='site/v2/sports/basketball/nba/',RAW='https://raw.githubusercontent.com/achum5/nbalive/main/';
const $=i=>document.getElementById(i),app=$('app'),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const url=u=>{u=String(u||'').replace(/^http:/,'https:');return/^https:\/\//.test(u)?esc(u):''};
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
let local=load('local',['IND']),fav=load('fav',['BOS']),hide=load('hide',false);
const logo=k=>T[k]?`<img class="logo" data-k="${k}" src="logos/${k}.webp" alt="">`:`<span class="disc">${esc(k)}</span>`;
document.addEventListener('error',e=>{const k=e.target.dataset?.k;if(k)e.target.outerHTML=`<span class="disc">${k}</span>`},true);

// ---- data
const mem=new Map();
async function get(u,ttl=0){const h=mem.get(u);if(h&&Date.now()-h.t<ttl)return h.d;
 const ac=new AbortController(),k=setTimeout(()=>ac.abort(),15e3);
 try{const r=await fetch(u,{signal:ac.signal});if(!r.ok)throw Error(r.status);const d=await r.json();mem.set(u,{t:Date.now(),d});return d}finally{clearTimeout(k)}}
const V0={recaps:{},chapters:{},plays:{},endings:{}};let ids={},vids=V0,reps={};
const guides={};
const own=async(p,ttl)=>{const m=mem.get(p+'*');if(m&&Date.now()-m.t<ttl)return m.d;try{const d=await get(RAW+p+'?m='+Math.floor(Date.now()/12e4));mem.set(p+'*',{t:Date.now(),d});return d}catch{return get(p,ttl)}};
const loadOwn=()=>Promise.allSettled([get('games.json',864e5).then(d=>ids=d),own('data/videos.json',12e4).then(d=>vids={...V0,...d}),own('data/replays.json',12e4).then(d=>reps=d)]);
const loadGuide=async d=>{if(guides[d]&&Date.now()-guides[d].t<3e5)return guides[d].d;let g=null;try{g=await own(`data/guide/${d}.json`,3e5)}catch{}guides[d]={t:Date.now(),d:g};return g};

// ---- dates. An NBA day runs until 6 AM Eastern.
const etFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}),et=d=>etFmt.format(new Date(d));
const today=()=>et(Date.now()-6*36e5),add=(d,n)=>new Date(Date.parse(d+'T12:00Z')+n*864e5).toISOString().slice(0,10);
const say=(d,o)=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...o}),long=d=>say(d,{month:'long',day:'numeric',year:'numeric'});
const tip=g=>new Date(g.date).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}),ago=t=>{const m=Math.round((Date.now()-new Date(t))/6e4);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' hr ago':Math.round(m/1440)+' days ago'};

// ---- games
const lvl=x=>x>=80?4:x>=65?3:x>=45?2:x>=25?1:0;
const out=g=>!g.tv.length&&[g.away.code,g.home.code].some(k=>local.includes(k));
const where=g=>g.tv.length?g.tv.join(', '):out(g)?'Blacked out':'League Pass',vs=g=>`${g.away.name} at ${g.home.name}`;
const clock=g=>g.off?g.detail:g.state==='pre'?tip(g):g.state==='post'?(hide?'Final':g.detail):g.detail;
const nba=g=>{const d=et(g.date),far=x=>Math.abs(Date.parse(x[0])-Date.parse(d)),h=[...(ids[g.away.code+g.home.code]||[])].sort((a,b)=>far(a)-far(b))[0];return h&&far(h)<60*864e5?`https://www.nba.com/game/${g.away.code}-vs-${g.home.code}-${h[1]}`.toLowerCase():''};
const watch=g=>{const u=nba(g);return u?u+(g.state==='post'?'?watchFullGame':g.tv.length?'':'?watchLive'):`https://www.nba.com/games?date=${et(g.date)}`};
const key=g=>g.away.code+g.home.code,part=g=>{const d=et(g.date),t=vids.chapters[d]?.[key(g)];return vids.recaps[d]&&t!=null?{id:vids.recaps[d],t}:null},finish=g=>vids.endings[et(g.date)+':'+key(g)]||vids.endings[et(g.date)+':'+g.home.code+g.away.code];
const search=q=>'https://www.youtube.com/results?search_query='+encodeURIComponent(q),ytq=g=>search(`${g.away.name} ${g.home.name} highlights ${long(et(g.date))}`),ytv=(id,t)=>`https://www.youtube.com/watch?v=${esc(id)}${t?`&t=${+t}s`:''}`;
const ext=(h,t,c='')=>`<a class="${c}" href="${h}" target="_blank" rel="noopener">${t}</a>`;
const past={};
const trend=g=>{const h=past[g.id]||[],o=h.find(p=>Date.now()-p.t<=3e5);if(g.state!=='in'||!o||Date.now()-o.t<5e4)return'';const d=g.x-o.x;return d>=6?'Heating up':d<=-6?'Cooling off':''};
const note=(gd,g)=>gd?.games?.find(x=>x.away===g.away.code&&x.home===g.home.code);
// Finished games use the score worked out from the last five minutes, when it's ready.
const regrade=g=>{const r=g.state==='post'&&reps[g.id];if(r){g.x=r[0];if(r[1]!=null&&r[1]<=3&&!g.why.some(k=>k.m))g.why.unshift({t:r[1]?`${r[1]}-point game in the last minute`:'Tied in the last minute',s:1,m:1})}return g};
function rateAll(d,gd){return(d.events||[]).map(Excite.read).map(g=>{const h=past[g.id]??=[];Object.assign(g,Excite.rate(g,h.map(p=>p.m)));const n=note(gd,g);if(g.state==='pre'&&n&&+n.score)g.x=Math.round(+n.score);regrade(g);
 if(g.state==='in'){h.push({t:Date.now(),x:g.x,m:g.home.score-g.away.score});if(h.length>900)h.shift()}return g})}
const seen=(g,k)=>!hide||!k.s;
function card(g,gd){const lead=g.home.score-g.away.score,show=g.state!=='pre'&&!hide,n=note(gd,g);
 const r=(t,l)=>`<div class="r ${g.state==='pre'?'':'has'} ${show&&g.state==='post'&&l<0?'lose':''}">${logo(t.code)}<span><b>${esc(t.name)}</b>${fav.includes(t.code)?' <span aria-label="favorite">★</span>':''} <small>${esc(t.rec)}</small></span>${show?`<i>${t.score}</i>`:''}</div>`;
 const w=g.why.filter(k=>seen(g,k)).map(k=>`<span>${esc(k.t)}</span>`).join(''),tr=trend(g),first=g.state==='pre'&&n?.why?.[0]?`<span>${esc(n.why[0])}</span>`:'';
 const label=g.state==='pre'?'':`<em>${Excite.word(g.x,g.state==='post')}</em>`;
 const acts=g.off?'':g.state==='post'?(part(g)?ext(ytv(part(g).id,part(g).t),'YouTube recap'):ext(ytq(g),'YouTube'))+(finish(g)&&!hide?ext(ytv(finish(g)),'Wild finish'):'')+(nba(g)?ext(nba(g)+'?watchRecap=true','NBA.com recap'):'')+ext(watch(g),'Full game'):'';
 return `<div class="g ${out(g)&&g.state!=='post'?'dim':''}"><div class="x l${g.off?0:lvl(g.x)}">${g.off?'–':g.x}<small>${g.state==='pre'?'preview':g.state==='post'?'replay':'live'}</small></div><a class="tm" href="#game-${esc(g.id)}" aria-label="${esc(vs(g))} details">${r(g.away,-lead)}${r(g.home,lead)}</a><div class="st"><b>${esc(clock(g))}</b>${g.state==='post'||g.off?'':ext(watch(g),esc(where(g)),'w')}</div>${label||w||tr||first?`<div class="why">${label}${tr?`<em>${tr}</em>`:''}${w}${first}</div>`:''}${acts?`<div class="acts">${acts}</div>`:''}</div>`}
const side=(t,s,sub)=>`<div class="side" style="--c:${T[t.code]?.[2]||'#444'}">${logo(t.code)}<div class="who"><b>${esc(t.name)}</b>${s?`<i>${t.score}</i>`:`<small>${esc(sub??t.rec)}</small>`}</div></div>`;
const hero=g=>`<div class="court">${side(g.away,!hide)}${side(g.home,!hide)}<div class="ring ${g.x>=80?'now':''}"><b>${g.x}</b><span>${esc(clock(g))}</span></div></div><div class="under"><div class="in"><b>${Excite.word(g.x)}</b>${g.why.filter(k=>seen(g,k)).map(k=>`<span>${esc(k.t)}</span>`).join('')}${trend(g)?`<span>${trend(g)}</span>`:''}${ext(watch(g),g.tv.length?'Watch on '+esc(where(g)):'Watch on League Pass','btn')}</div></div>`;
const frame=(id,t,at)=>`<div class="vid"><iframe src="https://www.youtube.com/embed/${esc(id)}?rel=0&playsinline=1${at?`&start=${+at}`:''}" title="${esc(t)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`;
const slug=d=>say(d,{month:'long'}).toLowerCase()+'-'+(+d.slice(8))+'-'+d.slice(0,4);
function recap(d,head){const v=vids.recaps[d],p=vids.plays[d];
 return `<h2>${head}</h2>${v?frame(v,"NBA's Nightly Recap, "+long(d)):`<p class="soft">The NBA hasn't posted this recap yet, or it isn't linked here. It usually goes up overnight, after the last game.</p>`}<div class="row" style="margin-top:10px">${ext(v?`https://www.youtube.com/watch?v=${esc(v)}`:search(`NBA's Nightly Recap ${long(d)}`),v?'Open in YouTube':'Find it on YouTube','pill')}${ext(`https://www.nba.com/watch/video/nba-nightly-recap-${slug(d)}`,'NBA.com version','pill')}${p?ext(`https://www.youtube.com/watch?v=${esc(p)}`,'Top plays','pill'):''}</div>`}

// ---- router. Each view returns a stop function; run guards stale async work.
let run=0,timer=0;
const again=(f,ms,me)=>{clearTimeout(timer);if(!document.hidden)timer=setTimeout(()=>me===run&&f(),ms)};
let resume=null;
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else resume?.()});
const tabs=(items,cur)=>`<div class="chips">${items.map(([h,t])=>`<a class="pill" href="#${h}" ${h===cur?'aria-current="true"':''}>${t}</a>`).join('')}</div>`;
const fail=(el,what)=>{el.innerHTML=`<p class="bad" style="padding-top:14px">Couldn't load ${what}. Pull down or reopen to try again.</p>`};

async function dayView(day){
 const me=++run,now=today(),isToday=day===now;let games=[],good=0,bad=false,gd=null,shown='';
 const range=[...Array(9)].map((_,i)=>add(day,i-5));
 app.innerHTML=`<div class="in"><div class="days">${range.map(d=>`<a href="${d===now?'#games':'#day-'+d}" ${d===day?'aria-current="date"':''}><span>${d===now?'Today':say(d,{weekday:'short'})}</span><b>${+d.slice(8)}</b><span>${say(d,{month:'short'})}</span></a>`).join('')}</div>
 <div class="row"><label class="pill pick">Pick a date<input type="date" id="pick" value="${day}" min="2026-10-20" aria-label="Pick a date"></label><button class="pill" id="hide" aria-pressed="${hide}">Hide scores</button></div>
 <h1 id="head" style="margin-top:14px">Loading games…</h1><p id="sub" class="soft"></p><p id="stamp" class="small soft" role="status"></p></div><div id="hero"></div><div class="in"><div id="recap"></div><div id="list"></div><p class="soft small" id="foot" style="margin-top:20px"></p></div>`;
 const strip=app.querySelector('.days'),cur=strip.querySelector('[aria-current]');strip.scrollLeft=cur.offsetLeft-strip.clientWidth/2+cur.clientWidth/2-strip.offsetLeft;
 $('pick').onchange=e=>{if(/^\d{4}-\d\d-\d\d$/.test(e.target.value))location.hash=e.target.value===today()?'games':'day-'+e.target.value};
 $('hide').onclick=()=>{hide=!hide;save('hide',hide);$('hide').setAttribute('aria-pressed',hide);syncPush();draw()};
 const stamp=()=>{const e=$('stamp');if(!e)return;const s=Math.round((Date.now()-good)/1e3);e.className=bad?'small bad':'small soft';e.textContent=!good?(bad?'Could not reach the score feed. Trying again.':''):bad?`Lost the score feed. Showing scores from ${ago(good)}, trying again.`:games.some(g=>g.state==='in')?`Updated ${s<5?'just now':s<90?s+' seconds ago':ago(good)}`:''};
 function draw(){if(me!==run)return;
  const by=(a,b)=>b.x-a.x,live=games.filter(g=>g.state==='in').sort(by),pre=games.filter(g=>g.state==='pre').sort((a,b)=>a.off-b.off||new Date(a.date)-new Date(b.date)||by(a,b)),fin=games.filter(g=>g.state==='post').sort(by);
  const top=live.find(g=>!out(g)),next=pre.find(g=>!g.off&&!out(g)),bestPre=[...pre].filter(g=>!g.off&&!out(g)).sort(by)[0];let h,s='';
  if(!games.length)h=good?'No games this day':bad?'Scores did not load':'Loading games…';
  else if(top){h=top.x>=65?`Turn on ${vs(top)}`:top.x>=45?`${vs(top)} is the best one on`:'Nothing worth switching to yet';const n2=live.filter(g=>g.x>=65&&!out(g)&&g!==top)[0];s=top.x<45?`Best of the bunch is ${vs(top)}.`:n2?`Next best: ${vs(n2)}.`:''}
  else if(bestPre){h=isToday&&!gd?`Next up: ${vs(next)}`:gd?.headline&&!fin.length&&isToday?gd.headline:`Best on paper: ${vs(bestPre)}`;s=gd?.summary&&isToday&&!fin.length?gd.summary:`Tips at ${tip(isToday&&!gd?next:bestPre)}.`}
  else if(live.length)h='Only blacked out games are on';
  else if(fin.length){const f=fin[0];h=f.x>=45?`Best replay: ${vs(f)}`:'No great games to replay';s=`${fin.length} game${fin.length>1?'s':''}, best first.`}
  else h='No games left';
  $('head').textContent=h;$('sub').textContent=s;$('hero').innerHTML=top?hero(top):'';
  const past=games.length&&games.every(g=>g.state==='post'||g.off),want=day>now?'':past||day<now?day:!live.length&&!fin.length?add(now,-1):vids.recaps[day]?day:'';
  const key=want+':'+(vids.recaps[want]||'')+(vids.plays[want]||'');if(key!==shown){shown=key;$('recap').innerHTML=want?recap(want,want===day?`${isToday?"Tonight's":'The'} recap`:"Last night's recap")+(want!==day?`<p style="margin-top:10px"><a class="pill" href="#day-${want}">All of last night's games</a></p>`:''):''}
  const sec=(t,a)=>a.length?`<h2>${t}</h2>${a.map(g=>card(g,gd)).join('')}`:'';
  const plan=isToday&&gd?.plan?.length&&pre.length?`<h2>Tonight's plan</h2><div class="box"><ul>${gd.plan.map(p=>`<li><b>${esc(p.time)}:</b> ${esc(p.what)}</li>`).join('')}</ul></div>`:'';
  $('list').innerHTML=sec('On now',live)+(live.length?'':plan)+sec(isToday?'Coming up':'Scheduled',pre)+sec('Finished',fin);
  $('foot').textContent=gd?.injuryNote&&pre.length?gd.injuryNote:'';
  document.title=top?`${top.x} ${top.away.code} at ${top.home.code}`:'NBA home';stamp()}
 async function pull(){try{const d=await get(`${E}${N}scoreboard?dates=${day.replaceAll('-','')}&limit=50`);if(me!==run)return;games=rateAll(d,gd);good=Date.now();bad=false}catch{if(me!==run)return;bad=true}
  draw();again(pull,bad||games.some(g=>g.state==='in')?15e3:9e4,me)}
 resume=()=>{if(isToday&&today()!==now)return route();loadOwn().then(()=>{games.forEach(regrade);draw()});pull()};
 loadOwn().then(()=>{games.forEach(regrade);draw()});loadGuide(day).then(g=>{gd=g;if(games.length)for(const x of games){const n=note(gd,x);if(x.state==='pre'&&n&&+n.score)x.x=Math.round(+n.score)}draw()});pull();
 const iv=setInterval(()=>me===run?stamp():clearInterval(iv),5e3)}

// ---- one game
const num=s=>parseFloat(s)||0,made=s=>{const m=/(\d+)-(\d+)/.exec(s||'');return m?[+m[1],+m[2]]:[0,0]};
const elapsed=p=>{const [m,s]=String(p.clock?.displayValue||'0').includes(':')?p.clock.displayValue.split(':').map(Number):[0,num(p.clock?.displayValue)],q=p.period?.number||1;return q<=4?q*12-m-s/60:48+(q-4)*5-m-s/60};
let sub='overview',adv=false,bt=0,pq=0,pf='all';
async function gameView(id){
 const me=++run;let S=null,G=null,gd=null,open=!hide,vkey='';sub='overview';pq=0;bt=0;
 app.innerHTML=`<div class="in"><a class="back" href="#games" id="bk">‹ Games</a></div><div id="gh"><p class="in soft">Loading the game…</p></div><div class="in"><div id="gt" style="margin-top:12px"></div><div id="gv"></div><div id="gb"></div></div>`;
 const build=()=>{const hd=S.header,c=hd.competitions[0];return Excite.read({...hd,id:hd.id,date:c.date,status:c.status,links:hd.links,competitions:[{...c,competitors:c.competitors.map(x=>({...x,team:{...x.team,name:x.team.name||T[code(x.team.abbreviation)]?.[1]},records:(x.record||x.records||[]).map(r=>({...r,summary:r.summary||r.displayValue})),leaders:(S.leaders||[]).find(l=>l.team?.id===x.team?.id)?.leaders?.map(l=>({...l,leaders:(l.leaders||[]).map(a=>({...a,value:num(a.displayValue)}))}))||[]})),broadcasts:(c.broadcasts||[]).filter(b=>/national/i.test(b.market?.type||b.market||'')).map(b=>({market:'national',names:[b.media?.shortName||b.station||''].filter(Boolean)})),odds:S.pickcenter||[]}]})};
 function draw(){if(me!==run||!S)return;const day=et(G.date),n=note(gd,G),live=G.state==='in',post=G.state==='post',pre=G.state==='pre',vis=open||pre;
  $('bk').href=day===today()?'#games':'#day-'+day;document.title=vs(G);
  const x=pre&&n?.score?Math.round(+n.score):G.x;
  $('gh').innerHTML=`<div class="court">${side(G.away,vis&&!pre)}${side(G.home,vis&&!pre)}<div class="ring"><b>${x}</b><span>${esc(hide&&!open&&post?'Final':clock(G))}</span></div></div><div class="under"><div class="in"><b>${pre?'Preview score':Excite.word(x,post)}</b>${G.why.filter(k=>open||!k.s).map(k=>`<span>${esc(k.t)}</span>`).join('')}${ext(watch(G),post?'Full game on League Pass':G.tv.length?'Watch on '+esc(where(G)):'Watch on League Pass','btn')}</div></div>${vis?'':`<div class="in" style="margin-top:12px"><button class="pill" id="rev">Show the score and stats</button></div>`}`;
  if($('rev'))$('rev').onclick=()=>{open=true;draw()};
  const pt=part(G),fi=finish(G),k=post?`${pt?.id}|${pt?.t}|${fi}`:'';if(k!==vkey){vkey=k;const clips=(S.videos||[]).filter(v=>url(v.links?.web?.href)).slice(0,6);
   $('gv').innerHTML=post?`${pt?`<h2>This game in the nightly recap</h2>${frame(pt.id,vs(G)+' recap',pt.t)}`:''}${fi?`<h2>The finish</h2>${frame(fi,vs(G)+' ending')}`:''}<div class="row" style="margin-top:12px">${nba(G)?ext(nba(G)+'?watchRecap=true','NBA.com recap','pill'):''}${ext(ytq(G),'More on YouTube','pill')}</div>${clips.length?`<h2>ESPN clips</h2>${clips.map(v=>`<a class="item" href="${url(v.links.web.href)}" target="_blank" rel="noopener"><b>${hide&&!open?'Clip':esc(v.headline)}</b><span>${Math.floor((v.duration||0)/60)}:${String((v.duration||0)%60).padStart(2,'0')}</span></a>`).join('')}`:''}`:''}
  const has=(S.boxscore?.players||[]).some(p=>p.statistics?.[0]?.athletes?.length);
  $('gt').innerHTML=vis&&has?`<div class="chips">${[['overview','Overview'],['box','Box score'],['plays','Play by play'],['shots','Shots']].map(([a,b])=>`<button class="pill" data-s="${a}" aria-pressed="${sub===a}">${b}</button>`).join('')}</div>`:'';
  $('gt').onclick=e=>{const s=e.target.dataset?.s;if(s){sub=s;draw()}};
  const v=!vis?guideBox(n):sub==='box'&&has?box():sub==='plays'&&has?plays():sub==='shots'&&has?shots():overview(n,has);
  $('gb').innerHTML=v;$('gv').hidden=sub!=='overview';
  $('gb').onclick=e=>{const d=e.target.dataset||{};if(d.bt)bt=+d.bt;else if(d.adv)adv=!adv;else if(d.pq)pq=+d.pq;else if(d.pf)pf=d.pf;else return;draw()}}
 const guideBox=n=>n?`<div class="box"><h3>From the daily guide</h3><ul>${(n.why||[]).map(w=>`<li>${esc(w)}</li>`).join('')}</ul>${n.watchFor?`<p style="margin-top:8px"><b>Watch for:</b> ${esc(n.watchFor)}</p>`:''}${n.players?.length?`<p style="margin-top:8px">${n.players.map(p=>`<b>${esc(p.name)}</b> ${esc(p.status)}${p.detail?`, ${esc(p.detail)}`:''}`).join('<br>')}</p>`:''}</div>`:'';
 const inj=()=>{const l=(S.injuries||[]).filter(t=>t.injuries?.length);return l.length?`<h2>Injuries</h2>${l.map(t=>`<div class="box"><h3>${esc(t.team.displayName)}</h3><ul>${t.injuries.map(i=>`<li><b>${esc(i.athlete?.displayName)}</b>: ${esc(i.status)}${i.details?.type?`, ${esc(i.details.type.toLowerCase())}`:''}</li>`).join('')}</ul></div>`).join('')}`:''};
 const teamRow=h=>{const p=(S.boxscore?.players||[]).find(p=>code(p.team.abbreviation)===h),s=p?.statistics?.[0];return{p,s,i:Object.fromEntries((s?.labels||[]).map((l,i)=>[l,i]))}};
 const tot=h=>{const t=(S.boxscore?.teams||[]).find(t=>code(t.team.abbreviation)===h)?.statistics||[],v=n=>t.find(s=>s.name===n)?.displayValue;const fg=made(v('fieldGoalsMade-fieldGoalsAttempted')),th=made(v('threePointFieldGoalsMade-threePointFieldGoalsAttempted')),ft=made(v('freeThrowsMade-freeThrowsAttempted'));return{fg,th,ft,or:num(v('offensiveRebounds')),dr:num(v('defensiveRebounds')),reb:num(v('totalRebounds')),ast:num(v('assists')),to:num(v('totalTurnovers')??v('turnovers')),stl:num(v('steals')),blk:num(v('blocks')),fb:num(v('fastBreakPoints')),pip:num(v('pointsInPaint')),ll:num(v('largestLead'))}};
 function overview(n,has){let h=guideBox(n);
  const ar=S.article;if(ar?.headline&&open&&G.state==='post')h+=`<h2>The story</h2><a class="item" href="${url(ar.links?.web?.href)||url(G.link)}" target="_blank" rel="noopener"><b>${esc(ar.headline)}</b><span>AP recap on ESPN</span></a>`;
  if(has){h+=`<h2>By quarter</h2><div class="scroll"><table><tr><th></th>${G.home.q.map((_,i)=>`<th>${i<4?'Q'+(i+1):i>4?'OT'+(i-3):'OT'}</th>`).join('')}<th>Total</th></tr>${[G.away,G.home].map(t=>`<tr><td>${logo(t.code)}${esc(t.code)}</td>${t.q.map(q=>`<td>${q}</td>`).join('')}<td><b>${t.score}</b></td></tr>`).join('')}</table></div>`;
   h+=chart()+top();const a=tot(G.away.code),b=tot(G.home.code),ps=(t,o)=>t.fg[1]-t.or+t.to+.44*t.ft[1],pos=(ps(a)+ps(b))/2||1,pc=(x,y)=>y?100*x/y:0,f1=x=>x.toFixed(1);
   const F=[['Points per 100 possessions',100*G.away.score/pos,100*G.home.score/pos,f1],['Effective FG%',pc(a.fg[0]+.5*a.th[0],a.fg[1]),pc(b.fg[0]+.5*b.th[0],b.fg[1]),f1],['Turnover %',pc(a.to,ps(a)),pc(b.to,ps(b)),f1,1],['Offensive rebound %',pc(a.or,a.or+b.dr),pc(b.or,b.or+a.dr),f1],['Free throws per 100 shots',pc(a.ft[0],a.fg[1]),pc(b.ft[0],b.fg[1]),f1],['3-pointers made',a.th[0],b.th[0]],['Rebounds',a.reb,b.reb],['Assists',a.ast,b.ast],['Steals and blocks',a.stl+a.blk,b.stl+b.blk],['Points in the paint',a.pip,b.pip],['Fast break points',a.fb,b.fb],['Biggest lead',a.ll,b.ll]];
   h+=`<h2>Team stats</h2><div class="box"><div class="cmp" style="border:0"><b>${G.away.code}</b><span class="soft small">Pace: about ${Math.round(pos*48/Math.max(48,48+5*(G.home.q.length-4))*(G.state==='in'?48/Math.max(1,gone()):1))} possessions per 48</span><b>${G.home.code}</b></div>${F.map(([t,p,q,f,low])=>`<div class="cmp" style="--a2:${T[G.away.code]?.[2]};--b2:${T[G.home.code]?.[2]};--w:${p+q?100*p/(p+q):50}%"><b class="${(low?p<q:p>q)?'win':''}">${f?f(p):p}</b><span>${t}</span><b class="${(low?q<p:q>p)?'win':''}">${f?f(q):q}</b><i></i></div>`).join('')}</div>`}
  const ss=S.seasonseries?.[0]?.summary;return h+(ss&&(open||G.state==='pre')?`<p class="soft" style="margin-top:14px">Season series: ${esc(ss.replace(/\b(UTAH|GS|SA|NO|NY|WSH)\b/,k=>ALT[k]))}</p>`:'')+(G.state==='post'?'':inj())+(G.link?`<p style="margin-top:16px">${ext(url(G.link),'Open on ESPN','pill')}</p>`:'')}
 const gone=()=>G.period>4?48+(G.period-4)*5-G.clock/60:Math.max(1,G.period*12-G.clock/60);
 function line(pts,max,mid,lab){const w=600,h=150,X=t=>w*t/max,Y=v=>h-h*v;const d=pts.map(([t,v],i)=>`${i?'L':'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join('');return `<svg class="chart" viewBox="0 -14 600 186" preserveAspectRatio="none" role="img" aria-label="${lab}"><path d="M0 ${Y(mid)}H600" stroke="var(--line)" stroke-width="2"/>${[12,24,36,48].filter(q=>q<max).map(q=>`<path d="M${X(q)} 0V${h}" stroke="var(--line)"/>`).join('')}<path d="${d}" fill="none" stroke="var(--hot)" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`}
 function chart(){const P=S.plays||[],wp=S.winprobability||[];if(P.length<10)return'';const max=Math.max(48,...P.map(elapsed)),at=new Map(P.map(p=>[String(p.id),elapsed(p)]));let o='';
  if(wp.length>10){const pts=wp.filter(w=>at.has(String(w.playId))).map(w=>[at.get(String(w.playId)),w.homeWinPercentage]),last=wp[wp.length-1].homeWinPercentage;if(pts.length>10)o+=`<h2>Win probability</h2><div class="box"><p class="small soft">${esc(G.home.name)} up, ${esc(G.away.name)} down${G.state==='in'?`. Now ${Math.round(100*Math.max(last,1-last))}% ${esc(last>=.5?G.home.name:G.away.name)}`:''}</p>${line(pts,max,.5,'Win probability over the game')}</div>`}
  const m=P.map(p=>[elapsed(p),p.homeScore-p.awayScore]),r=Math.max(10,...m.map(q=>Math.abs(q[1])));return o+`<h2>Lead</h2><div class="box"><p class="small soft">Above the line: ${esc(G.home.name)} ahead, by as many as ${Math.max(0,...m.map(q=>q[1]))}. Below: ${esc(G.away.name)}, by as many as ${Math.max(0,...m.map(q=>-q[1]))}.</p>${line(m.map(([t,v])=>[t,.5+v/(2*r)]),max,.5,'Lead over the game')}</div>`}
 const lines=h=>{const{s,i}=teamRow(h);return(s?.athletes||[]).map(a=>{const g=l=>a.stats?.[i[l]],fg=made(g('FG')),ft=made(g('FT')),pts=num(g('PTS'));return{a,g,on:!!a.stats?.length&&!a.didNotPlay,fg,ft,pts,min:num(g('MIN')),gs:pts+.4*fg[0]-.7*fg[1]-.4*(ft[1]-ft[0])+.7*num(g('OREB'))+.3*num(g('DREB'))+num(g('STL'))+.7*num(g('AST'))+.7*num(g('BLK'))-.4*num(g('PF'))-num(g('TO'))}})};
 function top(){const l=[G.away.code,G.home.code].flatMap(h=>lines(h).filter(p=>p.on).map(p=>({...p,h}))).sort((a,b)=>b.gs-a.gs).slice(0,4);return l.length?`<h2>Top performers</h2><div class="scroll"><table>${l.map(p=>`<tr><td>${logo(p.h)}${esc(p.a.athlete.shortName)}</td><td>${p.pts} pts</td><td>${esc(p.g('REB'))} reb</td><td>${esc(p.g('AST'))} ast</td><td>${esc(p.g('FG'))} FG</td></tr>`).join('')}</table></div>`:''}
 function box(){const h=[G.away.code,G.home.code][bt],L=lines(h),t=tot(h),tm=L.reduce((s,p)=>s+p.min,0)||240,C=adv?['MIN','PTS','TS%','eFG%','USG%','Game score','+/-']:['MIN','PTS','REB','AST','FG','3PT','FT','STL','BLK','TO','PF','+/-'];
  const v=(p,c)=>{if(c==='TS%')return p.fg[1]+p.ft[1]?(100*p.pts/(2*(p.fg[1]+.44*p.ft[1]))).toFixed(0):'–';if(c==='eFG%')return p.fg[1]?(100*(p.fg[0]+.5*made(p.g('3PT'))[0])/p.fg[1]).toFixed(0):'–';if(c==='USG%'){const d=p.min*(t.fg[1]+.44*t.ft[1]+t.to);return d?(100*(p.fg[1]+.44*p.ft[1]+num(p.g('TO')))*(tm/5)/d).toFixed(0):'–'}if(c==='Game score')return p.gs.toFixed(1);return esc(p.g(c))};
  const on=L.filter(p=>p.on),off=L.filter(p=>!p.on),{s}=teamRow(h);
  return `<div class="row" style="margin:12px 0">${[G.away,G.home].map((x,i)=>`<button class="pill" data-bt="${i||'0'}" aria-pressed="${bt===i}">${esc(x.name)}</button>`).join('')}<button class="pill" data-adv="1" aria-pressed="${adv}">Advanced</button></div><div class="scroll"><table><tr><th>${esc(T[h]?.[1]||h)}</th>${C.map(c=>`<th>${c}</th>`).join('')}</tr>${on.map((p,i)=>`<tr class="${i&&!p.a.starter&&on[i-1].a.starter?'cut':''}"><td>${ext(`https://www.espn.com/nba/player/_/id/${esc(p.a.athlete.id)}`,esc(p.a.athlete.shortName))}</td>${C.map(c=>`<td>${v(p,c)}</td>`).join('')}</tr>`).join('')}${adv?'':`<tr class="sum"><td>Team</td>${C.map(c=>`<td>${esc(s?.totals?.[(s.labels||[]).indexOf(c)]||'')}</td>`).join('')}</tr>`}</table></div>${off.length?`<p class="soft small" style="margin-top:10px">Did not play: ${off.map(p=>esc(p.a.athlete.shortName)).join(', ')}</p>`:''}`}
 function plays(){const P=S.plays||[],qs=[...new Set(P.map(p=>p.period?.number))].filter(Boolean),q=pq||qs[qs.length-1]||1,l=P.filter(p=>p.period?.number===q&&(pf==='all'||p.scoringPlay)).reverse();
  return `<div class="row" style="margin:12px 0">${qs.map(x=>`<button class="pill" data-pq="${x}" aria-pressed="${x===q}">${x<5?'Q'+x:'OT'+(x>5?x-4:'')}</button>`).join('')}<button class="pill" data-pf="${pf==='all'?'made':'all'}" aria-pressed="${pf!=='all'}">Scoring only</button></div><ul class="pbp">${l.map(p=>`<li class="${p.scoringPlay?'sc':''}"><span class="soft">${esc(p.clock?.displayValue)}</span><span>${esc(p.text)}</span><span>${p.scoringPlay?`${p.awayScore}-${p.homeScore}`:''}</span></li>`).join('')||'<li>No plays yet.</li>'}</ul>`}
 function shots(){const h=[G.away,G.home][bt],tid=(S.boxscore?.teams||[]).find(t=>code(t.team.abbreviation)===h.code)?.team.id,l=(S.plays||[]).filter(p=>p.shootingPlay&&p.team?.id===tid&&Math.abs(p.coordinate?.x)<=60&&Math.abs(p.coordinate?.y)<=60&&!/free throw/i.test(p.type?.text+p.text)),D=p=>Math.hypot(p.coordinate.x-25,p.coordinate.y),three=p=>p.pointsAttempted===3||p.scoreValue===3||/three/i.test(p.text);
  const z=[['At the rim',p=>!three(p)&&D(p)<=4],['Other twos',p=>!three(p)&&D(p)>4],['Threes',three]].map(([n,f])=>{const a=l.filter(f),m=a.filter(p=>p.scoringPlay).length;return[n,m,a.length]});
  return `<div class="row" style="margin:12px 0">${[G.away,G.home].map((x,i)=>`<button class="pill" data-bt="${i||'0'}" aria-pressed="${bt===i}">${esc(x.name)}</button>`).join('')}</div><div class="box"><svg class="shot" viewBox="-1 -1 52 42" role="img" aria-label="${esc(h.name)} shot chart"><g fill="none" stroke="var(--line)" stroke-width=".35"><path d="M0 0H50V40H0Z"/><path d="M17 0V19H33V0"/><circle cx="25" cy="19" r="6"/><path d="M3 0V14.200A23.750 23.750 0 0 0 47 14.200V0"/><circle cx="25" cy="5.250" r=".9"/><path d="M22 4H28"/></g>${l.map(p=>{const x=p.coordinate.x,y=p.coordinate.y+5.25,t=`<title>${esc(p.text)}</title>`;return p.scoringPlay?`<circle cx="${+x}" cy="${+y}" r=".75" fill="var(--hot)">${t}</circle>`:`<path d="M${x-.55} ${y-.55}l1.100 1.100m0-1.100l-1.100 1.100" stroke="var(--soft)" stroke-width=".28">${t}</path>`}).join('')}</svg><p class="small soft" style="text-align:center">Filled dots went in. Crosses missed.</p></div><div class="scroll" style="margin-top:12px"><table><tr><th>${esc(h.name)}</th><th>Made</th><th>Shots</th><th>%</th></tr>${z.map(([n,m,a])=>`<tr><td>${n}</td><td>${m}</td><td>${a}</td><td>${a?Math.round(100*m/a):'–'}</td></tr>`).join('')}</table></div>`}
 async function pull(){try{const d=await get(`${E}${N}summary?event=${encodeURIComponent(id)}`);if(me!==run)return;S=d;G=build();Object.assign(G,Excite.rate(G,(past[id]||[]).map(p=>p.m)));regrade(G);loadGuide(et(G.date)).then(g=>{gd=g;draw()});draw()}catch(e){if(me!==run)return;if(!S)fail($('gh'),'this game');console.error(e)}
  if(!G||G.state!=='post')again(pull,G?.state==='in'?25e3:12e4,me)}
 resume=pull;loadOwn().then(()=>{if(G)regrade(G);draw()});pull()}

// ---- standings
let conf='East';
async function standingsView(){const me=++run;resume=null;app.innerHTML=`<div class="in"><h1 style="padding-top:16px">Standings</h1><div class="chips" id="c" style="margin:12px 0">${['East','West','League'].map(c=>`<button class="pill" data-c="${c}">${c}</button>`).join('')}</div><div id="t" class="soft">Loading…</div></div>`;
 try{const d=await get(E+'v2/sports/basketball/nba/standings?level=3',12e4);if(me!==run)return;const all=d.children.flatMap(c=>c.children.flatMap(v=>v.standings.entries).map(e=>({c:/east/i.test(c.name)?'East':'West',k:code(e.team.abbreviation),s:Object.fromEntries(e.stats.map(s=>[s.type,s]))})));
  const draw=()=>{for(const b of $('c').children)b.setAttribute('aria-pressed',b.dataset.c===conf);const v=(e,t)=>e.s[t]?.displayValue??'',w=e=>e.s.winpercent?.value||0,l=all.filter(e=>conf==='League'||e.c===conf).sort((a,b)=>conf==='League'?w(b)-w(a):(a.s.playoffseed?.value||99)-(b.s.playoffseed?.value||99)),f=l[0],gb=e=>((f.s.wins.value-e.s.wins.value)+(e.s.losses.value-f.s.losses.value))/2;
   const C=[['W','wins'],['L','losses'],['GB',e=>gb(e)>0?gb(e):'–'],['L10','lasttengames'],['Streak','streak'],['Diff','differential'],['Home','home'],['Road','road'],['PPG','avgpointsfor'],['Allowed','avgpointsagainst']];
   $('t').className='';$('t').innerHTML=`<div class="scroll"><table><tr><th>Team</th>${C.map(c=>`<th>${c[0]}</th>`).join('')}</tr>${l.map((e,i)=>`<tr class="${conf!=='League'&&(i===6||i===10)?'cut':''} ${fav.includes(e.k)?'me':''}"><td>${i+1}. ${logo(e.k)}<a href="#team-${e.k}">${esc(T[e.k]?.[1]||e.k)}</a></td>${C.map(c=>`<td>${typeof c[1]==='function'?c[1](e):esc(v(e,c[1]))}</td>`).join('')}</tr>`).join('')}</table></div>${conf==='League'?'':'<p class="soft small" style="margin-top:10px">Lines mark the top 6 (in the playoffs) and 7 to 10 (play-in).</p>'}`};
  $('c').onclick=e=>{if(e.target.dataset.c){conf=e.target.dataset.c;draw()}};draw()}catch(e){console.error(e);if(me===run)fail($('t'),'the standings')}}

// ---- stats
const CAT=[['Points','offensive.avgPoints'],['Rebounds','general.avgRebounds'],['Assists','offensive.avgAssists'],['Steals','defensive.avgSteals'],['Blocks','defensive.avgBlocks'],['3-pointers','offensive.avgThreePointFieldGoalsMade'],['FG%','offensive.fieldGoalPct'],['3P%','offensive.threePointFieldGoalPct'],['FT%','offensive.freeThrowPct'],['Double-doubles','general.doubleDouble'],['Triple-doubles','general.tripleDouble']];
let cat=0,mode='players',ts='pts';
async function statsView(){const me=++run;resume=null;const yr=+today().slice(0,4)+(+today().slice(5,7)>=9?1:0);
 app.innerHTML=`<div class="in"><h1 style="padding-top:16px">Stats</h1><div class="row" id="m" style="margin:12px 0"><button class="pill" data-m="players">Players</button><button class="pill" data-m="teams">Teams</button></div><div class="chips" id="c"></div><div id="t" class="soft" style="margin-top:12px">Loading…</div></div>`;
 const val=(cats,row,c,n)=>{const i=cats.findIndex(k=>k.name===c),j=cats[i]?.names?.indexOf(n);return row.categories?.[i]?.values?.[j]};
 async function draw(){for(const b of $('m').children)b.setAttribute('aria-pressed',b.dataset.m===mode);const T0=$('t');
  try{if(mode==='players'){$('c').innerHTML=CAT.map((c,i)=>`<button class="pill" data-i="${i}" aria-pressed="${i===cat}">${c[0]}</button>`).join('');const at=cat,[c,n]=CAT[cat][1].split('.'),d=await get(`${W}statistics/byathlete?limit=30&sort=${CAT[cat][1]}:desc&season=${yr}&seasontype=2&isqualified=true`,6e5);if(me!==run||at!==cat||mode!=='players')return;
    const f=(x,p=1)=>x==null?'–':(+x).toFixed(p),X=[['PTS','offensive','avgPoints'],['REB','general','avgRebounds'],['AST','offensive','avgAssists'],['STL','defensive','avgSteals'],['BLK','defensive','avgBlocks']],whole=/Double/.test(n);if(cat<5)X.splice(cat,1);
    T0.className='';T0.innerHTML=`<div class="scroll"><table><tr><th>Player</th><th>${CAT[cat][0]}</th><th>GP</th>${X.map(x=>`<th>${x[0]}</th>`).join('')}</tr>${(d.athletes||[]).map((r,i)=>{const a=r.athlete,k=code(a.teamShortName);return`<tr class="${fav.includes(k)?'me':''}"><td>${i+1}. ${logo(k)}${ext(`https://www.espn.com/nba/player/_/id/${esc(a.id)}`,esc(a.shortName))}</td><td><b>${f(val(d.categories,r,c,n),whole?0:1)}</b></td><td>${f(val(d.categories,r,'general','gamesPlayed'),0)}</td>${X.map(x=>`<td>${f(val(d.categories,r,x[1],x[2]))}</td>`).join('')}</tr>`}).join('')}</table></div>`}
   else{const d=await get(E+'v2/sports/basketball/nba/standings?level=3',12e4),b=await get(`${W}statistics/byteam?season=${yr}&seasontype=2&limit=30`,6e5).catch(()=>null);if(me!==run||mode!=='teams')return;
    const l=d.children.flatMap(c=>c.children.flatMap(v=>v.standings.entries)).map(e=>{const s=Object.fromEntries(e.stats.map(s=>[s.type,s.value])),k=code(e.team.abbreviation),r=b?.teams?.find(t=>code(t.team?.abbreviation)===k),g=(c,n)=>r?val(b.categories,r,c,n):null;return{k,pts:s.avgpointsfor,opp:s.avgpointsagainst,diff:s.differential,reb:g('general','avgRebounds'),ast:g('offensive','avgAssists'),fg:g('offensive','fieldGoalPct'),tp:g('offensive','threePointFieldGoalPct'),tm:g('offensive','avgThreePointFieldGoalsMade'),to:g('offensive','avgTurnovers')}});
    const C=[['pts','PPG'],['opp','Allowed',1],['diff','Diff'],['reb','REB'],['ast','AST'],['fg','FG%'],['tp','3P%'],['tm','3PM'],['to','TO',1]].filter(c=>l.some(r=>r[c[0]]!=null));$('c').innerHTML=C.map(c=>`<button class="pill" data-t="${c[0]}" aria-pressed="${c[0]===ts}">${c[1]}</button>`).join('');const low=C.find(c=>c[0]===ts)?.[2];l.sort((a,z)=>low?a[ts]-z[ts]:z[ts]-a[ts]);
    T0.className='';T0.innerHTML=`<div class="scroll"><table><tr><th>Team</th>${C.map(c=>`<th>${c[1]}</th>`).join('')}</tr>${l.map((r,i)=>`<tr class="${fav.includes(r.k)?'me':''}"><td>${i+1}. ${logo(r.k)}<a href="#team-${r.k}">${esc(T[r.k]?.[1]||r.k)}</a></td>${C.map(c=>`<td>${c[0]===ts?'<b>':''}${r[c[0]]==null?'–':(+r[c[0]]).toFixed(1)}${c[0]===ts?'</b>':''}</td>`).join('')}</tr>`).join('')}</table></div>`}
  }catch(e){console.error(e);if(me===run)fail(T0,'stats')}}
 $('m').onclick=e=>{if(e.target.dataset.m){mode=e.target.dataset.m;$('t').innerHTML='Loading…';draw()}};
 $('c').onclick=e=>{const d=e.target.dataset;if(d.i)cat=+d.i;else if(d.t)ts=d.t;else return;draw()};draw()}

// ---- news
async function newsView(kind){const me=++run;resume=null;app.innerHTML=`<div class="in"><h1 style="padding-top:16px;margin-bottom:12px">News</h1>${tabs([['news','Headlines'],['injuries','Injuries'],['moves','Trades and signings']],kind)}<div id="t" class="soft" style="margin-top:12px">Loading…</div></div>`;
 try{let h;if(kind==='news'){const d=await get(E+N+'news?limit=40',3e5);h=(d.articles||[]).filter(a=>!hide||a.type!=='Recap').map(a=>`<a class="item" href="${url(a.links?.web?.href)}" target="_blank" rel="noopener"><b>${esc(a.headline)}</b><span>${a.type==='Recap'?'Game recap, ':''}${ago(a.published)}</span></a>`).join('')}
  else if(kind==='injuries'){const d=await get(E+N+'injuries',6e5),l=(d.injuries||[]).map(t=>({t,k:code(t.injuries?.[0]?.athlete?.team?.abbreviation)}));l.sort((a,b)=>fav.includes(b.k)-fav.includes(a.k));h=l.map(({t,k})=>`<div class="box"><h3>${esc(t.displayName)}</h3><ul>${t.injuries.map(i=>`<li><b>${esc(i.athlete?.displayName)}</b>, ${esc(i.status)}${i.details?.returnDate?`, expected ${esc(say(i.details.returnDate,{month:'short',day:'numeric'}))}`:''}. <span class="soft">${esc(i.shortComment||'')}</span></li>`).join('')}</ul></div>`).join('')}
  else{const d=await get(E+N+'transactions?limit=50',6e5);h=(d.transactions||[]).map(t=>`<div class="item">${logo(code(t.team?.abbreviation)).replace('class="logo"','class="logo" style="width:26px;height:24px;float:left;margin:2px 10px 0 0"')}<b>${esc(t.description)}</b><span>${esc(t.team?.displayName)}, ${esc(say(t.date.slice(0,10),{month:'short',day:'numeric'}))}</span></div>`).join('')}
  if(me===run){$('t').className='';$('t').innerHTML=h||'<p class="soft">Nothing right now.</p>'}}catch(e){console.error(e);if(me===run)fail($('t'),'the news')}}

// ---- team
async function teamView(k){const me=++run;resume=null;const t=T[k];if(!t)return location.replace('#standings');const s=t[3]||k.toLowerCase();
 app.innerHTML=`<div class="in"><a class="back" href="#standings">‹ Standings</a></div><div class="under" style="background:${t[2]}"><div class="in">${logo(k).replace('class="logo"','class="logo" style="width:84px;height:74px"')}<b style="font-size:38px">${esc(t[0]+' '+t[1])}</b><button class="btn" id="fv" style="border:0"></button></div></div><div class="in" id="t"><p class="soft" style="padding-top:12px">Loading…</p></div>`;
 const fb=()=>{$('fv').textContent=fav.includes(k)?'★ Favorite':'☆ Make favorite'};fb();$('fv').onclick=()=>{fav=fav.includes(k)?fav.filter(x=>x!==k):[...fav,k];save('fav',fav);syncPush();fb()};
 try{const yr=+today().slice(0,4)+(+today().slice(5,7)>=9?1:0),[d,r]=await Promise.all([get(`${E}${N}teams/${s}/schedule?season=${yr}`,6e5),get(`${E}${N}teams/${s}/roster`,36e5).catch(()=>null)]);if(me!==run)return;
  const ev=(d.events||[]).map(e=>{const c=e.competitions[0],m=c.competitors.find(x=>code(x.team?.abbreviation)===k)||c.competitors[0],o=c.competitors.find(x=>x!==m);return{id:e.id,date:e.date,st:c.status?.type?.state,m,o,h:m.homeAway==='home',sc:x=>x.score?.displayValue??x.score??''}});
  const done=ev.filter(e=>e.st==='post').slice(-8).reverse(),next=ev.filter(e=>e.st!=='post').slice(0,8);
  const row=e=>`<tr><td><a href="#game-${esc(e.id)}">${say(et(e.date),{month:'short',day:'numeric'})}</a></td><td style="text-align:left">${e.h?'vs':'at'} ${logo(code(e.o.team?.abbreviation))}${esc(T[code(e.o.team?.abbreviation)]?.[1]||e.o.team?.displayName)}</td><td>${e.st==='post'?(hide?`<a href="#game-${esc(e.id)}">Replay</a>`:`${e.m.winner?'W':'L'} ${esc(e.sc(e.m))}-${esc(e.sc(e.o))}`):new Date(e.date).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}</td></tr>`;
  const A=(r?.athletes||[]).flatMap(a=>a.items||[a]);
  $('t').innerHTML=`${d.team?.recordSummary?`<p style="margin-top:12px" class="soft">${esc(d.team.recordSummary)}${d.team.standingSummary?', '+esc(d.team.standingSummary):''}</p>`:''}<h2>Next games</h2><div class="scroll"><table>${next.map(row).join('')||'<tr><td>None scheduled</td></tr>'}</table></div><h2>Recent games</h2><div class="scroll"><table>${done.map(row).join('')||'<tr><td>None yet</td></tr>'}</table></div>${A.length?`<h2>Roster</h2><div class="scroll"><table><tr><th>Player</th><th>No.</th><th>Pos</th><th>Age</th><th>Height</th><th>Status</th></tr>${A.map(a=>`<tr><td>${ext(`https://www.espn.com/nba/player/_/id/${esc(a.id)}`,esc(a.displayName))}</td><td>${esc(a.jersey)}</td><td>${esc(a.position?.abbreviation)}</td><td>${esc(a.age)}</td><td>${esc(a.displayHeight)}</td><td>${esc(a.injuries?.[0]?.status||'')}</td></tr>`).join('')}</table></div>`:''}`}catch(e){console.error(e);if(me===run)fail($('t'),'this team')}}

// ---- notifications
const PK=[['hot','A game gets worth turning on (80 or higher)'],['ot','A game goes to overtime'],['tip','A favorite team is about to tip off'],['final','A favorite team finishes'],['recap',"The NBA's nightly recap is posted"],['guide','The daily guide is ready']];
let push=load('push',{url:'',on:false,p:{hot:true,ot:true,tip:true,final:false,recap:true,guide:false}});
const b64=s=>Uint8Array.from(atob((s+'='.repeat((4-s.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const prefs=()=>({...push.p,fav,local,quiet:hide});
async function syncPush(){if(!push.on||!push.url)return;try{const r=await navigator.serviceWorker.ready,s=await r.pushManager.getSubscription();if(s)await fetch(push.url+'/sub',{method:'POST',body:JSON.stringify({sub:s,prefs:prefs()})})}catch{}}
async function turnOn(){const st=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
 if(!('serviceWorker'in navigator)||!('PushManager'in window))throw Error(st?"This phone's browser doesn't support notifications.":'On iPhone, notifications only work after you add this site to your Home Screen and open it from there.');
 if(!push.url)throw Error('Add the notification server address first.');
 if(await Notification.requestPermission()!=='granted')throw Error('Notifications are blocked. Allow them for this app in your phone settings.');
 const k=await(await fetch(push.url+'/key')).json(),r=await navigator.serviceWorker.ready;let s=await r.pushManager.getSubscription();if(s){await s.unsubscribe()}s=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(k.key)});
 const x=await fetch(push.url+'/sub',{method:'POST',body:JSON.stringify({sub:s,prefs:prefs(),hello:true})});if(!x.ok)throw Error('The notification server said no.');push.on=true;save('push',push)}
async function settingsView(){++run;resume=null;if(!push.url){try{const c=await own('data/config.json',6e4);if(c.push){push.url=c.push;save('push',push)}}catch{}}
 const teams=(id,l)=>`<div class="grid" id="${id}">${Object.keys(T).map(k=>`<button data-k="${k}" aria-pressed="${l.includes(k)}">${k}</button>`).join('')}</div>`;
 app.innerHTML=`<div class="in"><h1 style="padding:16px 0 12px">Settings</h1>
 <div class="set"><h3 style="margin-top:0">Notifications</h3><p class="soft" id="pm">${push.on?'On for this device.':push.url?'Off.':'Not set up yet. They need a small free notification server, which only has to be set up once.'}</p>${PK.map(([k,t])=>`<label class="chk"><input type="checkbox" data-p="${k}" id="p-${k}" ${push.p[k]?'checked':''}>${t}</label>`).join('')}<label class="small soft" for="pu">Notification server address</label><input type="url" id="pu" placeholder="https://" value="${esc(push.url)}" autocapitalize="off" autocorrect="off"><div class="row"><button class="pill" id="pon">${push.on?'Turn off':'Turn on'}</button>${push.on?'<button class="pill" id="pt">Send a test</button>':''}</div></div>
 <div class="set"><label class="chk"><input type="checkbox" id="hs" ${hide?'checked':''}>Hide scores everywhere, including notifications</label></div>
 <div class="set"><h3 style="margin-top:0">Favorite teams</h3>${teams('fv',fav)}</div>
 <div class="set"><h3 style="margin-top:0">Blacked out for you</h3><p class="soft">These games never get picked as the one to turn on.</p>${teams('lc',local)}</div>
 <div class="set"><h3 style="margin-top:0">How scores work</h3><p class="soft">Live games get 0 to 100. Closeness counts most, and more as time runs out. Good teams, comebacks, big nights and overtime add to it. 80 or more means turn it on. Preview scores come from the daily guide, or from the betting line and records when there isn't one. Finished games get a replay score.</p></div>
 <p class="soft small">Scores and stats come from ESPN. Videos are the NBA's, on YouTube. Not affiliated with the NBA or ESPN.</p></div>`;
 const tog=(id,g,s)=>$(id).onclick=e=>{const k=e.target.dataset.k;if(!k)return;const l=g(),n=l.includes(k)?l.filter(x=>x!==k):[...l,k];s(n);e.target.setAttribute('aria-pressed',n.includes(k));syncPush()};
 tog('fv',()=>fav,n=>{fav=n;save('fav',n)});tog('lc',()=>local,n=>{local=n;save('local',n)});
 $('hs').onchange=e=>{hide=e.target.checked;save('hide',hide);syncPush()};
 app.querySelectorAll('[data-p]').forEach(i=>i.onchange=()=>{push.p[i.dataset.p]=i.checked;save('push',push);syncPush()});
 $('pu').onchange=e=>{const v=e.target.value.trim().replace(/\/+$/,'');push.url=/^https:\/\//.test(v)?v:'';e.target.value=push.url;save('push',push)};
 $('pon').onclick=async()=>{const m=$('pm');if(push.on){try{const r=await navigator.serviceWorker.ready,s=await r.pushManager.getSubscription();if(s){await fetch(push.url+'/sub',{method:'DELETE',body:JSON.stringify({sub:s})}).catch(()=>{});await s.unsubscribe()}}catch{}push.on=false;save('push',push);return settingsView()}
  m.className='soft';m.textContent='Turning on…';try{await turnOn();settingsView()}catch(e){m.className='bad';m.textContent=e.message}};
 if($('pt'))$('pt').onclick=async()=>{const s=await(await navigator.serviceWorker.ready).pushManager.getSubscription(),r=await fetch(push.url+'/test',{method:'POST',body:JSON.stringify({sub:s})}).catch(()=>null);$('pm').textContent=r?.ok?'Sent. It should show up in a few seconds.':'The test failed. Turn notifications off and on again.'}}

function route(){clearTimeout(timer);const h=location.hash.slice(1)||'games',m=/^(day|game|team)-(.+)$/.exec(h);
 const tab=m?(m[1]==='team'?'standings':'games'):['injuries','moves'].includes(h)?'news':h;document.querySelectorAll('nav a').forEach(a=>a.dataset.n===tab?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));document.title='NBA home';scrollTo(0,0);
 if(m?.[1]==='game')return gameView(m[2]);if(m?.[1]==='team')return teamView(m[2]);if(m?.[1]==='day'&&/^\d{4}-\d\d-\d\d$/.test(m[2]))return dayView(m[2]);
 ({standings:standingsView,stats:statsView,settings:settingsView,news:()=>newsView('news'),injuries:()=>newsView('injuries'),moves:()=>newsView('moves')}[h]||(()=>dayView(today())))()}
addEventListener('hashchange',route);route();
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').then(()=>syncPush()).catch(()=>{});
document.querySelector('nav a[data-n=games]').addEventListener('click',()=>{if(['','#games'].includes(location.hash))route()});
