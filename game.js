'use strict';
/* Агент Tbilisi — игровая логика: агент Homes in Georgia, стандарты MOLECULA, реальные объекты hge.ge. */
let LST = [], METRO = [], PPM = {};
const S = {}; let PL = null; let MYCAR = null; let INT = null;
const SAVE_KEY = 'hig-agent-tbilisi-v1';
const keys = {}; const pressed = {};
let modal = 0, phoneOn = false, lastT = 0, routePath = null, routeFor = '', routeT = 0, toastT = 0;
let rival = null;

const OWNER_FIRST_F = ['Нино', 'Тамар', 'Мака', 'Кетеван', 'Эка', 'Натия', 'Софо', 'Лиа', 'Манана', 'Ирма', 'Мариам', 'Нана'];
const OWNER_FIRST_M = ['Гиорги', 'Леван', 'Зураб', 'Гела', 'Важа', 'Тенгиз', 'Бесик', 'Ника', 'Гоча', 'Мераб', 'Резо', 'Бадри'];
const OWNER_LAST = ['Беридзе', 'Капанадзе', 'Гелашвили', 'Микадзе', 'Чхеидзе', 'Цинцадзе', 'Abashidze', 'Джапаридзе', 'Кобахидзе', 'Гогичаишвили', 'Чиковани', 'Мачавариани', 'Ломидзе', 'Хуцишвили'];
const CLIENTS = [['Анна', 'из Москвы'], ['Ави', 'из Тель-Авива'], ['Приya', 'из Бангалора'], ['Том', 'из Лондона'], ['Мариам', 'из Батуми'], ['Олег', 'из Киева'], ['Лукас', 'из Берлина'], ['Айгерим', 'из Алматы'], ['Сара', 'из Дубая'], ['Дмитрий', 'из Минска'], ['Эмма', 'из Варшавы'], ['Арам', 'из Еревана']];
const TYPES = {
  pro: { n: 'Профи рынка', t0: 50 }, novice: { n: 'Новичок рынка', t0: 56 }, old: { n: '«Вылетевший на два года»', t0: 46 }, rude: { n: '«Хам»', t0: 36 }, unsure: { n: 'Неуверенный', t0: 50 }
};
const SOURCES = ['бот @georgia_aparts_bot', 'SS.ge', 'группа «Собственники Tbilisi»', 'MyHome.ge', 'Klumba', 'комментарий под Reels', 'расклейка у подъезда'];
const DIST_EN = { 'Ваке': 'Vake', 'Вера': 'Vera', 'Сабуртало': 'Saburtalo', 'Мтацминда': 'Mtatsminda', 'Сололаки': 'Sololaki', 'Чугурети': 'Chugureti', 'Дидубе': 'Didube', 'Надзаладеви': 'Nadzaladevi', 'Авлабари': 'Avlabari', 'Old Tbilisi': 'OldTbilisi', 'Исани': 'Isani', 'Крцаниси': 'Krtsanisi', 'Lisi': 'Lisi' };
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
const fmtT = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0'); };
const money = v => '$' + Math.round(v).toLocaleString('en-US');
const usd = v => '$' + (Math.round(v * 100) / 100).toFixed(2);
const beds = L => L.beds ? `${L.beds} ${plural(L.beds, 'спальня', 'спальни', 'спален')}` : 'студия';
function P(lat, lon) { const m = W_.meta; return [(lon - m.origin[1]) * m.kx, -(lat - m.origin[0]) * m.ky]; }

/* ---------- places ---------- */
const PLACES = {};
let ATENI_BOUNDS = null;
function initPlaces() {
  const [cx0, cy0] = P(41.7085906, 44.7775842); PLACES.chiti = { x: cx0, y: cy0, name: 'Chiti Café', sub: 'Takaishvili Street, Vera · 10:00–21:00', col: '#2e9e5b' };
  const [sx, sy] = P(41.70552, 44.78655); PLACES.stamba = { x: sx, y: sy, name: 'Homes in Georgia Office', sub: 'Stamba, 14 Kostava Street', col: '#032D6A' };
  for (const k of ['chiti', 'stamba']) { const p = PLACES[k]; const e = entrance(p.x, p.y); p.ex = e[0]; p.ey = e[1]; }
}
function entrance(x, y) {
  const r = nearestRoad(x, y, 120); if (!r) return [x, y];
  let dx = x - r.qx, dy = y - r.qy, d = hyp(dx, dy);
  if (d < 1e-3) { dx = -r.dy; dy = r.dx; d = hyp(dx, dy) || 1; }
  const off = Math.min(d, r.r.w / 2 + 2.3);
  let ex = r.qx + dx / d * off, ey = r.qy + dy / d * off;
  for (let k = 0; k < 6 && collide(ex, ey, .5, true); k++) { ex -= dx / d * .6; ey -= dy / d * .6; }
  return [ex, ey];
}

/* ---------- state ---------- */
function newState(name) {
  delete S.vNotes;delete S.vCards;delete S.campaign;delete S.party;delete S.demo;if(typeof PARTY_ROOM!=='undefined')PARTY_ROOM=null;
  Object.assign(S, { v: 1, name: name || 'Агент', money: 150, deals: 0, excl: 0, rep: 50, energy: 100, day: 1, t: 9 * 60, wanted: 0, wantedT: 0, leads: [], posts: [], calls: [], stats: { calls: 0, photos: 0, posts: 0, shows: 0, fines: 0 }, dayStats: null, nextLead: 9 * 60 + 40, tips: {}, target: null, fixedWarn: false, carHp: 100, lastPhoneFine: 0 });
  S.dayStats = { calls: 0, photos: 0, posts: 0, shows: 0, deals: 0, earned: 0 };
  const near = LST.filter(l => l.svc === 'rent').map(l => [l, hyp(l.x - PLACES.chiti.x, l.y - PLACES.chiti.y) - (l.ph ? 900 : 0)]).sort((a, b) => a[1] - b[1]);
  for (let i = 0; i < 3; i++) addLead(near[i][0], i === 0 ? 'novice' : null, i === 2);
}
function addLead(L, type, hot) {
  if (!L || S.leads.some(x => x.id === L.id)) return null;
  const fem = Math.random() < .5;
  const owner = { name: `${pick(fem ? OWNER_FIRST_F : OWNER_FIRST_M)} ${pick(OWNER_LAST)}`, fem, type: type || pick(Object.keys(TYPES)), phone: '9955' + String(Math.floor(10000000 + Math.random() * 89999999)) };
  const lead = { id: L.id, owner, st: 'new', trust: 0, fixed: false, excl: false, appt: null, shots: [], q: 0, price: L.price, src: hot ? 'SS.ge' : pick(SOURCES), hot: !!hot, created: S.t + (S.day - 1) * 1440, client: null, show: null, clientT: null, fails: 0, promised: false, regOK: true, callAgain: 0 };
  S.leads.push(lead);
  return lead;
}
const LB = id => LST.find(l => l.id === id);
const now = () => (S.day - 1) * 1440 + S.t;

/* ---------- loading ---------- */
async function fetchJSON(url, w0, w1) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const rd = r.body && r.body.getReader ? r.body.getReader() : null;
  if (!rd) return r.json();
  const parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; $('lmsg').textContent = `Loading city… ${(got / 1048576).toFixed(1)} MB`; $('lpb').style.width = (w0 + Math.min(1, got / 2.2e6) * (w1 - w0)) + '%'; }
  const all = new Uint8Array(got); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  return JSON.parse(new TextDecoder().decode(all));
}
async function boot() {
  try {
    const [MAP, LS] = await Promise.all([fetchJSON('data/map.json?v=walk1', 0, 30), fetchJSON('data/listings.json?v=names1', 30, 35)]);
    const BLD = await fetchJSON('data/buildings.json?v=walk1', 35, 85);
    $('lmsg').textContent = 'Building Tbilisi streets, homes and bridges…'; $('lpb').style.width = '90%';
    await new Promise(r => setTimeout(r, 30));
    const [district,sab]=await Promise.all(['vake','saburtalo'].map(name=>
      fetch('data/'+name+'.json?v=walk1').then(r=>r.json()).catch(err=>{console.warn(name,err);return null})));
    if(sab){MAP.roads.push(...sab.roads);BLD.push(...sab.extra)}
    if(district?.extra)BLD.push(...district.extra);
    try{await Lisi.extend(MAP,BLD);}catch(err){console.warn(err);}
    if(sab)MAP.meta.bounds[0]=-7500;
    buildWorld(MAP, BLD);
    if(Lisi.path){Lisi.house=W_.blds.at(-1);Lisi.house.lisi=true;}
    await FlightWorld.load();FlightWorld.prepare();buildMini();
    try{if(district)Vake.init(district);if(sab)Vake.init(sab)}catch(e){console.warn('Ваке',e)}
    await Live.ready;
    LST = LS.listings; METRO = LS.metro.map(([n, x, y]) => ({ n, x, y }));
    const acc = {};
    for (const l of LST) if (l.svc === 'rent' && l.area > 15) { (acc[l.dist] = acc[l.dist] || []).push(l.price / l.area); }
    for (const k in acc) { const a = acc[k].sort((x, y) => x - y); PPM[k] = a[Math.floor(a.length / 2)]; }
    for (const l of LST) { const e = entrance(l.x, l.y); l.ex = e[0]; l.ey = e[1]; const r = nearestRoad(l.ex, l.ey, 80); l.street = r ? (r.r.en || r.r.ru) : ''; l.streetEn = r ? (r.r.en || '') : ''; }
    for (const m of METRO) { const e = entrance(m.x, m.y); m.ex = e[0]; m.ey = e[1]; }
    if(sab){
      METRO=METRO.filter(m=>!Vake.entries.some(p=>hyp(m.x-p.x,m.y-p.y)<245));
      for(const p of Vake.entries)if(!METRO.some(m=>m.n===p.n))METRO.push(p);
    }
    initPlaces();
    FlatTours.init();
    await loadDemoConfig();
    await campaignLoad();
    try { ATENI_BOUNDS = await (await fetch('data/ateni-bounds.json')).json(); } catch (e) { console.warn('План Атени не загрузился, используется базовая планировка'); }
    $('load').style.display = 'none';
    resize();
    const query=new URLSearchParams(location.search);
    if(FlatTours.preview(query.get('area'))){ /* parked by a modelled apartment */ }
    else if(sab&&query.get('area')==='saburtalo')Vake.saburtalo();
    else if(['pixel','vake','bus'].includes(query.get('area'))&&Vake.points.length)Vake.start(query.get('area')==='pixel',query.get('area')==='bus');
    else if(Lisi.path&&West.options.some(v=>v[0]===query.get('drive')))West.launch(query.get('drive'));
    else if(Lisi.path&&query.get('mode')==='trips')West.menu();
    else if(Lisi.path&&new URLSearchParams(location.search).get('district')==='lisi')Lisi.district();
    else startScreen();
    requestAnimationFrame(loop);
  } catch (e) { $('lmsg').textContent = 'Map unavailable: ' + e.message; console.error(e); }
}

/* ---------- start / save ---------- */
function startScreen() {
  if(Lisi.active||Vake.preview){location.href='./';return;}
  let saved = null; try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { }
  modal++;
  overlay(`<div class="wm" style="text-align:left;padding:0">HOMES<span>IN <svg viewBox="0 0 10 10"><path fill="#E3172D" d="M4 0h2v4h4v2H6v4H4V6H0V4h4z"/></svg> GEORGIA</span></div>
  <div class="camp-kicker">HOMES IN GEORGIA · AGENT STORY</div><h1>Light Up the City</h1>
  ${installHTML()}
  <p>Start in Old Tbilisi with David. Close ten training deals, light up the city and meet the team at Joys.</p>
  <p><input class="t" id="nm" maxlength="24" placeholder="Agent name" value="${esc(saved ? saved.name : (TG && TG.initDataUnsafe && TG.initDataUnsafe.user ? TG.initDataUnsafe.user.first_name || '' : ''))}"></p>
  <details><summary style="cursor:pointer;min-height:36px;font-weight:700">How to play</summary>${ctrlHelp()}</details>
  <p class="mut">Owners, clients and phone numbers are fictional. Listing details and photos come from hge.ge. Training follows the Homes in Georgia standards in MOLECULA.</p>
  <div class="mpick"><button class="big" id="campaign"><b>Train with David</b><small>Start in Old Tbilisi</small></button>${CAMPAIGN_PROGRESS.snapshot?'<button class="big" id="campaignContinue"><b>Continue with David</b><small>Saved campaign</small></button>':''}<button id="campaignJournal">David’s missions · ${CAMPAIGN_PROGRESS.completed.length}/10 · chapters and results</button><button class="big" id="demo"><b>Mission 1 · First deal</b><small>Take photos, show the apartment and sign the agreement</small></button>
  <button class="big" id="corp" style="background:#7a3fb0"${window.corpStart ? '' : ' disabled'}><b>Mission 2 · Team night</b><small>${window.corpStart ? 'Joys · 18:00 · Meet the team and play pool' : 'Coming soon'}</small></button></div>
  <details><summary style="cursor:pointer;min-height:36px">Other modes</summary><button class="big" id="go" style="background:#4A5A75">Free play</button> ${saved ? `<button class="big" id="cont" style="background:#032D6A">Continue · Day ${saved.day}, ${money(saved.money)}</button>` : ''}</details>`);
  const nm = () => $('nm').value.trim() || 'Агент';
  const go = () => { audioInit(); newState(nm()); S.demo = null; spawnWorld(); closeOverlay(); modal--; tutorial(); };
  $('campaign').onclick=()=>{audioInit();const n=$('nm').value.trim()||'Сандро';closeOverlay();modal--;campaignStart(n);};
  if($('campaignContinue'))$('campaignContinue').onclick=()=>{audioInit();closeOverlay();modal--;campaignResume();};
  $('campaignJournal').onclick=()=>{closeOverlay();modal--;campaignJournal(true);};
  $('demo').onclick = () => { audioInit(); const n = nm(); closeOverlay(); modal--; demoStart(n); };
  if (window.corpStart) $('corp').onclick = () => { audioInit(); const n = nm(); closeOverlay(); modal--; corpStart(n); };
  $('go').onclick = go; if ($('inst')) $('inst').onclick = () => { installEv && installEv.prompt(); installEv = null; $('inst').remove(); };
  if (saved) $('cont').onclick = () => { audioInit(); loadState(saved); closeOverlay(); modal--; toast(`Day ${S.day}`, fmtT(S.t)); };
}
function saveGame(silent) {
  if(Lisi.active||Vake.preview)return;
  if(S.campaign){campaignSave();return;}
  if (S.demo || S.party) return;
  try {
    const p = PL.car || PL;
    const data = JSON.parse(JSON.stringify(S)); data.pos = [p.x, p.y];
    for (const l of data.leads || []) for (const sh of l.shots || []) delete sh.img; // pictures stay in memory only
    delete data.rec; data.car = MYCAR ? [MYCAR.x, MYCAR.y, MYCAR.a, MYCAR.hp] : null;
    localStorage.setItem(SAVE_KEY, JSON.stringify(data)); if (!silent) log('Игра сохранена');
  } catch (e) { if (!silent) log('Сохранение недоступно в этом браузере'); }
}
function loadState(d) {
  for (const k in S) delete S[k]; Object.assign(S, d);
  S.leads = S.leads.filter(l => LB(l.id));
  if(S.target&&/[\u0400-\u052f]/.test(S.target.label)){
    const t=S.target;
    t.label=Vake.around(t.x,t.y,3).find(p=>p.k!=='cross'&&p.k!=='light')?.n||LST.find(l=>l.id===t.id)?.street||'Destination';
  }
  spawnWorld(d.pos, d.car);
}
function spawnWorld(pos, car) {
  ent.cars = []; ent.peds = []; if (typeof Walkers !== 'undefined') Walkers.reset();
  const c = PLACES.chiti; const nr = nearestRoad(c.ex, c.ey, 60);
  let cx0 = c.ex, cy0 = c.ey, ca = 0;
  if (nr) { const L = hyp(nr.dx, nr.dy) || 1; ca = Math.atan2(nr.dy, nr.dx); cx0 = nr.qx + (-nr.dy / L) * (nr.r.w / 2 - 1.2); cy0 = nr.qy + (nr.dx / L) * (nr.r.w / 2 - 1.2); }
  MYCAR = mkCar(car ? car[0] : cx0, car ? car[1] : cy0, car ? car[2] : ca, 'prius', '#f4f4f2'); MYCAR.keep = true; MYCAR.mine = true; MYCAR.hp = car ? car[3] : 100; MYCAR.driver = false; MYCAR.l = 4.35; MYCAR.w = 1.94;
  ent.cars.push(MYCAR);
  PL = { x: pos ? pos[0] : c.ex, y: pos ? pos[1] : c.ey, a: 0, ph: 0, car: null, shirt: '#032D6A', skin: '#e9bf98', hair: '#2a1d14', pants: '#1c2233', st: 'walk' };
  cam.x = PL.x; cam.y = PL.y;
  for (let i = 0; i < 10; i++) spawnTraffic(PL.x, PL.y);
}
function tutorial() {
  modal++;
  overlay(`<h2>Первый день</h2>
  <p>Вы в кафе <b>Chiti</b> на ул. Такаишвили. Ваш белый Prius с логотипом Homes in Georgia припаркован у входа.</p>
  <p><b>Цикл агента</b> по стандартам компании:</p>
  <p>1. <b>Звонок собственнику</b> из CRM: представиться, понять тип собственника, задать ключевые вопросы, назвать условия (50% одного месяца платит собственник, клиенту из канала — 0%).<br>
  2. <b>Фиксация в CRM</b> до съёмки — иначе собственник не закреплён за вами (90 дней).<br>
  3. <b>Съёмка</b>: минимум 9 фото, все комнаты и экстерьер; уберите лишнее, включите свет, снимайте из угла.<br>
  4. <b>Owner Information</b> и пост в канал: адрес как в Google Maps, телефон с 995, главное фото — гостиная или кухня, не санузел.<br>
  5. <b>Клиент и показ</b>: задайте вопросы клиенту, не обещайте за собственника, подпишите договор.</p>
  <p>Правило <b>5+5</b>: сделки №1–5 — ваши 25% комиссии, №6–10 — 50%. Дальше лестница 50 → 70 → 90 по эксклюзивам.</p>
  <button class="big" id="go">Открыть телефон</button>`);
  $('go').onclick = () => { closeOverlay(); modal--; openPhone('crm'); };
}

/* ---------- input ---------- */
function gameKey(e) {
  const k = e.key.toLowerCase();
  if (/^Key[A-Z]$/.test(e.code || '')) return e.code.slice(3).toLowerCase();
  return ({'у':'e','ц':'w','ф':'a','ы':'s','в':'d','а':'f','з':'p','п':'g','м':'v','ь':'m','с':'c','р':'h'})[k] || k;
}
function activateAction() {
  if (!PL || modal || phoneOn || dlgState.on) return;
  if (typeof PARTY_ROOM !== 'undefined' && PARTY_ROOM) { partyAction(); return; }
  if (INT) { pressed.e = true; return; }
  const it = nearestInteract();
  if (!it) { log('Подойдите ближе к машине или двери'); return; }
  it[2]();
}
addEventListener('keydown', e => {
  const k = gameKey(e); if (e.target.tagName === 'INPUT') { if (k === 'enter') $('go') && $('go').click(); return; }
  if(INT?.tour&&['escape','e','t','tab','p','r','f',' ','g'].includes(k)){
    e.preventDefault();if(!e.repeat&&(k==='escape'||k==='t'))FlatTours.leave();return;
  }
  if(k==='t'&&!e.repeat&&!INT){FlatTours.enter();return}
  if (['tab', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (k === 'e') { e.preventDefault(); audioInit(); if (!e.repeat && !keys.e) activateAction(); keys.e = true; return; }
  if (!keys[k]) pressed[k] = true; keys[k] = true; audioInit();
  if (dlgState.on && /^[1-4]$/.test(k)) { const b = $('dopts').querySelectorAll('button')[+k - 1]; if (b) b.click(); }
  if (k === 'escape') { if (phoneOn && !dlgState.on) closePhone(); else if (INT && !dlgState.on && !modal) aptMenu(); else if (PL && !INT && !phoneOn && !dlgState.on && !modal) pauseMenu(); }
  if (k === 'm') { muted = !muted; log(muted ? 'Звук выключен' : 'Звук включён'); }
});
addEventListener('keyup', e => { keys[gameKey(e)] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
addEventListener('resize', resize);
function resize() { DPR = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight; cv.width = W * DPR; cv.height = H * DPR; }
const touch = { x: 0, y: 0, on: false, gas: 0, brk: 0, run: false };
const TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
if (TOUCH) document.body.classList.add('tc');
(function setupTouch() {
  const zone = $('jzone'), joy = $('joy'), knob = joy.firstElementChild, R = 48; let id = null, ox = 0, oy = 0;
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') document.body.classList.add('tc'); }, { capture: true });
  const place = () => { joy.style.left = ox + 'px'; joy.style.top = oy + 'px'; };
  // floating joystick: appears under the thumb anywhere in the lower-left zone and follows it
  zone.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { zone.setPointerCapture(id); } catch (er) { } ox = e.clientX; oy = e.clientY; place(); joy.classList.add('on'); touch.on = true; mv(e); audioInit(); });
  const mv = e => {
    if (e.pointerId !== id) return;
    let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy), lim = R * 1.5;
    if (d > lim) { ox += dx * (1 - lim / d); oy += dy * (1 - lim / d); place(); dx = e.clientX - ox; dy = e.clientY - oy; }
    const dd = Math.min(R, Math.hypot(dx, dy)), a = Math.atan2(dy, dx), k = dd < 6 ? 0 : dd / R;
    touch.x = Math.cos(a) * k; touch.y = Math.sin(a) * k; touch.run = Math.hypot(dx, dy) > R * 1.3;
    knob.style.transform = `translate(${touch.x * 34}px,${touch.y * 34}px)`; joy.classList.toggle('run', touch.run && !PL?.car && !INT);
  };
  zone.addEventListener('pointermove', mv);
  const up = e => { if (e.pointerId !== id) return; id = null; touch.on = false; touch.x = touch.y = 0; touch.run = false; knob.style.transform = ''; joy.style.left = joy.style.top = ''; joy.classList.remove('on', 'run'); };
  zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
  const hold = (el, k, flag) => {
    const dn = e => { e.preventDefault(); e.stopPropagation(); el.classList.add('dn'); if (k) { keys[k] = true; pressed[k] = true; } if (flag) touch[flag] = 1; audioInit(); try { el.setPointerCapture(e.pointerId); } catch (er) { } if (k || flag) haptic(flag ? 'medium' : 'light'); };
    const upf = () => { el.classList.remove('dn'); if (k) keys[k] = false; if (flag) touch[flag] = 0; };
    el.addEventListener('pointerdown', dn); el.addEventListener('pointerup', upf); el.addEventListener('pointercancel', upf); el.addEventListener('lostpointercapture', upf);
  };
  hold($('tF'), 'f'); hold($('tUp'), 'w'); hold($('tDn'), 's'); hold($('tHb'), ' '); hold($('tGas'), null, 'gas'); hold($('tBrk'), null, 'brk');
  const tap = (el, f) => el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audioInit(); f(); });
  tap($('tE'), () => { haptic('light'); activateAction(); });
  tap($('tP'), () => phoneOn ? closePhone() : openPhone());
  tap($('tM'), () => pauseMenu());
  tap($('tCab'), () => { if (window.FP && PL && PL.car && PL.car.mine) FP.cabin = !FP.cabin; });
  $('mission').addEventListener('click', () => { if (PL && !INT && !modal && !phoneOn && !dlgState.on) { routeToTask(); beep(700, .05, 'sine', .04); } });
  // iPhone Safari ignores user-scalable=no: block pinch-zoom, double-tap zoom and rubber-band scrolling of the page itself
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
  const scrollable = el => el && el.closest && el.closest('.pbody,.dt,.dop,.box,#ovbox');
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 || !scrollable(e.target)) e.preventDefault(); }, { passive: false });
  let lastEnd = 0; document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastEnd < 320 && !scrollable(e.target) && !e.target.closest('input,#flightClose,#flightLink,#cityLink')) e.preventDefault(); lastEnd = n; }, { passive: false });
  $('imenu').addEventListener('click', e => { e.preventDefault(); aptMenu(); });
  $('icheck').addEventListener('click', e => { if (e.target.closest('button')) { e.preventDefault(); leaveInterior(); } });
  const de = document.documentElement, canFS = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  let autoFS = false;
  addEventListener('pointerup', e => { if (autoFS || e.pointerType !== 'touch' || !canFS || (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData)) return; autoFS = true; goFull(); }, { capture: true });
})();
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/* ---------- Telegram Mini App: the game opens inside Telegram from a bot, full screen, no browser tabs ---------- */
const TG = window.Telegram && Telegram.WebApp && Telegram.WebApp.initData ? Telegram.WebApp : null;
const APP = !!TG || navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
function haptic(kind) { try { if (TG && TG.HapticFeedback) { if (['success', 'warning', 'error'].includes(kind)) TG.HapticFeedback.notificationOccurred(kind); else TG.HapticFeedback.impactOccurred(kind || 'light'); } else if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(8); } catch (er) { } }
if (TG) {
  document.body.classList.add('tg');
  try {
    TG.ready(); TG.expand();
    if (TG.isVersionAtLeast('6.1')) { TG.setHeaderColor('#021F4A'); TG.setBackgroundColor('#021F4A'); }
    if (TG.isVersionAtLeast('6.2')) TG.enableClosingConfirmation(); // a stray swipe does not close the game
    if (TG.isVersionAtLeast('7.7')) TG.disableVerticalSwipes();
    if (TG.isVersionAtLeast('8.0')) { TG.requestFullscreen(); if (innerWidth > innerHeight) TG.lockOrientation(); }
  } catch (er) { }
  // keep HUD clear of the notch and of Telegram's own close / menu buttons in full screen
  const tgInsets = () => {
    const sa = TG.safeAreaInset || {}, ca = TG.contentSafeAreaInset || {}, b = document.body.style;
    b.setProperty('--T', `max(10px, env(safe-area-inset-top), ${(sa.top || 0) + (ca.top || 0) + 4}px)`);
    b.setProperty('--B', `max(10px, env(safe-area-inset-bottom), ${(sa.bottom || 0) + (ca.bottom || 0)}px)`);
    b.setProperty('--L', `max(14px, env(safe-area-inset-left), ${(sa.left || 0) + (ca.left || 0)}px)`);
    b.setProperty('--R', `max(14px, env(safe-area-inset-right), ${(sa.right || 0) + (ca.right || 0)}px)`);
  };
  tgInsets();
  for (const ev of ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged', 'viewportChanged']) try { TG.onEvent(ev, tgInsets); } catch (er) { }
  try { TG.onEvent('fullscreenChanged', () => { if (TG.isFullscreen && innerWidth > innerHeight) TG.lockOrientation(); }); } catch (er) { }
  addEventListener('orientationchange', () => setTimeout(() => { try { if (TG.isFullscreen && innerWidth > innerHeight) TG.lockOrientation(); } catch (er) { } }, 400));
}
let installEv = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; });
function goFull() {
  if (TG) { try { TG.requestFullscreen(); } catch (er) { } return; }
  const de = document.documentElement, on = document.fullscreenElement || document.webkitFullscreenElement;
  if (on) return;
  try { const r = (de.requestFullscreen || de.webkitRequestFullscreen).call(de, { navigationUI: 'hide' }); if (r && r.then) r.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { })).catch(() => { }); } catch (er) { }
}
const shareIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="#0a84ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
function installHTML() {
  if (APP) return '';
  if (IOS) return `<h2>Play fullscreen</h2><p class="mut">Add the game to your home screen for fullscreen play.</p>
  <div class="inst"><div><i>${shareIcon}</i>1. Tap Share in Safari</div><div><i>＋</i>2. Choose Add to Home Screen → Add</div><div><i><img src="icon-192.png" style="width:44px;border-radius:12px"></i>3. Launch the game from its icon</div></div>`;
  if (installEv) return `<h2>Install app</h2><p class="mut">Play fullscreen without browser tabs.</p><button class="big" id="inst" style="background:#032D6A">Install game</button>`;
  return '';
}
async function pauseMenu() {
  if (modal || dlgState.on || INT) return;
  if (phoneOn) closePhone();
  modal++;
  const canFS = TG ? TG.isVersionAtLeast('8.0') && !TG.isFullscreen : (document.fullscreenEnabled || document.webkitFullscreenEnabled) && !APP;
  overlay(`<h2>Paused</h2><div class="mgrid">
  <button class="mbtn g" data-m="back"><b>▶</b>Resume</button>
  <button class="mbtn" data-m="flight"><b>🌍</b>Flight · Tbilisi map</button><button class="mbtn" data-m="satellite"><b>🛰</b>Satellite / street map</button><button class="mbtn" data-m="route"><b>➜</b>Route to objective</button>
  <button class="mbtn" data-m="view"><b>◎</b>${window.FP && FP.on ? 'Top view' : 'Follow camera (3D)'}</button>
  <button class="mbtn" data-m="gfx"><b>✦</b>Graphics: ${window.FP && FP.q && !FP.q.hi ? 'Low · switch to high' : 'High · switch to low'}</button>
  <button class="mbtn" data-m="mute"><b>${muted ? '🔇' : '🔊'}</b>${muted ? 'Unmute' : 'Mute'}</button>
  ${canFS ? '<button class="mbtn" data-m="fs"><b>⛶</b>Fullscreen</button>' : ''}
  ${!APP && (IOS || installEv) ? '<button class="mbtn" data-m="inst"><b>📲</b>Install app</button>' : ''}
  <button class="mbtn" data-m="help"><b>❔</b>Controls</button>
  ${!S.demo && !S.party && !Vake.preview ? '<button class="mbtn" data-m="save"><b>💾</b>Save game</button>' : '<button class="mbtn" data-m="restart"><b>↺</b>Missions</button>'}</div>`);
  const m = await new Promise(res => $('ovbox').querySelectorAll('.mbtn').forEach(b => b.onclick = () => res(b.dataset.m)));
  closeOverlay(); modal--;
  if(m==='flight')openFlightMap();
  else if(m==='satellite')FlightWorld.toggle();
  else if (m === 'route') routeToTask();
  else if (m === 'view') window.FP && FP.toggle && FP.toggle();
  else if (m === 'gfx') { if (window.FP && FP.setGfx) { FP.setGfx(!FP.q.hi); toast('Graphics', FP.q.hi ? 'высокая' : 'экономная'); } }
  else if (m === 'mute') { muted = !muted; toast(muted ? 'Звук выключен' : 'Звук включён'); }
  else if (m === 'fs') goFull();
  else if (m === 'inst') { if (installEv) { installEv.prompt(); installEv = null; } else { modal++; overlay(installHTML() + '<button class="big" id="ok">Понятно</button>'); $('ok').onclick = () => { closeOverlay(); modal--; }; } }
  else if (m === 'help') { modal++; overlay(`<h2>Controls</h2>${ctrlHelp()}<button class="big" id="ok">Понятно</button>`); $('ok').onclick = () => { closeOverlay(); modal--; }; }
  else if (m === 'save') { saveGame(); }
  else if (m === 'restart') location.href='./';
}
if (IOS && !APP) $('rot').firstElementChild.insertAdjacentHTML('beforeend', `<p style="font:600 14px/1.5 Montserrat;opacity:.9;max-width:320px;margin:18px auto 0">Лучше как приложение, без вкладок Safari:<br>«Поделиться» ${shareIcon.replace('stroke="#0a84ff"', 'stroke="#fff" style="width:18px;height:18px;vertical-align:-3px"')} → «На экран Домой» → запуск с иконки</p>`);
function touchMode() {
  document.body.classList.toggle('inparty', !!(typeof PARTY_ROOM !== 'undefined' && PARTY_ROOM));
  document.body.classList.toggle('inapt', !!INT); document.body.classList.toggle('rec', !!(INT && INT.rec)); if (INT && INT.rec) { const t = INT.rec.time | 0; $('irec').lastElementChild.textContent = (t / 60 | 0) + ':' + String(t % 60).padStart(2, '0'); }
  if (!document.body.classList.contains('tc')) return;
  const md = modal || phoneOn || dlgState.on ? 'busy' : INT ? 'm-int' : PL && PL.car ? 'm-car' : 'm-walk';
  if (touchMode.md === md) return; touchMode.md = md;
  document.body.classList.remove('busy', 'm-int', 'm-car', 'm-walk'); document.body.classList.add(md);
  if (md === 'busy') { touch.gas = touch.brk = 0; touch.x = touch.y = 0; for (const k of ['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'e', 'f']) keys[k] = false; document.querySelectorAll('.tb.dn').forEach(b => b.classList.remove('dn')); }
}
function ctrlHelp() {
  const rows=document.body.classList.contains('tc')?
   [['Left thumb','Walk or steer. Push to the edge to run.'],['Right thumb','Drag to look around. Pinch to zoom.'],['Red button','Enter, exit or talk.'],['Photo','Capture the exterior.'],['Car','Gas, brake, hold to reverse, park.'],['Task','Tap for directions.'],['CRM','Calls and listings.'],['Apartment','Use the arrows to move and the shutter to shoot. Open Menu for video, owner or exit.']]:
   [['WASD','Walk or drive'],['Shift','Run'],['E','Enter, exit or interact'],['Space','Handbrake or photo'],['Tab','CRM and calls'],['G','Directions'],['Drag','Look around'],['Pinch','Zoom'],['V','Camera view'],['H / M','Horn / mute'],['1–3','Choose reply'],['Esc','Close or open apartment menu']];
  return '<div class="keys">'+rows.map(([k,t])=>'<div><kbd>'+k+'</kbd>'+t+'</div>').join('')+'</div>';
}

/* ---------- HUD helpers ---------- */
function toast(t, sub, ms = 2600) { const el = $('toast'); el.innerHTML = esc(t) + (sub ? `<small>${esc(sub)}</small>` : ''); el.style.opacity = 1; toastT = ms; }
function log(t) { const el = document.createElement('div'); el.textContent = t; $('log').appendChild(el); setTimeout(() => el.style.opacity = 0, 6000); setTimeout(() => el.remove(), 7200); while ($('log').children.length > 6) $('log').firstChild.remove(); }
function overlay(html) { $('ovbox').innerHTML = html; $('ov').classList.add('on'); }
function closeOverlay() { $('ov').classList.remove('on'); }
function agentShare(excl) {
  if(S.campaign&&DAVID_TRAINING){const sp=campaignSplit();return [sp.agent/100,`обучение Давида ${S.campaign.number}/10: ${sp.agent}/${sp.mentor}/${sp.platform}`];}
  const n = S.deals + 1;
  if (n <= 5) return [0.25, `сделка №${n}, правило 5+5: 25%`];
  if (n <= 10) return [0.5, `сделка №${n}, правило 5+5: 50%`];
  if (excl && S.excl >= 100) return [0.9, 'уровень 90 (100+ эксклюзивов)'];
  if (excl && S.excl >= 10) return [0.7, 'уровень 70 (10+ эксклюзивов)'];
  return [0.5, 'базовый уровень 50%'];
}
function levelName() { const n = S.deals; if (n < 5) return 'Rookie · 25%'; if (n < 10) return 'Agent 5+5 · 50%'; if (S.excl >= 100) return 'Agent 90'; if (S.excl >= 10) return 'Agent 70'; return 'Agent 50'; }
function updHUD() {
  $('money').textContent = money(S.money);
  $('clock').textContent = `Day ${S.day} · ${fmtT(S.t)}`;
  $('lvl').textContent = `${levelName()} · deals ${S.deals} · exclusive ${S.excl}`;

  $('en').firstElementChild.style.width = S.energy + '%'; $('en').firstElementChild.style.background = S.energy < 20 ? '#E3172D' : '#7CF29A';
  $('rep').firstElementChild.style.width = S.rep + '%'; $('tP').classList.toggle('ring', !!S.ring);
  const mt = missionText(); $('mtext').textContent = document.body.classList.contains('tc') ? mt.replace(/\(Tab\)/g, '(кнопка ☎ CRM)').replace(/\(G\)/g, '(тап по задаче)').replace(/\(E\)/g, '(красная кнопка)').replace(/ \(Пробел\)/g, '') : mt;
}
function routeToTask() {
  if(Lisi.catalogue){$('lisiFlat').click();return;}
  if(Vake.preview||S.target?.vake){Vake.show();return;}
  if(Lisi.active&&West.key&&West.key!=='111'){
    if(Lisi.auto)Lisi.stop();
    const l=West.flat;S.target={x:l.x,y:l.y,label:l.addr};routeFor='';routeT=0;return;
  }
  if(Lisi.active){Lisi.navigate();return;}
  if(S.campaign&&S.campaign.phase==='brief'){campaignRouteMentor();return;}
  if (S.party && S.party.phase === 'drive') { corpRoute(); return; }
  const p = PL.car || PL; const pick = S.leads.filter(l => l.st === 'agreed' || l.st === 'showing').sort((a, b) => (a.st === 'agreed' ? a.appt : a.show) - (b.st === 'agreed' ? b.appt : b.show))[0];
  if (pick) { const L = LB(pick.id); S.target = { x: L.ex, y: L.ey, label: L.street, id: pick.id }; toast('Маршрут', (pick.st === 'agreed' ? 'Съёмка · ' : 'Показ · ') + L.street); }
  else { const c = PLACES.chiti; S.target = { x: c.ex, y: c.ey, label: 'Chiti Café' }; toast('Маршрут', 'Chiti Café — обзванивать собственников'); }
  routeFor = '';
}
function missionText() {
  if(S.target?.tour){
    const p=PL.car||PL,d=hyp(p.x-S.target.x,p.y-S.target.y);
    return '3D · '+S.target.label+' · '+(d>(PL.car?20:12)?Math.round(d)+' m away':PL.car&&Math.abs(p.v)>.65?'Stop to enter':'Enter 3D');
  }
  if(Vake.preview||S.target?.vake){
    if(S.target){const d=hyp(PL.x-S.target.x,PL.y-S.target.y);return S.target.label+' · '+(d<10?'Arrived · Nearby':Math.round(d)+' m away')}
    return Vake.name()+' · Tap Nearby to choose a destination';
  }
  if(Lisi.catalogue&&!S.target?.liveId)return 'Откройте объекты CRM и выберите адрес';
  if(Lisi.active&&S.target?.liveId){
    const d=hyp(PL.x-S.target.x,PL.y-S.target.y);
    return (d<40?'Вы рядом · ':Math.round(d)+' m away · ')+S.target.label;
  }
  if(Lisi.active&&S.target&&S.target.label==='Lisi · Пермцерта 111/1'){const d=hyp(PL.x-S.target.x,PL.y-S.target.y);return d<45?'Lisi · вы у дома 111/1 · откройте квартиру':'До Пермцерта 111/1 · '+Math.round(d)+' m away';}
  if(Lisi.active&&West.key)return West.task();
  if(Lisi.active)return Lisi.auto?'Пермцерта 111/1 · дом слева · автопроезд':'Lisi · Пермцерта 111/1 · управление вручную';
  const L = S.leads;
  const live = L.find(l => l.st === 'showing') || L.find(l => l.st === 'agreed') || L.find(l => l.st === 'shot') || L.find(l => l.st === 'registered') || L.find(l => l.st === 'published' && l.client) || L.find(l => l.st === 'new');
  if (INT) return `Съёмка: ${INT.shots.length} фото. Нужны все комнаты, экстерьер и минимум 9 кадров. Выход — у входной двери (E).`;
  if (S.ring) return 'Входящий звонок — откройте телефон (Tab).';
  if (S.party) return S.party.phase === 'drive' ? `15 декабря · доехать в Joys к 18:00. Сейчас ${fmtT(S.t)} · тап по задаче — маршрут.` : 'Корпоратив · Joys · встреча команды и бильярд';
  if (S.campaign&&!S.party) return campaignText();
  if (S.demo) return demoMission();
  if (!live) return 'Ждём новых собственников. Загляните в CRM или выпейте кофе в Chiti.';
  const l = LB(live.id);
  switch (live.st) {
    case 'new': return `Позвоните собственнику: ${l.dist}, ${l.street} — CRM в телефоне (Tab).`;
    case 'agreed': return live.hot ? `Срочно! Конкурент едет на ${l.street}. Будьте там до ${fmtT(live.deadline % 1440)}.` : `${live.fixed ? '' : 'Зафиксируйте объект в CRM. '}Съёмка: ${l.street}, ${fmtT(live.appt % 1440)}. Снимите экстерьер (Пробел) и войдите (E).`;
    case 'shot': return 'Заполните Owner Information в CRM.';
    case 'registered': return 'Опубликуйте объект в канал — CRM → «Опубликовать».';
    case 'published': return live.client ? `Клиент ${live.client.name} ждёт звонка.` : 'Объявление в канале. Ждём клиентов.';
    case 'showing': return `Показ: ${l.street}, ${fmtT(live.show % 1440)}. Клиент ${live.client.name} и собственник будут у подъезда.`;
  }
  return '';
}
function hint(html) {
  const el = $('hint'); if (html) { el.innerHTML = html; el.style.display = 'block'; } else el.style.display = 'none';
  const b = $('tE'); if (!b) return; let t = '';
  if (html) for (const k of el.querySelectorAll('kbd')) if (k.textContent === 'E' && k.nextSibling) { t = k.nextSibling.textContent.split(' · ')[0].trim(); break; }
  if (t !== b.dataset.t) { b.dataset.t = t; b.textContent = t; } b.classList.toggle('show', !!t);
}

/* ---------- dialogue ---------- */
const dlgState = { on: false };
function dlgOpen(name, sub, col, initials, trust) {
  dlgState.on = true; modal++; $('dlg').classList.add('on'); $('dname').textContent = name; $('dsub').textContent = sub || '';
  $('dav').textContent = initials; $('dav').style.background = col; $('dtext').innerHTML = ''; $('dopts').innerHTML = ''; dlgTrust(trust);
}
function dlgTrust(t) { const el = $('dtrust'); if (t == null) { el.parentElement.style.display = 'none'; return; } el.parentElement.style.display = 'block'; el.style.width = clamp(t, 0, 100) + '%'; el.style.background = t < 30 ? '#E3172D' : t < 60 ? '#d8a21c' : '#2e9e5b'; }
function say(who, text, cls) { const d = document.createElement('p'); d.className = cls || ''; if (who) { const b = document.createElement('b'); b.textContent = who + ': '; d.appendChild(b); } d.appendChild(document.createTextNode(text)); $('dtext').appendChild(d); $('dtext').scrollTop = 1e6; }
function sys(text) { say('', text, 'sys'); }
function choose(opts) {
  return new Promise(res => {
    const box = $('dopts'); box.innerHTML = '';
    opts.forEach((o, i) => { const b = document.createElement('button');if(o.g!==undefined)b.dataset.correct=String(o.g); b.innerHTML = `<kbd>${i + 1}</kbd>`; if (o.img) { const im = document.createElement('img'); im.src = o.img; im.style.cssText = 'width:72px;height:48px;object-fit:cover;border-radius:3px;vertical-align:middle;margin-right:8px'; b.appendChild(im); } b.appendChild(document.createTextNode(o.t)); b.onclick = () => { box.innerHTML = ''; beep(660, .05, 'sine', .05); if (S.demo && o.g === 0) S.demo.err.push(o.why || `Неудачный ответ: «${o.t}»`); res(o); }; box.appendChild(b); });
    box.scrollTop = 0; requestAnimationFrame(() => { $('dtext').scrollTop = 1e6; });
    setTimeout(() => { $('dtext').scrollTop = 1e6; if (document.body.classList.contains('tc')) return; const f = box.querySelector('button'); f && f.focus({ preventScroll: true }); }, 30);
  });
}
function dlgClose() { $('dlg').classList.remove('on'); dlgState.on = false; modal--; }
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- owner call (стандарты 2.2: типы собственников, вопросы, комиссии) ---------- */
async function callOwner(lead) {
  if(S.campaign&&lead.id===S.campaign.leadId)return campaignCall(lead);
  const L = LB(lead.id), o = lead.owner, T = TYPES[o.type];
  if (S.t < 9 * 60 || S.t > 22 * 60) { log('Собственникам звоним с 09:00 до 22:00 — уважайте их время'); return; }
  if (lead.callAgain > now()) { log(`${o.name} просил(а) перезвонить после ${fmtT(lead.callAgain % 1440)}`); return; }
  closePhone();
  if (PL.car && Math.abs(PL.car.v) > 2) phoneWhileDriving();
  S.stats.calls++; S.dayStats.calls++;
  const inCafe = hyp(PL.x - PLACES.chiti.ex, PL.y - PLACES.chiti.ey) < 12 && !PL.car;
  let trust = T.t0 + (S.rep - 50) / 4 + (inCafe ? 10 : 0) + (S.energy < 20 ? -10 : 0);
  dlgOpen(o.name, `Собственник · ${L.dist}, ${L.street} · источник: ${lead.src}`, '#4A5A75', o.name[0], trust);
  if (inCafe) sys('Вы звоните из Chiti — спокойная обстановка, +10 к доверию.');
  const ppm = PPM[L.dist] || 10, fair = L.price, high = Math.round(fair * (o.type === 'old' ? 1.9 : 1.25) / 10) * 10;
  const st = L.streetEn ? L.street : 'вашей улице';
  const greet = { pro: `Слушаю. Вы по квартире на ${st}? Говорите по делу.`, novice: `Алло… Да, это моё объявление. Я первый раз сдаю, если честно.`, old: `Да, квартира сдаётся. Цена ${money(high)}, торга нет.`, rude: `Да! Кто это? Если опять агент — у меня минута.`, unsure: `Алло… да… а вы кто? Я ещё не решил(а) до конца…` }[o.type];
  await wait(350); say(o.name, greet);
  const fb = (good, line) => { trust += good ? 15 : -22; dlgTrust(trust); if (line) say(o.name, line); };
  // 1. greeting
  let c = await choose(shuffle([
    { t: `Здравствуйте! Меня зовут ${S.name}, я агент Homes in Georgia. Звоню по вашей квартире в ${L.dist}. Удобно говорить пару минут?`, g: 1 },
    { t: 'Квартира ещё актуальна? Сколько последняя цена?', g: 0, r: 'Вы даже не представились.' },
    { t: 'Здравствуйте, я ищу квартиру для себя…', g: 0, r: 'А потом окажется, что вы агент? Знаю я такое.', note: 'Стандарт: работайте честно — сразу представляйтесь агентом компании.' }
  ]));
  say(S.name, c.t, 'me'); fb(c.g, c.g ? (o.type === 'rude' ? 'Ну, говорите.' : 'Да, удобно.') : c.r); if (c.note) sys(c.note);
  if (trust < 15) return hangUp(lead);
  // 2. type strategy
  const lo = Math.round(fair * .88 / 10) * 10, hi = Math.round(fair * 1.12 / 10) * 10;
  const S2 = {
    pro: [`Я этот рынок знаю. Ставлю ${money(high)}. Какие у вас аргументы?`,
      { t: `За последний месяц в ${L.dist} средняя цена около $${ppm.toFixed(1)} за м². Для ваших ${L.area} м² это ${money(fair)} — сдадим за неделю. Готовы ждать месяц — можно чуть выше.`, g: 1, r: 'Вот это разговор. Цифры убедительные.' },
      { t: 'Не волнуйтесь, я помогу вам разобраться во всём с нуля.', g: 0, r: 'Я не новичок, не надо меня учить.' },
      { t: 'Ваша цена нереальная, так никто не снимет.', g: 0, r: 'Спорить со мной будете?' }],
    novice: [`Я не знаю, сколько просить… и как вообще это всё делается?`,
      { t: `Я помогу разобраться. Начнём с оценки: в ${L.dist} похожие квартиры сдаются за ${money(lo)}–${money(hi)}. Ваша как раз в этом диапазоне — предлагаю ${money(fair)}.`, g: 1, r: 'Спасибо, так понятнее.' },
      { t: `Средняя $${ppm.toFixed(1)}/м², решайте быстро, у меня ещё десять звонков.`, g: 0, r: 'Ой… давайте я подумаю.' },
      { t: 'Давайте поставим подороже, а там посмотрим.', g: 0, r: 'А если никто не позвонит?', price: high }],
    old: [`В 2022 такие квартиры уходили за ${money(high)}. Хочу столько же.`,
      { t: `Вы ориентировались на текущий рынок или на прошлые годы? После 2022 цены стабилизировались: в ${L.dist} сейчас около $${ppm.toFixed(1)}/м². Начнём с ${money(fair)}, а если не будет откликов — скорректируем.`, g: 1, r: 'Хм… Ну давайте попробуем.' },
      { t: 'Вы что, с луны свалились? Так уже никто не платит.', g: 0, r: 'Сами вы с луны!' },
      { t: `Хорошо, ставим ${money(high)}.`, g: 0, r: 'Вот и отлично.', price: high, note: 'Цена выше рынка — клиенты будут проходить мимо. Стандарт: показывать аналоги и предлагать тест цены.' }],
    rude: [`Все агенты — жулики. Что вам надо?`,
      { t: 'Я здесь, чтобы помочь вам сдать на лучших условиях. Позвольте уточнить пару деталей — так мы быстрее решим ваш вопрос.', g: 1, r: 'Ладно. Спрашивайте.' },
      { t: 'Не грубите, пожалуйста, я так разговаривать не буду.', g: 0, r: 'Ну и не разговаривайте.' },
      { t: 'Извините! Сделаем всё, как скажете, и без комиссии.', g: 0, r: 'Без комиссии? Значит, обманете где-то ещё.', note: 'Не входить в конфликт и не прогибаться: спокойствие и границы.' }],
    unsure: [`Я не знаю… сын говорит одно, соседка другое. Может, подождать?`,
      { t: `Это нормальная ситуация, мы всё проанализируем вместе. Для вашей квартиры рекомендую ${money(fair)} — так сдадим быстрее и без лишних рисков.`, g: 1, r: 'Когда вы так говорите, мне спокойнее.' },
      { t: 'Решайте сами, это ваша квартира.', g: 0, r: 'Вот и я не знаю…' },
      { t: 'Соглашайтесь срочно, завтра будет поздно!', g: 0, r: 'Не давите на меня.' }]
  }[o.type];
  await wait(300); say(o.name, S2[0]);
  c = await choose(shuffle(S2.slice(1)));
  say(S.name, c.t, 'me'); fb(c.g, c.r); if (c.note) sys(c.note);
  lead.price = c.price || fair; lead.typeKnown = true;
  if (c.g) sys(`Тип собственника: ${T.n}. Подход совпал.`); else sys(`Тип собственника: ${T.n}. Стандарт «Типы собственников» советует другой подход.`);
  if (trust < 15) return hangUp(lead);
  // 3. questions (памятка 2.2.10)
  const goodQ = shuffle([['Кто принимает решение о сдаче?', o.fem ? 'Я сама, квартира на мне.' : 'Я сам, квартира на мне.'], ['На какой срок планируете сдавать?', `Минимум ${(L.months && L.months.length) ? Math.min(...L.months) : 12} месяцев.`], ['Какая минимальная цена, на которую вы готовы согласиться?', `Ну… ${money(Math.round(lead.price * .94 / 10) * 10)}, не меньше.`], ['Какова стоимость коммунальных услуг?', `Зимой около ${money(40 + Math.round(L.area * .6))}, летом меньше.`], ['Есть ли обременение на квартире?', 'Нет, всё чисто.'], ['Можно ли с животными?', L.pets === 'yes' ? 'Можно.' : L.pets === 'no' ? 'Нет, без животных.' : 'По договорённости, с депозитом.'], ['Как срочно нужно сдать?', 'Хотелось бы в этом месяце.']]);
  const badQ = shuffle([['Сколько вы зарабатываете в месяц?', 'А вам какое дело?'], ['Можно оформить без договора, чтобы без налогов?', 'Я в такие схемы не играю.'], ['Дадите мне лично что-нибудь сверху?', 'Это как понимать?'], ['А соседи у вас нормальные или алкаши?', 'Что за вопросы…']]);
  lead.facts = [];
  for (let k = 0; k < 2; k++) {
    await wait(200); sys(k ? 'Ещё вопрос по памятке.' : 'Задайте ключевые вопросы собственнику.');
    const g = goodQ[k], b1 = badQ[k * 2], b2 = badQ[k * 2 + 1];
    c = await choose(shuffle([{ t: g[0], g: 1, r: g[1] }, { t: b1[0], g: 0, r: b1[1] }, { t: b2[0], g: 0, r: b2[1] }]));
    say(S.name, c.t, 'me'); fb(c.g, c.r); if (c.g) lead.facts.push(c.t + ' — ' + c.r);
    if (trust < 15) return hangUp(lead);
  }
  if (L.svc === 'sale') {
    say(o.name, `В объявлении ${L.area} м². Документы, думаю, в порядке.`);
    c = await choose(shuffle([{ t: 'Сначала проверю выписку из публичного реестра: площадь, собственника, обременения и полномочия.', g: 1, r: 'Да, проверьте, пожалуйста.' }, { t: 'Площадь возьмём из объявления, так быстрее.', g: 0, r: 'Хорошо.', reg: 1 }, { t: 'Скажем банку, что площадь больше — так дадут ипотеку.', g: 0, r: 'Я в этом не участвую!' }]));
    say(S.name, c.t, 'me'); fb(c.g, c.r); lead.regOK = !c.reg; if (c.reg) sys('Стандарт продаж: проверять реестр до продвижения. Случай в Мухиани: в рекламе ~90 м², в реестре ~43 м².');
    if (trust < 15) return hangUp(lead);
  }
  // 4. условия
  const sale = L.svc === 'sale';
  await wait(200); say(o.name, 'Какие у вас условия? Сколько комиссия?');
  c = await choose(shuffle([
    { t: sale ? 'Комиссия при продаже — 3% по факту сделки, если не договоримся иначе. Предлагаю эксклюзив: проверим документы, снимем room tour, уберём дубли.' : 'Комиссия — 50% одного месяца, платит собственник после сделки. Клиенты из нашего канала платят 0%. Предлагаю эксклюзив: фото, видео и снятие дублей на SS.ge.', g: 1 },
    { t: sale ? 'Комиссия 10%, предоплата сегодня.' : 'Комиссия — 100% месяца, и предоплату нужно сегодня.', g: 0, r: 'Предоплату? Нет уж.' },
    { t: 'С вас ничего, всё заплатит клиент.', g: 0, r: 'Хм, странная схема.', note: sale ? '' : 'Стандарт: в долгосрочной аренде комиссию платит собственник — 50% одного месяца.' }
  ]));
  say(S.name, c.t, 'me'); fb(c.g, c.r || (trust >= 70 ? 'Понятно. Эксклюзив — можно, если сделаете нормальные фото.' : 'Понятно. Эксклюзив пока не готов(а), а работать давайте.')); if (c.note) sys(c.note);
  if (trust < 15) return hangUp(lead);
  lead.excl = c.g && trust >= 70; lead.trust = trust;
  // 5. время съёмки
  if (lead.hot) {
    lead.deadline = now() + 35; lead.appt = now();
    say(o.name, 'Мне уже звонил агент из другого агентства, он едет. Кто первый приедет и снимет — с тем и работаю.');
    sys(`Горячий лид с SS.ge. Будьте у подъезда до ${fmtT(lead.deadline % 1440)}.`);
    await choose([{ t: 'Выезжаю прямо сейчас!' }]);
    spawnRival(lead);
  } else {
    const ap = Math.ceil((now() + 50 + Math.random() * 50) / 10) * 10;
    say(o.name, `Приезжайте снимать в ${fmtT(ap % 1440)}. Встречу вас у подъезда.`);
    await choose([{ t: `Записал(а): ${fmtT(ap % 1440)}, ${L.street}. До встречи!` }]);
    lead.appt = ap;
  }
  lead.st = 'agreed'; S.target = { x: L.ex, y: L.ey, label: L.street, id: lead.id };
  if (lead.excl) sys('Собственник согласен на эксклюзив. Попросите отправить подтверждение по шаблону при встрече.');
  sys('Стандарт 2.1.8: зафиксируйте объект в CRM ДО съёмки («Make a Photo from Platform»). Незафиксированный собственник — не ваш.');
  c = await choose([{ t: 'Зафиксировать объект в CRM сейчас', g: 1 }, { t: 'Позже' }]);
  if (c.g) { lead.fixed = true; lead.fixedAt = now(); log('Объект зафиксирован в CRM за вами на 90 дней'); }
  dlgClose(); S.t += 4; beep(880, .08, 'sine', .06);
}
function hangUp(lead) {
  say(lead.owner.name, 'Всё, мне некогда. До свидания.'); sys('Собственник положил трубку. Можно перезвонить завтра — ошибка это сигнал для обучения, не наказание.');
  lead.callAgain = (S.day) * 1440 + 10 * 60; lead.fails++; S.rep = clamp(S.rep - 1, 0, 100);
  return choose([{ t: 'Понятно' }]).then(() => { dlgClose(); S.t += 3; });
}
function phoneWhileDriving() {
  if (!S.tips.drivecall) { S.tips.drivecall = 1; log('Совет: звонить лучше из кафе, а не за рулём'); }
}

/* ---------- hot lead rival ---------- */
function spawnRival(lead) {
  const L = LB(lead.id);
  const a = Math.random() * TAU, sx = L.ex + Math.cos(a) * 900, sy = L.ey + Math.sin(a) * 900;
  const s = nearestNode(sx, sy, true), t = nearestNode(L.ex, L.ey, true);
  const path = astar(s, t, true); if (!path) return;
  const pts = []; for (let i = path.length - 2; i >= 0; i -= 2) pts.push([path[i], path[i + 1]]);
  let len = 0; for (let i = 1; i < pts.length; i++) len += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const c = mkCar(pts[0][0], pts[0][1], 0, 'rival', '#8d1c22'); c.keep = true; c.rival = { pts, i: 1, lead: lead.id, sp: len / ((lead.deadline - now()) * 2) };
  ent.cars.push(c); rival = c;
}
function updRival(dt) {
  if (!rival) return; const R = rival.rival; const lead = S.leads.find(l => l.id === R.lead);
  if (!lead || lead.st !== 'agreed') { ent.cars = ent.cars.filter(c => c !== rival); rival = null; return; }
  const p = R.pts[R.i]; if (!p) { // arrived
    lead.st = 'lost'; lead.lostWhy = 'Конкурент приехал первым'; toast('Конкурент успел раньше', 'Горячие лиды решает Coming soonсть'); S.rep = clamp(S.rep - 2, 0, 100);
    ent.cars = ent.cars.filter(c => c !== rival); rival = null; S.target = null; return;
  }
  const dx = p[0] - rival.x, dy = p[1] - rival.y, d = hyp(dx, dy); const v = R.sp;
  rival.a = Math.atan2(dy, dx); rival.v = v; rival.vx = dx / (d || 1) * v; rival.vy = dy / (d || 1) * v;
  if (d < v * dt + .5) { rival.x = p[0]; rival.y = p[1]; R.i++; } else { rival.x += rival.vx * dt; rival.y += rival.vy * dt; }
}

/* ---------- appointments & world NPCs ---------- */
const npcs = [];
function ensureNPC(key, x, y, look, name) {
  let n = npcs.find(q => q.key === key); if (n) return n;
  n = mkPed(x, y); n.key = key; n.npc = true; n.keep = true; n.name = name; Object.assign(n, look || {}); npcs.push(n); return n;
}
function updAppointments() {
  const T = now();
  if (S.party) { corpTick(); return; }
  if (S.demo) demoTick(T);
  const need = new Set();
  for (const lead of S.leads) {
    const L = LB(lead.id);
    if (lead.st === 'agreed') {
      if (lead.hot && T > lead.deadline + 30) { lead.st = 'lost'; lead.lostWhy = 'Не приехали вовремя'; log(`${lead.owner.name}: «Я договорился(ась) с другим агентом»`); continue; }
      if (!lead.hot && !S.demo && T > lead.appt + 90 && !INT) { lead.st = 'new'; lead.callAgain = T + 60; lead.trust -= 20; S.rep = clamp(S.rep - 3, 0, 100); log(`${lead.owner.name} не дождался(ась) вас. Перезвоните и извинитесь.`); continue; }
      if (T >= lead.appt - 60) need.add('o' + lead.id);
    }
    if (lead.st === 'showing') {
      if (T > lead.show + 80 && !S.demo) { lead.st = 'published'; lead.client = null; lead.clientT = T + 60; S.rep = clamp(S.rep - 4, 0, 100); log('Вы пропустили показ. Клиент ушёл, собственник недоволен.'); continue; }
      if (T >= lead.show - 30) { need.add('o' + lead.id); need.add('c' + lead.id); }
    }
    if (lead.st === 'published' && !lead.client && lead.clientT && T >= lead.clientT && !S.ring) {
      lead.client = mkClient(lead); S.ring = { lead: lead.id, t: 0 }; toast('Входящий звонок', `Клиент по объекту в ${L.dist}`); log(`Звонит ${lead.client.name} ${lead.client.from}`);
    }
  }
  for (const id of need) {
    const lead = S.leads.find(l => 'o' + l.id === id || 'c' + l.id === id), L = LB(lead.id);
    if (id[0] === 'o') ensureNPC(id, L.ex + 1.2, L.ey + .4, { shirt: '#7a5c3e', hair: '#555', accent: null, female:lead.owner.fem }, lead.owner.name);
    else ensureNPC(id, L.ex - 1.2, L.ey - .4, { shirt: '#c25a7c', hair: '#2c1b10', female:S.campaign?campaignLesson().clientFemale:false }, lead.client.name);
  }
  for (let i = npcs.length - 1; i >= 0; i--) if (!need.has(npcs[i].key)) npcs.splice(i, 1);
  if (S.t >= 9 * 60 && S.t < 21 * 60 && T >= S.nextLead && S.leads.filter(l => !['won', 'lost'].includes(l.st)).length < 8) {
    S.nextLead = T + 45 + Math.random() * 40;
    const allowSale = S.deals >= 2;
    const pool = LST.filter(l => (l.svc === 'rent' || allowSale) && !S.leads.some(x => x.id === l.id));
    const p = PL.car || PL; pool.sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y));
    const L = pick(pool.slice(0, 25)); const lead = addLead(L, null, Math.random() < .25);
    if (lead) { log(`Новый собственник: ${L.dist}, ${L.street} (${lead.src})${lead.hot ? ' — горячий' : ''}`); beep(1046, .08, 'sine', .05); }
  }
}
function mkClient(lead) {
  const [n, from] = pick(CLIENTS); const L = LB(lead.id);
  const minM = L.months && L.months.length ? Math.min(...L.months) : 12;
  return { name: n, from, people: 1 + Math.floor(Math.random() * 3), months: Math.random() < .3 ? 6 : 12, pets: Math.random() < .3, moveIn: 2 + Math.floor(Math.random() * 10), minM, sale: L.svc === 'sale' };
}

/* ---------- client call ---------- */
async function answerClient() {
  const lead = S.leads.find(l => l.id === S.ring.lead); S.ring = null; closePhone(); if (!lead) return;
  if (PL.car && Math.abs(PL.car.v) > 2) phoneWhileDriving();
  const L = LB(lead.id), C = lead.client; let trust = 55 + (lead.q - 60) / 3;
  dlgOpen(C.name, `Клиент ${C.from} · по объекту ${L.dist}, ${L.street}`, '#c25a7c', C.name[0], trust);
  const fb = (g, line) => { trust += g ? 12 : -20; dlgTrust(trust); if (line) say(C.name, line); };
  await wait(250); say(C.name, C.sale ? `Здравствуйте! Видел(а) квартиру на продажу в ${L.dist} в вашем канале. Хочу посмотреть.` : `Здравствуйте! Увидел(а) квартиру в ${L.dist} у вас в Telegram-канале. Она ещё свободна?`);
  let c = await choose(shuffle([{ t: `Здравствуйте! Да, свободна. Меня зовут ${S.name}, Homes in Georgia. Расскажите о себе, чтобы я подобрал(а) условия.`, g: 1, r: 'Конечно.' }, { t: 'Свободна. Приезжайте, деньги наличными.', g: 0, r: 'Э-э… а договор будет?' }, { t: 'Там уже очередь, решайте быстрее.', g: 0, r: 'Не люблю, когда давят.' }]));
  say(S.name, c.t, 'me'); fb(c.g, c.r);
  const qs = C.sale ? [['Это для жизни или инвестиция?', 'Для жизни, переезжаем семьёй.'], ['Нужна ли ипотека или оплата своими средствами?', 'Часть — ипотекой.'], ['Когда планируете сделку?', 'В течение месяца.']] : [['Сколько человек будет жить?', `${C.people} ${plural(C.people, 'человек', 'человека', 'человек')}.`], ['На какой срок хотите снять?', `На ${C.months} месяцев.`], ['Есть ли животные?', C.pets ? 'Да, кошка. Это проблема?' : 'Нет, животных нет.'], ['Когда планируете заселяться?', `Через ${C.moveIn} ${plural(C.moveIn, 'день', 'дня', 'дней')}.`], ['Когда готовы внести оплату?', 'Сразу при подписании.']];
  const bad = shuffle([['Вы замужем / женаты?', 'Это к делу не относится.'], ['А зарплату можете показать?', 'Странный вопрос для первого звонка.'], ['Вы точно не будете шуметь?', 'Мы нормальные люди…'], ['Откуда у вас деньги?', 'Простите?']]);
  for (let k = 0; k < 2; k++) {
    const g = C.sale ? qs[k] : (k === 0 ? pick(qs.slice(0, 2)) : qs[2]);
    c = await choose(shuffle([{ t: g[0], g: 1, r: g[1] }, { t: bad[k * 2][0], g: 0, r: bad[k * 2][1] }, { t: bad[k * 2 + 1][0], g: 0, r: bad[k * 2 + 1][1] }]));
    say(S.name, c.t, 'me'); fb(c.g, c.r);
  }
  // mismatch handling (Том 22: не обещать за собственника)
  const petIssue = !C.sale && C.pets && L.pets !== 'yes', termIssue = !C.sale && C.months < C.minM;
  if (petIssue || termIssue) {
    say(C.name, petIssue ? 'А с кошкой точно можно?' : `А можно на ${C.months} месяцев? Нам больше не нужно.`);
    c = await choose(shuffle([{ t: 'Уточню у собственника и вернусь с ответом — обещать за него не могу.', g: 1, r: 'Честно. Спасибо.' }, { t: 'Конечно можно, не переживайте!', g: 0, r: 'Отлично!', promise: 1 }, { t: 'Тогда вам не подходит, до свидания.', g: 0, r: 'Ну ладно…', drop: 1 }]));
    say(S.name, c.t, 'me'); fb(c.g, c.r);
    if (c.promise) { lead.promised = true; sys('Стандарт (Том 22): не обещать за собственника. Это всплывёт на показе.'); }
    if (c.drop) { sys('Клиент потерян. Лучше было уточнить у собственника.'); lead.client = null; lead.clientT = now() + 50; await choose([{ t: 'Понятно' }]); dlgClose(); return; }
    if (c.g) { const ok = Math.random() < (petIssue ? .6 : .45); sys(`Вы написали собственнику… ${lead.owner.name}: «${ok ? (petIssue ? 'С кошкой можно, депозит +$100.' : 'Ладно, на ' + C.months + ' месяцев согласен(на).') : 'Нет, мои условия прежние.'}»`); if (!ok) { say(C.name, 'Жаль, тогда не подходит. Если будет что-то похожее — напишите.'); lead.client = null; lead.clientT = now() + 45; await choose([{ t: 'Обязательно напишу' }]); dlgClose(); return; } }
  }
  say(C.name, C.sale ? 'А комиссия для покупателя есть?' : 'Какая комиссия для меня?');
  c = await choose(shuffle(C.sale ? [{ t: 'По объекту нашего канала комиссию платит продавец — мы расскажем все условия до подписания.', g: 1, r: 'Хорошо.' }, { t: '5% от цены, наличными.', g: 0, r: 'Дорого…' }, { t: 'Потом разберёмся.', g: 0, r: 'Не люблю сюрпризы.' }] : [{ t: 'Для клиентов из нашего канала — 0%. Комиссию платит собственник.', g: 1, r: 'Отлично!' }, { t: '50% от месяца.', g: 0, r: 'В канале было написано 0%…' }, { t: '100% месяца, это стандарт.', g: 0, r: 'Тогда нет.' }]));
  say(S.name, c.t, 'me'); fb(c.g, c.r);
  if (trust < 20 && !S.demo) { say(C.name, 'Я, пожалуй, поищу другие варианты.'); lead.client = null; lead.clientT = now() + 50; await choose([{ t: 'Хорошо, удачи' }]); dlgClose(); return; }
  if (S.demo) return demoTime(lead, trust);
  const sh = Math.ceil((now() + 40 + Math.random() * 40) / 10) * 10;
  say(C.name, `Можно посмотреть сегодня в ${fmtT(sh % 1440)}?`);
  await choose([{ t: `Да, ${fmtT(sh % 1440)} у подъезда, ${L.street}. Собственник тоже будет.` }]);
  lead.show = sh; lead.st = 'showing'; lead.ctrust = trust; S.target = { x: L.ex, y: L.ey, label: L.street, id: lead.id };
  dlgClose(); S.t += 4;
}

/* ---------- showing & deal ---------- */
async function doShowing(lead) {
  const L = LB(lead.id), C = lead.client;
  if (now() < lead.show - (S.demo ? 0 : 10)) { log(`Показ в ${fmtT(lead.show % 1440)} — подождите клиента`); return; }
  S.stats.shows++; S.dayStats.shows++;
  dlgOpen(`Показ · ${C.name}`, `${L.dist}, ${L.street} · собственник ${lead.owner.name}`, '#032D6A', 'П', lead.ctrust);
  sys('Вы проходите по квартире: гостиная, кухня, спальни, санузел, балкон.'); await wait(500);
  const issue = pick(L.svc === 'sale' ? [['Площадь точно как в объявлении?', 'reg'], ['Есть ли долги по коммунальным?', 'debt']] : [['Газ и отопление работают нормально?', 'gas'], ['Когда можно заселиться?', 'move'], ['Можно поменять матрас?', 'mat']]);
  say(C.name, issue[0]);
  let c = await choose(shuffle([{ t: 'Давайте уточним у собственника прямо сейчас.', g: 1 }, { t: 'Да, всё идеально, я гарантирую.', g: 0 }, { t: 'Это не ко мне, я только показываю.', g: 0 }]));
  say(S.name, c.t, 'me');
  let p = .32 + lead.q / 100 * .34 + (lead.ctrust || 50) / 100 * .14 + (lead.excl ? .05 : 0) - (lead.price > L.price * 1.15 ? .35 : 0);
  if (c.g) { say(lead.owner.name, issue[1] === 'gas' ? 'Работает, счётчик новый, проверим вместе.' : issue[1] === 'move' ? 'Хоть завтра, ключи готовы.' : issue[1] === 'mat' ? 'Да, поменяю до заселения.' : issue[1] === 'debt' ? 'Долгов нет, справку дам.' : 'Вот выписка из реестра.'); p += .12; }
  else { sys('Ответственность не заканчивается комиссией: нельзя обещать за собственника или поставщика.'); p -= .12; }
  if (lead.promised) { say(lead.owner.name, 'Какая кошка? Я же говорил(а) — без животных.'); sys('Обещание за собственника всплыло. Клиент разочарован.'); p -= .3; S.rep = clamp(S.rep - 3, 0, 100); }
  if (L.svc === 'sale' && !lead.regOK) { say(C.name, 'Банк проверил реестр — там вдвое меньше площади, чем в объявлении. Нет, спасибо.'); p = 0; S.rep = clamp(S.rep - 5, 0, 100); }
  if(S.campaign)await campaignHonesty(lead);
  const ok = S.demo ? true : Math.random() < clamp(p, .05, .95);
  await wait(300);
  if (!ok) {
    say(C.name, pick(lead.price > L.price * 1.15 ? ['Для этого района дорого. Видел(а) похожие дешевле.'] : ['Спасибо, мы ещё подумаем.', 'Хорошая квартира, но нам не совсем подходит.', 'Посмотрим ещё пару вариантов.']));
    sys('Клиент не готов. Видимый спрос ещё не равен сделке — объявление продолжает работать.');
    lead.st = 'published'; lead.client = null; lead.clientT = now() + 45 + Math.random() * 40; lead.promised = false;
    if (lead.price > L.price * 1.15) { lead.price = L.price; sys(`Собственник согласился снизить цену до ${money(L.price)}.`); }
    await choose([{ t: 'Понятно, работаем дальше' }]); dlgClose(); S.t += 20; return;
  }
  say(C.name, L.svc === 'sale' ? 'Мы готовы покупать!' : 'Берём! Когда подписываем?');
  c = await choose(shuffle([{ t: S.demo ? 'Подписываем договор Homes in Georgia здесь, при вас обоих, и фиксируем депозит.' : 'Подписываем договор Homes in Georgia электронно, фиксируем депозит и акт с фото.', g: 1 }, { t: 'Давайте без договора, наличными — так проще.', g: 0 }]));
  say(S.name, c.t, 'me');
  if (!c.g) { sys('Без договора нет защиты ни сторонам, ни вам. Вы всё-таки оформляете договор, но репутация пострадала.'); S.rep = clamp(S.rep - 4, 0, 100); }
  await wait(200); dlgClose(); S.t += 30;
  if (S.demo) return demoSign(lead);
  closeDeal(lead);
}
function closeDeal(lead) {
  if (lead.st === 'won') return;
  const L = LB(lead.id), sale = L.svc === 'sale';
  const comm = sale ? lead.price * .03 : lead.price * (S.demo ? DEMO_DEAL.ownerComm : .5);
  const [sh, why] = agentShare(lead.excl);
  if(S.campaign&&(!S.campaign.confirmedFee||!S.campaign.report)){log('Давид: сначала подтверждение комиссии и отчёт в CRM.');return;}
  const mine = comm * sh;
  S.money += mine; S.deals++; S.dayStats.deals++; S.dayStats.earned += mine; if (lead.excl) S.excl++; S.rep = clamp(S.rep + 6, 0, 100);
  lead.st = 'won'; lead.earned = mine; S.target = null;
  beep(523, .1, 'square', .07); setTimeout(() => beep(659, .1, 'square', .07), 110); setTimeout(() => beep(784, .25, 'square', .07), 220);
  modal++;
  overlay(`<h2>Сделка №${S.deals}</h2><p style="font:900 40px Montserrat;color:#2e9e5b;margin:4px 0" class="num">+${money(mine)}</p>
  <p><b>${esc(L.dist)} · ${esc(beds(L))} · ${L.area} м² · ${sale ? money(lead.price) : money(lead.price) + '/мес'}</b><br><span class="mut">${esc(L.street)} · ${esc(L.id)}</span></p>
  <p>${sale ? `Комиссия продажи 3%: ${money(comm)}` : `Комиссия собственника: 50% одного месяца = ${money(comm)}. Клиент из канала — 0%.`}<br>Ваша доля: ${Math.round(sh * 100)}% (${esc(why)}) = <b>${money(mine)}</b>. ${S.campaign?`Наставнику: ${money(comm*campaignSplit().mentor/100)}. Платформе: ${money(comm*campaignSplit().platform/100)}.`:`Платформе: ${money(comm-mine)}.`}</p>
  ${lead.excl ? '<p>Эксклюзив засчитан в лестницу 50 → 70 → 90.</p>' : '<p class="mut">Без эксклюзива — в лестницу 70/90 сделка не идёт.</p>'}
  <p class="mut">Транзакция проведена — собственник закреплён за вами навсегда.</p>
  <button class="big" id="go">Дальше</button>`);
  $('go').onclick = () => { closeOverlay(); modal--; if (S.demo) demoFinish(); else saveGame(true); };
}

/* ---------- photo shoot: interior ---------- */
/* Real flats rebuilt from their listing photos and walk-through video (one-to-one plans, metres).
   o15181 · 18g Ateni Street, Vake · 80 m², 4/12: open kitchen-living, two bedrooms, bathroom, hall, storeroom, balcony. */
function genAteniReference(lead) {
  const R = (n, k, x, y, w, h, sw) => ({ n, k, x, y, w, h, light: true, sw });
  const rooms = [R('Кухня','kitchen',0,0,4.3,4.28,{x:.3,y:.65}), R('Гостиная','living',0,4.28,4.3,4.47,{x:.2,y:6.6}),
    R('Спальня 1','bed',-3.55,0,3.43,4.16,{x:-.3,y:1.25}), R('Спальня 2','bed',-3.55,4.28,3.43,4.47,{x:-.3,y:7.5}),
    R('Санузел','bath',-1.18,8.87,3,1.7,{x:1.7,y:9.7}), R('Балкон','balcony',-4.55,.1,.88,8.55),R('Прихожая','hall',1.94,8.75,2.36,4.53)];
  const walls = ATENI_BOUNDS.slice(0,24).map(([l,r,b,t]) => r-l < .15 ? [(l+r)/2,b,(l+r)/2,t] : [l,(b+t)/2,r,(b+t)/2]);
  return { lead, custom:'ateni-reference', rooms, walls, furn:[], clutter:[], blocks:ATENI_BOUNDS, W0:8.9, HH:13.4,
    shots:lead.shots.slice(), px:2.82,py:12.35,pa:-Math.PI/2,yaw0:-Math.PI/2,owner:{x:2.65,y:11.2},ex:{x:2.82,y:12.65} };
}
function ateniReferenceAllowed(x,y,r=.16) {
  const inside=(x> -3.48&&x<4.225&&y>.107&&y<8.76)||(x>2.038&&x<4.21&&y>8.68&&y<13.032)||(x>-.997&&x<2.11&&y>8.983&&y<10.458)||(x>-4.55&&x< -3.4&&y>.12&&y<8.65);
  return inside && !INT.blocks.some(([l,h,b,t])=>x>l-r&&x<h+r&&y>b-r&&y<t+r);
}
function aptAteni(lead) {
  if (ATENI_BOUNDS) return genAteniReference(lead);
  const R = (n, k, x, y, w, h, o = {}) => ({ n, k, x, y, w, h, ...o });
  const rooms = [
    R('Кухня-столовая', 'kitchen', 0, 0, 4.4, 3.8, { top: 1, sw: { x: 4.3, y: .25 } }),
    R('Гостиная', 'living', 4.4, 0, 4.6, 3.8, { top: 1, sw: { x: 8.85, y: 2.3 } }),
    R('Спальня 1', 'bed', 0, 3.8, 4.8, 3.2, { door: { x: 3.6, y: 3.8 }, sw: { x: 3.0, y: 4.05 } }),
    R('Спальня 2', 'bed', 4.8, 3.8, 4.2, 3.2, { door: { x: 8.2, y: 3.8 }, sw: { x: 7.6, y: 4.05 } }),
    R('Санузел', 'bath', 9, 3.8, 2.4, 2.4, { door: { x: 10.2, y: 3.8 }, sw: { x: 9.6, y: 3.65 } }),
    R('Балкон', 'balcony', 7.2, 7, 1.8, 1.1),
    R('Прихожая', 'hall', 9, 2.5, 4, 1.3),
    R('Кладовка', 'hall', 9, 0, 1.6, 2.5),
  ];
  const walls = [[0, 0, 10.6, 0], [10.6, 0, 10.6, 2.5], [9, 2.5, 13, 2.5], [13, 2.5, 13, 3.8], [0, 0, 0, 7], [0, 7, 7.6, 7], [8.4, 7, 9, 7],
    [9, 0, 9, .9], [9, 1.9, 9, 2.5], [0, 3.8, 3.2, 3.8], [4, 3.8, 7.8, 3.8], [8.6, 3.8, 9, 3.8], [9, 3.8, 9.8, 3.8], [10.6, 3.8, 13, 3.8],
    [4.8, 3.8, 4.8, 7], [9, 3.8, 9, 7], [11.4, 3.8, 11.4, 6.2], [9, 6.2, 11.4, 6.2], [7.2, 7, 7.2, 8.1], [9, 7, 9, 8.1], [7.2, 8.1, 9, 8.1, 'rail']];
  const F = (x0, y0, x1, y1, col, lab, soft) => ({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, col, lab, soft, room: roomAtXY(x0 + (x1 - x0) / 2, y0 + (y1 - y0) / 2) });
  const roomAtXY = (x, y) => rooms.find(r => r.k !== 'hall' && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) || rooms[6];
  const furn = [F(.1, 0, 2, .62, '#e3b23c', 'кухня'), F(2, 0, 2.5, 2.2, '#f4f2ee', 'остров'), F(2.85, .8, 4.35, 2.5, '#f4f2ee', 'стол'),
    F(5.5, 0, 7.6, .42, '#8a6a48', 'ТВ'), F(5, 2.9, 7.3, 3.75, '#eeeae4', 'диван'), F(5.8, 1.6, 6.8, 2.2, '#cfe0ea', 'столик'),
    F(7.9, 1, 8.8, 1.9, '#f2f0ec', 'кресло'), F(7.35, 3.05, 7.85, 3.55, '#f2f0ec', 'пуф'), F(8.3, .05, 9, .75, '#f4f4f4', 'холодильник'),
    F(2.8, 4.6, 4.75, 6.2, '#b9b2aa', 'кровать'), F(.05, 4, .55, 5.1, '#111', 'комод'), F(4.85, 4.8, 6.85, 6.2, '#eee', 'кровать'),
    F(8.55, 4.4, 9, 5.6, '#c9a46e', 'комод'), F(9, 4.1, 9.55, 5.7, '#cfcac3', 'тумба'), F(10.85, 4.6, 11.4, 5.1, '#fff', 'унитаз'), F(11.6, 2.5, 12.2, 2.9, '#f4f4f4', 'шкаф')];
  const pool = [{ x: 1.2, y: 1.3, n: 'пакет', col: '#e8e0c8' }, { x: 3.6, y: .45, n: 'посуда', col: '#f2f2f2' }, { x: 2.1, y: 4.9, n: 'одежда', col: '#c44d4d' },
    { x: 8.1, y: 6.55, n: 'коробка', col: '#a8783c' }, { x: 6.4, y: 1.1, n: 'игрушки', col: '#e0b22c' }, { x: 1.3, y: 2.6, n: 'бутылки', col: '#3f8f4f' }];
  const clutter = pool.filter(() => Math.random() < .55).map(c => ({ ...c, room: roomAtXY(c.x, c.y) }));
  for (const r of rooms) r.light = r.k === 'balcony' || r.k === 'hall' ? r.k === 'balcony' : Math.random() < .45;
  return { lead, custom: 'ateni', rooms, walls, furn, clutter, W0: 13, HH: 8.1, shots: lead.shots.slice(), px: 12.3, py: 3.15, pa: Math.PI, yaw0: Math.PI, owner: { x: 7.7, y: 2.6 }, ex: { x: 12.6, y: 3.15 } };
}
function genInterior(lead) {
  if (lead.id === 'o15181') return aptAteni(lead);
  const L = LB(lead.id); const nb = Math.min(3, L.beds || 0); const W0 = nb >= 2 ? 15 : 12.5, HT = 4.4, CY0 = 4.4, CY1 = 6, HB = 4.4, HH = CY1 + HB;
  const rooms = [];
  const balcony = (L.ams || []).includes('balcony') || Math.random() < .4;
  const top = nb === 0 ? [['Студия', 'living', 1]] : [['Гостиная', 'living', .6], ['Кухня', 'kitchen', .4]];
  let x = 0; for (const [n, k, f] of top) { rooms.push({ n, k, x, y: 0, w: W0 * f, h: HT, top: 1 }); x += W0 * f; }
  const bot = []; for (let i = 0; i < nb; i++) bot.push([nb > 1 ? `Спальня ${i + 1}` : 'Спальня', 'bed']); bot.push(['Санузел', 'bath']);
  const bw = 3.1, rest = (W0 - bw) / Math.max(1, nb); x = 0;
  for (const [n, k] of bot) { const w = k === 'bath' ? (nb ? bw : W0) : rest; rooms.push({ n, k, x, y: CY1, w, h: HB, top: 0 }); x += w; }
  if (nb === 0) { rooms[rooms.length - 1].w = 3.4; rooms.push({ n: 'Кухня-уголок', k: 'kitchenette', x: 3.4, y: CY1, w: W0 - 3.4, h: HB, top: 0, open: 1 }); }
  rooms.push({ n: 'Прихожая', k: 'hall', x: 0, y: CY0, w: W0, h: CY1 - CY0 });
  if (balcony) { const lv = rooms[0]; rooms.push({ n: 'Балкон', k: 'balcony', x: lv.x + .6, y: -1.8, w: Math.min(4.5, lv.w - 1.2), h: 1.8 }); }
  const walls = []; const seg = (x0, y0, x1, y1) => walls.push([x0, y0, x1, y1]);
  const doorW = 1;
  seg(0, 0, W0, 0); seg(0, HH, W0, HH); seg(W0, 0, W0, HH); seg(0, 0, 0, 4.6); seg(0, 5.8, 0, HH);
  const balc = rooms.find(r => r.k === 'balcony');
  if (balc) { walls.shift(); const dx = balc.x + balc.w / 2; seg(0, 0, dx - .6, 0); seg(dx + .6, 0, W0, 0); seg(balc.x, -1.8, balc.x + balc.w, -1.8); seg(balc.x, -1.8, balc.x, 0); seg(balc.x + balc.w, -1.8, balc.x + balc.w, 0); }
  for (const r of rooms) {
    if (r.k === 'hall' || r.k === 'balcony') continue;
    const yy = r.top ? CY0 : CY1; r.door = { x: r.x + r.w / 2, y: yy };
    if (r.open) { r.door.open = 1; continue; }
    seg(r.x, yy, r.door.x - doorW / 2, yy); seg(r.door.x + doorW / 2, yy, r.x + r.w, yy);
    if (r.x > .01) seg(r.x, r.top ? 0 : CY1, r.x, r.top ? CY0 : HH);
    r.sw = { x: r.door.x + .85, y: yy + (r.top ? -.35 : .35) };
  }
  for (const r of rooms) if (r.k === 'kitchenette') { seg(r.x, CY1, r.x, CY1 + 1.2); r.sw = { x: r.x + .5, y: CY1 + .35 }; }
  // furniture
  const furn = [];
  const F = (r, fx, fy, w, h, col, lab, soft) => { const yy = r.top || r.k === 'balcony' ? r.y + .25 + fy * (r.h - .5) : r.y + r.h - .25 - fy * (r.h - .5); const xx = r.x + .25 + fx * (r.w - .5); furn.push({ x: xx - w / 2, y: yy - h / 2, w, h, col, lab, soft, room: r }); };
  for (const r of rooms) {
    if (r.k === 'living') { F(r, .5, .32, 2.8, 1.9, '#c7b294', 'ковёр', 1); F(r, .45, .1, 2.4, .9, '#6d7f99', 'диван'); F(r, .45, .36, 1.1, .6, '#8b6a4a', 'стол'); F(r, .88, .26, .9, .9, '#7a8aa3', 'кресло'); F(r, .03, .5, .45, 1.7, '#3a3a3a', 'ТВ'); if (r.n === 'Студия') { F(r, .9, .1, 1.6, .6, '#e6e1d8', 'кухня'); F(r, .15, .12, 1.6, 2, '#ece8f2', 'кровать'); } }
    if (r.k === 'kitchen' || r.k === 'kitchenette') { F(r, .45, .02, r.w * .7, .65, '#e8e4dc', 'столешница'); F(r, .95, .02, .7, .7, '#d9dde2', 'холодильник'); F(r, .5, .55, 1.1, .8, '#a07a52', 'стол'); }
    if (r.k === 'bed') { F(r, .5, .3, 1.7, 2.1, '#ece8f2', 'кровать'); F(r, .2, .03, .45, .45, '#8b6a4a', ''); F(r, .8, .03, .45, .45, '#8b6a4a', ''); F(r, .02, .62, .6, 1.6, '#9a7b5a', 'шкаф'); }
    if (r.k === 'bath') { F(r, .12, .35, .8, 1.7, '#f4f7f9', 'ванна'); F(r, .85, .12, .45, .6, '#ffffff', 'унитаз'); F(r, .85, .6, .6, .45, '#e9eef2', 'раковина'); }
    if (r.k === 'balcony') { F(r, .3, .5, .5, .5, '#5d7a52', ''); F(r, .55, .5, .6, .6, '#8b6a4a', ''); F(r, .8, .5, .5, .5, '#5d7a52', ''); }
  }
  // clutter
  const CL = [['одежда', '#c44d4d'], ['коробка', '#a8783c'], ['посуда', '#f2f2f2'], ['бутылки', '#3f8f4f'], ['пакет', '#e8e0c8'], ['игрушки', '#e0b22c']];
  const clutter = [];
  for (const r of rooms) {
    if (r.k === 'hall') continue;
    const n = r.k === 'balcony' ? 1 : 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) for (let tries = 0; tries < 20; tries++) {
      const x = r.x + .5 + Math.random() * (r.w - 1), y = r.y + .5 + Math.random() * (r.h - 1);
      if (furn.some(f => !f.soft && x > f.x - .2 && x < f.x + f.w + .2 && y > f.y - .2 && y < f.y + f.h + .2)) continue;
      const [n2, col] = pick(CL); clutter.push({ x, y, n: n2, col, room: r }); break;
    }
    r.light = r.k === 'balcony' ? true : Math.random() < .45;
  }
  return { lead, rooms, walls, furn, clutter, W0, HH, shots: lead.shots.slice(), px: .6, py: 5.2, pa: 0, owner: { x: 1.6, y: 4.9 }, ex: { x: .3, y: 5.2 } };
}
function enterInterior(lead) {
  if (!lead.fixed) {
    lead.st = 'lost'; lead.lostWhy = 'Не зафиксировали в CRM до съёмки'; S.target = null;
    modal++; overlay(`<h2>Собственника забрали</h2><p>Пока вы ехали, другой агент первым внёс этого собственника в базу и записался на съёмку.</p><p class="mut">Стандарт 2.1.8 «Руководство по закреплению»: фиксируйте планы на объект в «Make a Photo from Platform» ДО фотографирования — даже если съёмка через неделю. Фиксация закрепляет собственника за вами на 90 дней, сделка — навсегда.</p><button class="big" id="go">Понятно</button>`);
    $('go').onclick = () => { closeOverlay(); modal--; }; return;
  }
  INT = genInterior(lead);
  if (!lead.shots.some(s => s.k === 'ext')) { const day = S.t > 8 * 60 && S.t < 19 * 60; INT.shots.push({ n: 'Экстерьер и подъезд', k: 'ext', q: day ? 74 + Math.round(Math.random() * 12) : 45, img: window.FP && FP.snap ? FP.snap() : null }); }
  else INT.shots.push(...lead.shots.filter(s => s.k === 'ext'));
  toast('Съёмка: 9 фото', 'Пройдите все комнаты · фото подъезда уже есть');
  if(S.campaign)setTimeout(()=>{if(INT)campaignInspect();},100);
}
function intCollide(x, y, r) {
  if (INT.custom === 'ateni-reference') {
    if (ateniReferenceAllowed(x,y)) return [x,y];
    if (ateniReferenceAllowed(x,INT.py)) return [x,INT.py];
    if (ateniReferenceAllowed(INT.px,y)) return [INT.px,y];
    return [INT.px,INT.py];
  }
  for (const [x0, y0, x1, y1] of INT.walls) {
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, t = clamp(((x - x0) * dx + (y - y0) * dy) / L, 0, 1), qx = x0 + dx * t, qy = y0 + dy * t, d = hyp(x - qx, y - qy);
    if (d < r) { const k = (r - d) / (d || 1e-3); x += (x - qx) * k; y += (y - qy) * k; }
  }
  for (const f of INT.furn) { if (f.soft) continue; const qx = clamp(x, f.x, f.x + f.w), qy = clamp(y, f.y, f.y + f.h), d = hyp(x - qx, y - qy); if (d < r) { if (d < 1e-3) { y = f.y - r; } else { const k = (r - d) / d; x += (x - qx) * k; y += (y - qy) * k; } } }
  return [x, y];
}
function roomAt(x, y) { return INT.rooms.filter(r => r.k !== 'hall').find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) || INT.rooms.find(r => r.k === 'hall'); }
function updInterior(dt) {
  const f3 = !!(window.FP && FP.intOn);
  let mx = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + touch.x, my = (keys.s ? 1 : 0) - (keys.w ? 1 : 0) + touch.y;
  if (f3) { FP.yaw += ((keys.arrowright ? 1 : 0) - (keys.arrowleft ? 1 : 0)) * 1.9 * dt; FP.pitch = clamp(FP.pitch + ((keys.arrowup ? 1 : 0) - (keys.arrowdown ? 1 : 0)) * .8 * dt, -.9, .4); }
  else { mx += (keys.arrowright ? 1 : 0) - (keys.arrowleft ? 1 : 0); my += (keys.arrowdown ? 1 : 0) - (keys.arrowup ? 1 : 0); }
  const m = hyp(mx, my); if (m > 1) { mx /= m; my /= m; }
  if (f3) [mx, my] = FP.ifoot(mx, my);
  if (m > .1) { INT.pa = f3 ? FP.yaw : Math.atan2(my, mx); INT.ph = (INT.ph || 0) + dt * 8; }
  const isp = f3 ? 2.1 : 2.6; const [nx, ny] = intCollide(INT.px + mx * isp * dt, INT.py + my * isp * dt, .3); INT.px = nx; INT.py = ny;
  const r = roomAt(INT.px, INT.py);
  if(INT.tour){FlatTours.room(r);return}
  // interactions
  let act = null;
  const cl = INT.clutter.find(c => hyp(c.x - INT.px, c.y - INT.py) < 1.1);
  const sw = INT.rooms.find(q => q.sw && hyp(q.sw.x - INT.px, q.sw.y - INT.py) < .9);
  if (cl) act = ['E', `убрать: ${cl.n}`, () => { INT.clutter.splice(INT.clutter.indexOf(cl), 1); beep(300, .06, 'triangle', .05); }];
  else if (sw) act = ['E', sw.light ? `выключить свет (${sw.n})` : `включить свет (${sw.n})`, () => { sw.light = !sw.light; beep(1200, .03, 'square', .04); }];
  else if (hyp(INT.owner.x - INT.px, INT.owner.y - INT.py) < 1.3) act = ['E', `поговорить: ${INT.lead.owner.name}`, () => ownerInPerson()];
  else if (hyp(INT.ex.x - INT.px, INT.ex.y - INT.py) < 1.1) act = ['E', 'выйти из квартиры', () => leaveInterior()];
  const shotTxt = f3 ? ' · <kbd>Пробел</kbd>снять · щипок — объектив' : r && r.k !== 'hall' ? ` · <kbd>Пробел</kbd>снять: ${esc(r.n)}` : '';
  hint(act ? `<kbd>${act[0]}</kbd>${esc(act[1])}${shotTxt}` : shotTxt ? shotTxt.slice(3) : '');
  if (pressed.e && act) act[2]();
  if (pressed[' '] || pressed.f) { if (f3) FP.wantShot = true; else if (r && r.k !== 'hall') takeShot(r); }
  if (pressed.r) toggleRec();
  recTick(dt); renderCheck();
}
function takeShot(r) {
  const tidy = !INT.clutter.some(c => c.room === r), day = S.t > 8 * 60 && S.t < 19 * 60;
  const cxr = r.x + r.w / 2, cyr = r.y + r.h / 2, corner = Math.max(Math.abs(INT.px - cxr) / (r.w / 2), Math.abs(INT.py - cyr) / (r.h / 2)) > .55;
  const q = Math.round(30 + (tidy ? 30 : 0) + (r.light ? 18 : day && r.k !== 'bath' ? 8 : 0) + (corner ? 17 : 0) + Math.random() * 5);
  const tips = []; if (!tidy) tips.push('лишние вещи в кадре'); if (!r.light) tips.push('темно'); if (!corner) tips.push('снимайте из угла');
  recordShot(r, q, tips, null);
}

/* apartment goal: 9 photos covering the rooms, then leave and post */
function shootNeeds(I) {
  const L = LB(I.lead.id), have = new Set(I.shots.map(s => s.k === 'kitchenette' ? 'kitchen' : s.k));
  const list = [['living', 'Гостиная'], ['kitchen', 'Кухня'], ['bed', 'Спальня'], ['bath', 'Санузел'], ['ext', 'Подъезд']]
    .filter(([k]) => k !== 'bed' || L.beds).filter(([k]) => k !== 'kitchen' || I.rooms.some(r => r.k === 'kitchen' || r.k === 'kitchenette'))
    .map(([k, n]) => ({ k, n, done: have.has(k) }));
  if(S.campaign)list.push({k:'video',n:'Видео-обход',done:!!I.video});
  return { list, n: I.shots.length, ok: I.shots.length >= 9 && list.every(x => x.done) };
}
function renderCheck() {
  const I = INT; if (!I) return; const nd = shootNeeds(I);
  const key = nd.n + '|' + nd.list.map(x => +x.done).join('') + '|' + (I.video ? I.video.q : '') + '|' + !!I.rec;
  if (renderCheck.k === key) return; renderCheck.k = key;
  $('icheck').innerHTML = `<h5>СЪЁМКА КВАРТИРЫ</h5><div class="cnt ${nd.n >= 9 ? 'ok' : ''}">📷 ${Math.min(nd.n, 99)} <small>/ 9 фото</small></div>` +
    nd.list.map(x => `<div class="${x.done ? 'ok' : 'no'}">${x.done ? '✓' : '○'} ${x.n}</div>`).join('') +
    `<div class="opt">${I.video ? '✓ Видео ' + I.video.q + '/100' : '○ Видео — по желанию, в меню'}</div>` +
    (nd.ok ? '<button>✓ Готово — выйти и выложить</button>' : '');
}
async function aptMenu() {
  if (!INT || modal || dlgState.on) return;
  const I = INT, nd = shootNeeds(I);
  modal++;
  overlay(`<h2>Меню съёмки</h2><p class="mut">Фото ${nd.n}/9${nd.ok ? ' — всё готово, можно выходить' : ' · не хватает: ' + (nd.list.filter(x => !x.done).map(x => x.n.toLowerCase()).join(', ') || (9 - nd.n) + ' фото')}</p>
  <div class="mgrid"><button class="mbtn" data-m="talk"><b>💬</b>Поговорить с собственником</button>
  <button class="mbtn" data-m="rec"><b>${I.rec ? '■' : '🎥'}</b>${I.rec ? 'Остановить видео' : 'Снять видео-обход (по желанию)'}</button>
  <button class="mbtn ${nd.ok ? 'g' : ''}" data-m="exit"><b>🚪</b>${nd.ok ? 'Завершить съёмку и выложить в канал' : 'Выйти из квартиры'}</button>
  <button class="mbtn" data-m="help"><b>❔</b>Как сделать хороший кадр</button>
  <button class="mbtn" data-m="back"><b>▶</b>Resume съёмку</button></div>`);
  const m = await new Promise(res => $('ovbox').querySelectorAll('.mbtn').forEach(b => b.onclick = () => res(b.dataset.m)));
  closeOverlay(); modal--;
  if (m === 'talk') ownerInPerson();
  else if (m === 'rec') toggleRec();
  else if (m === 'exit') leaveInterior();
  else if (m === 'help') { modal++; overlay(`<h2>Хороший кадр</h2><p>1. Уберите вещи с пола — подойдите и нажмите кнопку «убрать».</p><p>2. Включите свет — выключатель у двери комнаты.</p><p>3. Встаньте в угол и смотрите на центр комнаты.</p><p>4. Держите камеру ровно — линия в центре станет зелёной.</p><p class="mut">Оценка кадра видна в видоискателе. Нужно 9 фото: гостиная, кухня, спальня, санузел; подъезд снимается сам при входе.</p><button class="big" id="go">Понятно</button>`); $('go').onclick = () => { closeOverlay(); modal--; }; }
}

/* video room tour: record the 3D view while walking through every room */
function videoKeys(I) { return [...new Set(I.rooms.filter(r => r.k !== 'hall').map(r => r.k === 'bed' ? r.n : r.k === 'kitchenette' ? 'kitchen' : r.k))]; }
function toggleRec() {
  const I = INT; if (!I || dlgState.on || modal) return;
  if (I.rec) return stopRec();
  let mr = null; const chunks = []; const cv3 = window.FP && FP.canvas;
  try {
    if (cv3 && cv3.captureStream && window.MediaRecorder) {
      const mt = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
      mr = new MediaRecorder(cv3.captureStream(30), mt ? { mimeType: mt, videoBitsPerSecond: 2500000 } : undefined);
      mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); }; mr.start(500);
    }
  } catch (e) { mr = null; }
  I.rec = { t0: performance.now(), mr, chunks, rooms: new Set(), turn: 0, dark: 0, time: 0, yaw: window.FP ? FP.yaw : 0 };
  beep(880, .08, 'sine', .05); toast('Запись видео', 'Пройдите все комнаты плавно · стоп — в меню');
}
function recTick(dt) {
  const R = INT && INT.rec; if (!R) return;
  const r = roomAt(INT.px, INT.py); R.time += dt;
  if (r && r.k !== 'hall') { R.rooms.add(r.k === 'bed' ? r.n : r.k === 'kitchenette' ? 'kitchen' : r.k); if (!r.light && r.k !== 'balcony') R.dark += dt; }
  if (window.FP) { R.turn += Math.abs(angDiff(FP.yaw, R.yaw)); R.yaw = FP.yaw; }
  if (R.time > 150) stopRec();
}
function stopRec() {
  const I = INT, R = I.rec; if (!R) return; I.rec = null;
  const dur = R.time, need = videoKeys(I), seen = need.filter(k => R.rooms.has(k)), cov = need.length ? seen.length / need.length : 1;
  const turn = R.turn / Math.max(1, dur), dark = R.dark / Math.max(1, dur);
  let q = 15 + Math.round(40 * cov) + Math.round(15 * clamp(dur / 30, 0, 1)) + (turn < .55 ? 15 : turn < .9 ? 8 : 0) + Math.round(15 * (1 - clamp(dark * 1.5, 0, 1)));
  q = clamp(q, 5, 100);
  const tips = [];
  if (cov < 1) tips.push('не все комнаты: ' + need.filter(k => !R.rooms.has(k)).map(k => ({ living: 'гостиная', kitchen: 'кухня', bath: 'санузел', balcony: 'балкон' })[k] || k).join(', '));
  if (dur < 30) tips.push('коротко — нужно от 30 сек');
  if (turn >= .55) tips.push('поворачивайте плавнее');
  if (dark > .2) tips.push('в комнатах темно — включите свет');
  const done = url => { if (I.video && I.video.url) URL.revokeObjectURL(I.video.url); I.video = { q, dur: Math.round(dur), cov, tips, url }; log(`Видео: ${Math.round(dur)} сек · ${q}/100${tips.length ? ' — ' + tips.join(', ') : ' — отличный обход'}`); };
  if (R.mr && R.mr.state !== 'inactive') { R.mr.onstop = () => done(R.chunks.length ? URL.createObjectURL(new Blob(R.chunks, { type: R.mr.mimeType || 'video/webm' })) : null); R.mr.stop(); } else done(null);
  beep(520, .08, 'sine', .05);
}
function recordShot(r, q, tips, img) {
  INT.shots.push({ n: r.n, k: r.k, q, img }); S.stats.photos++; S.dayStats.photos++;
  $('shot').style.transition = 'none'; $('shot').style.opacity = .9; requestAnimationFrame(() => { $('shot').style.transition = 'opacity .35s'; $('shot').style.opacity = 0; });
  noise(.08, .25); beep(1800, .03, 'square', .03);
  log(`Фото: ${r.n} · ${q}/100${tips.length ? ' — ' + tips.join(', ') : ''} · всего ${INT.shots.length}`);
}
async function ownerInPerson() {
  if (INT && INT.rec) stopRec();
  const lead = INT.lead, o = lead.owner, L = LB(lead.id); lead.asked = lead.asked || [];
  dlgOpen(o.name, 'Собственник · на объекте', '#4A5A75', o.name[0], null);
  say(o.name, lead.asked.length ? 'Да, слушаю.' : 'Ну как вам квартира? Спрашивайте, снимайте всё, что нужно.');
  const AM = { conditioner: 'кондиционер', wifi: 'интернет', tv: 'телевизор', stove: 'плита', oven: 'духовка', dishwasher: 'посудомойка', washer: 'стиральная машина', heating: 'отопление', parking: 'парковка', balcony: 'балкон', elevator: 'лифт' };
  const price = `${L.price} ${L.cur === 'USD' ? '$' : L.cur === 'GEL' ? '₾' : L.cur || ''}`.trim();
  const rent = L.svc !== 'sale';
  const topics = [
    { id: 'price', t: rent ? 'Какая итоговая цена в месяц и что в неё входит?' : 'Какая окончательная цена? Есть ли торг?', r: rent ? `${price} в месяц. Коммуналка отдельно, по счётчикам.` : `${price}. Небольшой торг возможен для реального покупателя.` },
    { id: 'term', t: rent ? 'Какой депозит и минимальный срок аренды?' : 'Какие документы готовы к сделке?', r: rent ? `Депозит — месяц. Срок от ${(L.months && L.months[0]) || 6} месяцев.` : 'Выписка из реестра свежая, долгов и обременений нет.' },
    { id: 'pets', t: 'Можно с животными?', r: L.pets === 'yes' ? 'Да, можно.' : L.pets === 'no' ? 'Нет, без животных.' : 'По договорённости, смотря какое животное.' },
    { id: 'ams', t: 'Какая техника и мебель остаются?', r: 'Остаётся всё, что видите' + (L.ams && L.ams.length ? ': ' + L.ams.slice(0, 6).map(a => AM[a] || a).join(', ') + '.' : '.') },
    { id: 'video', t: 'Можно снять видео-обход для room tour и публикации?', r: 'Конечно, снимайте.' },
    { id: 'show', t: 'Когда удобно показывать квартиру клиентам?', r: 'Вечером после шести и в выходные. Ключи могу оставить, если договоримся.' }
  ];
  for (;;) {
    const opts = topics.filter(x => !lead.asked.includes(x.id)).map(x => ({ t: x.t, topic: x }));
    if (lead.excl && !lead.exclDoc) opts.unshift({ t: 'Отправьте, пожалуйста, подтверждение эксклюзивности по нашему шаблону.', ex: 1 });
    if (!lead.excl && !lead.asked.includes('excl')) opts.unshift({ t: 'Давайте работать эксклюзивно: мы снимем дубли на SS.ge и сделаем room tour.', ask: 1 });
    opts.push({ t: 'Спасибо, продолжаю съёмку.', bye: 1 });
    const c = await choose(opts); say(S.name, c.t, 'me');
    if (c.bye) { say(o.name, 'Хорошо, я тут, если что.'); break; }
    if (c.topic) { lead.asked.push(c.topic.id); lead.trust = clamp((lead.trust || 50) + 3, 0, 100); say(o.name, c.topic.r); continue; }
    if (c.ex) { lead.exclDoc = true; say(o.name, 'Отправил(а) вам в Telegram.'); sys(`«Я сотрудничаю эксклюзивно с Rent in Tbilisi по объекту: ${LB(lead.id).street}… предоставляю эксклюзивное право… прошу удалить активные объявления на других платформах». Шаблон 2.2.1 — на русском и грузинском.`); }
    else if (c.ask) { const ok = (lead.trust || 50) + 10 > 65 && Math.random() < .7; lead.excl = ok; lead.exclDoc = ok; say(o.name, ok ? 'Договорились. Пришлю подтверждение по шаблону.' : 'Пока нет, хочу попробовать сам(а) тоже.'); }
    if (c.ask) lead.asked.push('excl');
  }
  await choose([{ t: 'Дальше' }]); dlgClose();
}
function gallery(shots, video) {
  return new Promise(res => {
    modal++;
    overlay(`<h2>Ваши кадры · ${shots.length}</h2><p class="mut">Стандарт: минимум 9 фото и видео-обход, главное фото — гостиная, кухня или вид, не санузел.</p><div id="vid"></div><div id="gal" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;max-height:52vh;overflow:auto"></div><div class="gfoot"><button class="big" id="go">Закончить съёмку</button><button class="big" id="back" style="background:#4A5A75">Доснять</button></div>`);
    const gal = $('gal'), vb = $('vid');
    if (video) { const t = document.createElement('p'); t.style.cssText = 'margin:4px 0;font-weight:800'; t.textContent = `Видео-обход · ${video.dur} сек · ${video.q}/100${video.tips.length ? ' — ' + video.tips.join(', ') : ''}`; vb.appendChild(t); if (video.url) { const v = document.createElement('video'); v.src = video.url; v.controls = true; v.playsInline = true; v.muted = true; v.addEventListener('loadeddata', () => { if (v.currentTime < .2) v.currentTime = Math.min(.8, (v.duration || 1) / 2); }, { once: true }); v.style.cssText = 'width:100%;max-height:34vh;border-radius:6px;background:#000;margin-bottom:8px'; vb.appendChild(v); } }
    else { const t = document.createElement('p'); t.className = 'mut'; t.textContent = 'Видео-обхода ещё нет.'; vb.appendChild(t); }
    for (const s of shots) { const d = document.createElement('div'); d.style.cssText = 'position:relative'; if (s.img) { const im = document.createElement('img'); im.src = s.img; im.style.cssText = 'width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:4px;display:block'; d.appendChild(im); } else { d.style.cssText += ';aspect-ratio:3/2;background:#dde3ea;border-radius:4px'; } const b = document.createElement('div'); b.textContent = `${s.n} · ${s.q}/100`; b.style.cssText = `position:absolute;left:4px;bottom:4px;background:rgba(0,0,0,.7);color:${s.q >= 80 ? '#7CFC9A' : s.q >= 60 ? '#ffd34d' : '#ff8a80'};font:800 11px Montserrat;padding:2px 6px;border-radius:3px`; d.appendChild(b); gal.appendChild(d); }
    $('go').onclick = () => { closeOverlay(); modal--; res(true); };
    $('back').onclick = () => { closeOverlay(); modal--; res(false); };
  });
}
async function leaveInterior() {
  const lead = INT.lead, L = LB(lead.id), shots = INT.shots;
  if (INT.rec) stopRec();
  if ((shots.some(s => s.img) || INT.video) && !(await gallery(shots, INT.video))) return;
  const needed = shootNeeds(INT);
  const need = needed.list.map(x => x.k);
  const have = new Set(shots.map(s => s.k === 'kitchenette' ? 'kitchen' : s.k));
  const miss = need.filter(k => k==='video'?!INT.video:!have.has(k));
  const names = { video: 'видео-обход всех комнат (кнопка ВИДЕО / R)', living: 'гостиная', bath: 'санузел', ext: 'экстерьер и подъезд (снимите на улице)', bed: 'спальня', kitchen: 'кухня' };
  if (shots.length < 9 || miss.length) {
    dlgOpen('Проверка съёмки', `${shots.length} фото`, '#E3172D', '!', null);
    sys(`Стандарт: минимум 9 фото интерьера и экстерьера по всему маршруту осмотра. ${shots.length < 9 ? `Сейчас ${shots.length}. ` : ''}${miss.length ? 'Не хватает: ' + miss.map(k => names[k]).join(', ') + '.' : ''}`);
    const c = await choose([{ t: 'Вернуться и доснять', b: 1 }, ...(S.demo ? [{ t: 'Вернуться к входу квартиры', b: 1 }] : [{ t: 'Уйти всё равно' }])]); dlgClose(); if (c.b) return;
  }
  lead.shots = shots; if (INT.video) lead.video = { q: INT.video.q, dur: INT.video.dur }; INT = null; hint('');
  if (shots.length >= 9 && !miss.length) { lead.st = 'shot'; S.target = null; setTimeout(() => postNow(lead), 300); }
  else { log('Съёмка не закончена — вернитесь, пока собственник на месте.'); }
  const p = PL; const e = [L.ex, L.ey]; p.x = e[0]; p.y = e[1];
}
function drawInterior() {
  const I = INT; cx.fillStyle = '#1b1f27'; cx.fillRect(0, 0, W, H);
  const z = Math.min(W / (I.W0 + 3), H / (I.HH + 5)); const ox = W / 2 - I.W0 / 2 * z, oy = H / 2 - (I.HH - 1.8) / 2 * z;
  const X = x => ox + x * z, Y = y => oy + y * z;
  const floor = { living: '#c79a6a', kitchen: '#e3ddd2', kitchenette: '#e3ddd2', bed: '#c49466', bath: '#d7e2ea', hall: '#bf956a', balcony: '#a9a39a' };
  for (const r of I.rooms) {
    cx.fillStyle = floor[r.k]; cx.fillRect(X(r.x), Y(r.y), r.w * z, r.h * z);
    if (r.k === 'living' || r.k === 'bed' || r.k === 'hall') { cx.strokeStyle = 'rgba(0,0,0,.07)'; cx.lineWidth = 1; for (let yy = r.y + .25; yy < r.y + r.h; yy += .25) { cx.beginPath(); cx.moveTo(X(r.x), Y(yy)); cx.lineTo(X(r.x + r.w), Y(yy)); cx.stroke(); } }
    if (r.k === 'bath' || r.k === 'kitchen') { cx.strokeStyle = 'rgba(0,0,0,.08)'; for (let xx = r.x; xx < r.x + r.w; xx += .4) { cx.beginPath(); cx.moveTo(X(xx), Y(r.y)); cx.lineTo(X(xx), Y(r.y + r.h)); cx.stroke(); } for (let yy = r.y; yy < r.y + r.h; yy += .4) { cx.beginPath(); cx.moveTo(X(r.x), Y(yy)); cx.lineTo(X(r.x + r.w), Y(yy)); cx.stroke(); } }
  }
  // windows on outer walls
  cx.fillStyle = S.t > 7 * 60 && S.t < 20 * 60 ? '#bfe3ff' : '#2a3550';
  for (const r of I.rooms) { if (r.k === 'hall') continue; const wy = r.top ? r.y : r.y + r.h; if (r.k === 'balcony') continue; cx.fillRect(X(r.x + r.w * .3), Y(wy) - z * .09, r.w * .4 * z, z * .18); }
  for (const f of I.furn) {
    cx.fillStyle = 'rgba(0,0,0,.18)'; if (!f.soft) cx.fillRect(X(f.x) + 3, Y(f.y) + 4, f.w * z, f.h * z);
    cx.fillStyle = f.col; cx.fillRect(X(f.x), Y(f.y), f.w * z, f.h * z);
    if (f.lab === 'кровать') { cx.fillStyle = '#fff'; const top = f.room.top ? f.y : f.y + f.h - .5; cx.fillRect(X(f.x + .15), Y(top + .1), (f.w / 2 - .25) * z, .35 * z); cx.fillRect(X(f.x + f.w / 2 + .1), Y(top + .1), (f.w / 2 - .25) * z, .35 * z); cx.fillStyle = '#8fa3c7'; cx.fillRect(X(f.x), Y(f.room.top ? f.y + .8 : f.y), f.w * z, (f.h - .8) * z); }
    if (f.lab === 'столешница') { cx.fillStyle = '#333'; cx.beginPath(); cx.arc(X(f.x + .5), Y(f.y + f.h / 2), z * .14, 0, TAU); cx.arc(X(f.x + .9), Y(f.y + f.h / 2), z * .14, 0, TAU); cx.fill(); cx.fillStyle = '#b8c4cc'; cx.fillRect(X(f.x + f.w - 1.1), Y(f.y + .12), .6 * z, .4 * z); }
    if (f.lab === 'ванна') { cx.fillStyle = '#cfe3ee'; cx.fillRect(X(f.x + .1), Y(f.y + .1), (f.w - .2) * z, (f.h - .2) * z); }
    if (f.lab === 'диван') { cx.fillStyle = 'rgba(0,0,0,.15)'; cx.fillRect(X(f.x), Y(f.y), f.w * z, .25 * z); }
  }
  for (const c of I.clutter) { cx.fillStyle = c.col; cx.beginPath(); cx.ellipse(X(c.x), Y(c.y), z * .28, z * .2, c.x, 0, TAU); cx.fill(); cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = 1; cx.stroke(); }
  // light switches
  for (const r of I.rooms) if (r.sw) { cx.fillStyle = r.light ? '#ffd34d' : '#777'; cx.fillRect(X(r.sw.x) - 4, Y(r.sw.y) - 4, 8, 8); }
  // darkness per room
  for (const r of I.rooms) { if (r.k === 'hall' || r.k === 'balcony' || r.light) continue; cx.fillStyle = 'rgba(10,12,25,.45)'; cx.fillRect(X(r.x), Y(r.y), r.w * z, r.h * z); }
  cx.strokeStyle = '#efe9df'; cx.lineWidth = Math.max(4, z * .16); cx.lineCap = 'square';
  for (const [x0, y0, x1, y1] of I.walls) { cx.beginPath(); cx.moveTo(X(x0), Y(y0)); cx.lineTo(X(x1), Y(y1)); cx.stroke(); }
  cx.strokeStyle = '#2b2f38'; cx.lineWidth = Math.max(2, z * .06);
  for (const [x0, y0, x1, y1] of I.walls) { cx.beginPath(); cx.moveTo(X(x0), Y(y0)); cx.lineTo(X(x1), Y(y1)); cx.stroke(); }
  cx.fillStyle = '#E3172D'; cx.fillRect(X(I.ex.x) - 5, Y(I.ex.y) - 12, 10, 24);
  cx.font = `700 ${Math.max(11, z * .32)}px Montserrat`; cx.textAlign = 'center';
  for (const r of I.rooms) { const done = I.shots.some(s => s.n === r.n); cx.fillStyle = done ? '#1d6b3c' : 'rgba(0,0,0,.55)'; cx.fillText((done ? '✓ ' : '') + r.n, X(r.x + r.w / 2), Y(r.y + (r.top || r.k === 'balcony' ? r.h - .25 : .45))); }
  cx.textAlign = 'left';
  // people
  const save = { x: cam.x, y: cam.y, z: cam.z };
  cam.z = z; cam.x = (W / 2 - ox) / z; cam.y = (H / 2 - oy) / z;
  drawPed({ x: I.owner.x, y: I.owner.y, a: Math.atan2(I.py - I.owner.y, I.px - I.owner.x), ph: 0, shirt: '#7a5c3e', skin: '#e0ac7e', hair: '#555', pants: '#333', st: 'walk' });
  drawPed({ x: I.px, y: I.py, a: I.pa, ph: I.ph || 0, shirt: PL.shirt, skin: PL.skin, hair: PL.hair, pants: PL.pants, st: 'walk' }, { accent: '#E3172D', cam: 1 });
  Object.assign(cam, save);
  cx.fillStyle = '#fff'; cx.font = '800 16px Montserrat'; cx.fillText(`${LB(I.lead.id).street} · кадров: ${I.shots.length}/9+`, 16, H - 18);
}

/* ---------- Owner Information & publication ---------- */
function addrVariants(L) {
  const num = (L.addr.match(/\d+[a-zA-Z]?/) || [String(5 + Math.floor(Math.random() * 60))])[0];
  const en = L.streetEn ? L.streetEn.replace(/^(\d+\s)/, '') : 'Irakli Abashidze Street';
  const ru = (L.street || 'Abashidze').replace(/ улица| ул\.|улица /, '').trim();
  return shuffle([{ t: `${num} ${en}`, g: 1 }, { t: `${ru} ${num}`, g: 0 }, { t: `${en.replace(/ Street| Avenue/, ' St')} ${num}`, g: 0 }]);
}
function postNow(lead) {
  if (S.demo) return demoAfterShoot(lead);
  modal++;
  overlay(`<h2>Съёмка готова ✓</h2><p>${lead.shots.length} фото${lead.video ? ' и видео-обход' : ''}. Осталось внести объект в CRM и выложить пост в канал.</p><button class="big" id="go">Внести в CRM и выложить</button> <button class="big" id="later" style="background:#4A5A75">Позже</button>`);
  $('go').onclick = () => { closeOverlay(); modal--; ownerInfo(lead); };
  $('later').onclick = () => { closeOverlay(); modal--; log('Owner Information и пост — в телефоне, CRM.'); };
}
async function ownerInfo(lead) {
  closePhone(); const L = LB(lead.id), o = lead.owner; let score = 0;
  dlgOpen('Owner Information', 'Внесение объекта · стандарт 2.1.2', '#032D6A', 'CRM', null);
  sys('Адрес — только как в Google Maps, на английском (стандарт 2.1.7).');
  let c = await choose(addrVariants(L)); say('Адрес', c.t, 'me'); if (c.g) score++; else sys('Не тот формат. Правильно — «23 Shota Rustaveli Avenue»: номер, улица, как в Google Maps.');
  const ph = o.phone, local = ph.slice(3);
  sys('Телефон собственника (стандарт 2.2.2).');
  c = await choose(shuffle([{ t: ph, g: 1 }, { t: `+995 ${local.slice(0, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7)}`, g: 0 }, { t: `${local.slice(0, 3)}-${local.slice(3, 5)}-${local.slice(5, 7)}-${local.slice(7)}`, g: 0 }]));
  say('Телефон', c.t, 'me'); if (c.g) score++; else sys('Без «+» и пробелов: 995 и номер подряд.');
  const best = {}; for (const s of lead.shots) if (!best[s.n] || best[s.n].q < s.q) best[s.n] = s;
  const list = Object.values(best).sort((a, b) => b.q - a.q).slice(0, 4);
  sys('Главное фото — визитная карточка объявления (стандарт 2.1.11).');
  c = await choose(list.map(s => ({ t: `${s.n} · ${s.q}/100`, s, img: s.img })));
  say('Главное фото', c.t, 'me');
  const k = c.s.k; let mainQ = c.s.q;
  if (k === 'bath') { sys('«Что я продаю — квартиру или санузел?» Санузел на первом фото убивает интерес.'); mainQ = 10; }
  else if (k === 'living' || k === 'kitchen' || k === 'balcony' || k === 'kitchenette') { score++; sys('Верно: гостиная, кухня или вид цепляют внимание.'); }
  else sys('Можно, но сильнее гостиная, кухня или вид из окна.');
  sys('Порядок кадров выстроен по стандарту: главное → общий вид → спальня → кухня → санузел → балкон → экстерьер и подъезд.');
  const avg = lead.shots.reduce((a, s) => a + s.q, 0) / Math.max(1, lead.shots.length);
  lead.q = Math.round(clamp(avg * .55 + mainQ * .2 + score * 8 + (lead.shots.length >= 9 ? 5 : -10), 5, 100));
  lead.st = 'registered';
  say('CRM', `Объект внесён ✅ · ${L.id} · качество карточки ${lead.q}/100`);
  await choose([{ t: 'Перейти к публикации' }]); dlgClose(); publish(lead);
}
function headline(L, price) { return `${L.dist} · ${beds(L)} · ${L.area} м² · ${L.svc === 'sale' ? money(price) : money(price) + '/мес'}`; }
function postText(L, lead) {
  const d = DIST_EN[L.dist] || L.dist.replace(/\s/g, ''); const metro = L.metro ? ` 🚇 #${String(L.metro).replace(/\s/g, '')}` : '';
  const svc = L.svc === 'sale' ? 'Sale' : 'Rent';
  return `#${d}${metro}\n📍${addrVariants(L).find(v => v.g).t}\n${lead.excl ? '\n❗️#Exclusive\n' : ''}\n🏢 #${L.beds ? L.beds + 'Bed' : 'Studio'} #Apartment for #${svc}\n🏠 ${L.area} sq.m | ${L.floor || '—'}/${L.floors || '—'} Floor\n${L.svc === 'sale' ? '' : `🕐 #${(L.months && L.months[0]) || 12}Month\n`}\n💰 ${lead.price}$${L.svc === 'sale' ? '' : ' + Deposit ' + lead.price + '$\n0% Commission'}\n\n📲 Homes in Georgia · ${S.name}`;
}
async function publish(lead) {
  closePhone(); const L = LB(lead.id);
  dlgOpen('Публикация в канал', L.svc === 'sale' ? '@sale_in_tbilisi' : '@rent_tbilisi_ge', '#032D6A', 'TG', null);
  sys('Голос бренда: коротко, по фактам, без восклицаний и «уникальных предложений». Начинаем с района и сути.');
  const c = await choose(shuffle([{ t: headline(L, lead.price), g: 1 }, { t: `🔥🔥 СУПЕР УНИКАЛЬНОЕ ПРЕДЛОЖЕНИЕ!!! КВАРТИРА МЕЧТЫ В ${L.dist.toUpperCase()} 🔥🔥`, g: 0 }, { t: 'Сдаётся квартира. Звоните, всё расскажу.', g: 0 }]));
  say('Заголовок', c.t, 'me');
  if (!c.g) { sys('Не по стандарту: такие заголовки снижают доверие. Исправлено на формат бренда.'); lead.q = Math.max(5, lead.q - 8); } else lead.q = Math.min(100, lead.q + 4);
  lead.st = 'published'; lead.postedAt = now(); S.stats.posts++; S.dayStats.posts++;
  const pf = lead.price > L.price * 1.15 ? 2.2 : 1;
  lead.clientT = now() + (20 + Math.random() * 30) * (1.6 - lead.q / 100) * pf * (lead.excl ? .8 : 1);
  S.posts.unshift({ id: lead.id, h: headline(L, lead.price), t: now() });
  say('Channel', 'Опубликовано. Ждём откликов.');
  await choose([{ t: 'Посмотреть пост' }]); dlgClose(); openPhone('post:' + lead.id);
}

/* ---------- phone ---------- */
let phoneView = 'home';
function openPhone(view) { if (INT && !view && !S.ring) return; phoneOn = true; $('phone').classList.add('on'); renderPhone(view || (S.ring ? 'ring' : 'home')); beep(900, .04, 'sine', .04); }
function closePhone() { phoneOn = false; $('phone').classList.remove('on'); }
function needAct(l) { return ['new', 'shot', 'registered'].includes(l.st) || (l.st === 'agreed' && !l.fixed); }
function renderPhone(view) {
  phoneView = view; const scr = $('scr'); const top = `<div class="ptop"><span class="num">${fmtT(S.t)}</span><span>Magti 4G · ${Math.round(S.energy)}%</span><button class="pclose" onclick="closePhone()">✕ Закрыть</button></div>`;
  const head = (t, back = 'home') => `<div class="phead"><button class="back" data-v="${back}">‹</button><h3>${esc(t)}</h3></div>`;
  let h = '';
  if (view === 'home') {
    const n = S.leads.filter(needAct).length;
    h = top + `<div class="wm">HOMES<span>IN <svg viewBox="0 0 10 10"><path fill="#E3172D" d="M4 0h2v4h4v2H6v4H4V6H0V4h4z"/></svg> GEORGIA</span></div><div class="apps">
    ${[['crm', 'CRM', '#032D6A', n], ['tg', 'Channel', '#2a9fd6', 0], ['map', 'Map', '#2e9e5b', 0], ['std', 'Standards', '#E3172D', 0], ['me', 'Profile', '#4A5A75', 0], ['set', 'Меню', '#0B1B33', 0]].map(([v, t, c, b]) => `<button class="app" data-v="${v}"><i style="background:${c}">${t[0]}${b ? `<em>${b}</em>` : ''}</i>${t}</button>`).join('')}</div>
    <div class="pbody"><div class="card"><h4>Сегодня</h4><p>Звонков ${S.dayStats.calls} · фото ${S.dayStats.photos} · постов ${S.dayStats.posts} · показов ${S.dayStats.shows} · сделок ${S.dayStats.deals}</p><p>Заработано за день: <b>${money(S.dayStats.earned)}</b></p></div></div>`;
  } else if (view === 'ring') {
    const lead = S.leads.find(l => l.id === S.ring.lead), C = lead.client, L = LB(lead.id);
    h = top + `<div class="pbody" style="text-align:center;padding-top:60px"><div style="width:96px;height:96px;border-radius:50%;background:#c25a7c;color:#fff;display:grid;place-items:center;margin:0 auto;font:900 40px Montserrat">${esc(C.name[0])}</div><h3 style="font:800 22px Montserrat;margin:14px 0 4px">${esc(C.name)}</h3><p>${esc(C.from)} · по объекту ${esc(L.dist)}</p><p class="mut">${esc(headline(L, lead.price))}</p><button class="btn" data-a="answer" style="background:#2e9e5b;font-size:16px;padding:14px 22px">Ответить</button> <button class="btn r" data-a="decline" style="font-size:16px;padding:14px 22px">Отклонить</button></div>`;
  } else if (view === 'crm') {
    const act = S.leads.filter(l => !['won', 'lost'].includes(l.st)).sort((a, b) => (needAct(b) ? 1 : 0) - (needAct(a) ? 1 : 0));
    const done = S.leads.filter(l => ['won', 'lost'].includes(l.st)).slice(-6).reverse();
    const ST = { new: ['новый', ''], agreed: ['съёмка', 'r'], shot: ['снято', ''], registered: ['внесён', ''], published: ['в канале', 'g'], showing: ['показ', 'r'], won: ['сделка', 'g'], lost: ['потерян', ''] };
    h = top + head('CRM · собственники') + `<div class="pbody">${act.length ? '' : '<p class="mut">Новых собственников пока нет. Они приходят из бота, SS.ge и групп в течение дня.</p>'}` + act.map(l => {
      const L = LB(l.id), s = ST[l.st]; const T = TYPES[l.owner.type];
      const btn = [];
      if (l.st === 'new') btn.push(l.callAgain > now() ? `<button class="btn" disabled>Перезвонить после ${fmtT(l.callAgain % 1440)}</button>` : `<button class="btn" data-a="call" data-id="${l.id}">Позвонить</button>`);
      if (l.st === 'agreed' && !l.fixed) btn.push(`<button class="btn r" data-a="fix" data-id="${l.id}">Зафиксировать</button>`);
      if (l.st === 'shot') btn.push(`<button class="btn" data-a="oi" data-id="${l.id}">Owner Information</button>`);
      if (l.st === 'registered') btn.push(`<button class="btn" data-a="pub" data-id="${l.id}">Опубликовать</button>`);
      if (['agreed', 'showing', 'new', 'published'].includes(l.st)) btn.push(`<button class="btn s" data-a="route" data-id="${l.id}">Маршрут</button>`);
      if (l.st === 'published') btn.push(`<button class="btn s" data-v="post:${l.id}">Пост</button>`);
      return `<div class="card"><span class="chip ${s[1]}">${s[0]}</span>${l.hot ? '<span class="chip r">горячий</span>' : ''}${l.excl ? '<span class="chip r">эксклюзив</span>' : ''}${l.fixed ? '<span class="chip g">закреплён</span>' : ''}${L.svc === 'sale' ? '<span class="chip">продажа</span>' : ''}
      <h4>${esc(headline(L, l.price))}</h4><p>${esc(L.street)} · этаж ${L.floor || '—'}/${L.floors || '—'}${L.metro ? ' · м. ' + esc(L.metro) : ''}</p>
      <p>${esc(l.owner.name)} · ${esc(l.owner.phone)} · ${esc(l.src)}${l.typeKnown ? ' · ' + esc(T.n) : ''}</p>
      ${l.st === 'agreed' ? `<p><b>Съёмка ${l.hot ? 'до ' + fmtT(l.deadline % 1440) : 'в ' + fmtT(l.appt % 1440)}</b></p>` : ''}${l.st === 'showing' ? `<p><b>Показ в ${fmtT(l.show % 1440)} · ${esc(l.client.name)}</b></p>` : ''}${l.st === 'published' ? `<p>Качество карточки ${l.q}/100</p>` : ''}
      ${btn.join('')}</div>`;
    }).join('') + (done.length ? '<p class="mut" style="margin-top:14px">Архив</p>' + done.map(l => { const L = LB(l.id); return `<div class="card"><span class="chip ${l.st === 'won' ? 'g' : ''}">${l.st === 'won' ? 'сделка +' + money(l.earned) : 'потерян'}</span><h4>${esc(headline(L, l.price))}</h4>${l.lostWhy ? `<p>${esc(l.lostWhy)}</p>` : ''}</div>`; }).join('') : '') + '</div>';
  } else if (view.startsWith('post:') || view === 'tg') {
    const ids = view === 'tg' ? S.posts.map(p => p.id) : [view.slice(5)];
    h = top + head(view === 'tg' ? 'Rent in Tbilisi · канал' : 'Пост опубликован', view === 'tg' ? 'home' : 'crm') + '<div class="pbody">' + (ids.length ? ids.map(id => { const L = LB(id), lead = S.leads.find(l => l.id === id); if (!L || !lead) return ''; const own = (lead.shots || []).filter(x => x.img).sort((a, b) => b.q - a.q).map(x => x.img), imgs = own.length >= 3 ? own.slice(0, 6) : L.ph ? Array.from({ length: Math.min(L.ph, 6) }, (_, i) => `photos/${L.id}_${i}.jpg`) : []; return `<div class="post">${imgs.length ? `<div class="gal">${imgs.map(s => `<img src="${s}" alt="" loading="lazy">`).join('')}</div>` : `<div style="aspect-ratio:4/3;background:linear-gradient(135deg,#E6ECF7,#c9d6ee);display:grid;place-items:center;color:#032D6A;font:800 14px Montserrat">${lead.shots.length} фото</div>`}<div class="pt"><b>${esc(headline(L, lead.price))}</b>\n\n${esc(postText(L, lead))}</div></div>${L.ph ? '<p class="mut">Фото — реальные снимки объекта с hge.ge.</p>' : ''}`; }).join('') : '<p class="mut">Пока нет публикаций.</p>') + '</div>';
  } else if (view === 'map') {
    h = top + head('Map') + `<div class="pbody" style="padding:6px"><button class="btn" data-a="flight">🌍 Flight · Tbilisi 3D map</button><canvas id="bigmap" width="600" height="760" style="width:100%;border-radius:12px;background:#26313b;touch-action:none"></canvas><p class="mut">Нажмите на точку объекта, метро или места, чтобы проложить маршрут.</p></div>`;
  } else if (view === 'std') {
    h = top + head('Standards HIG') + `<div class="pbody std">${STANDARDS.map(([a, t, p]) => `<div class="card"><span class="chip">${a}</span><h4>${t}</h4><p>${p}</p></div>`).join('')}<p class="mut">Источник: «Книги и стандарты» в MOLECULA.</p></div>`;
  } else if (view === 'me') {
    const [sh, why] = agentShare(true);
    h = top + head('Profile') + `<div class="pbody"><div class="card"><h4>${esc(S.name)}</h4><p>${esc(levelName())}</p><p>Деньги: <b>${money(S.money)}</b> · Репутация ${Math.round(S.rep)}/100</p><p>Сделок: ${S.deals} · эксклюзивов: ${S.excl}</p><p>Следующая сделка: ${Math.round(sh * 100)}% (${esc(why)})</p></div>
    <div class="card"><h4>Лестница</h4><p>Сделки 1–5: 25% · 6–10: 50% (правило 5+5)</p><p>Дальше 50%. 10 подтверждённых эксклюзивов — 70%, 100 — 90%. Уровень ≠ ставка каждой сделки: 70/90 только на эксклюзив.</p></div>
    <div class="card"><h4>Всего</h4><p>Звонков ${S.stats.calls} · фото ${S.stats.photos} · постов ${S.stats.posts} · показов ${S.stats.shows}</p></div>
    <div class="card"><h4>Моя машина</h4><p>HOMES 369 · внедорожник · состояние ${Math.round(MYCAR.hp)}%</p><button class="btn" data-a="tow">Подогнать к себе ($15)</button>${MYCAR.hp < 100 ? `<button class="btn s" data-a="fixcar">Ремонт ($${Math.ceil((100 - MYCAR.hp) * .8)})</button>` : ''}</div></div>`;
  } else if (view === 'set') {
    h = top + head('Меню') + `<div class="pbody"><div class="card"><h4>Игра</h4><button class="btn" data-a="save">Сохранить</button><button class="btn s" data-a="mute">${muted ? 'Unmute' : 'Mute'}</button><button class="btn s" data-a="help">Controls</button></div>
    <div class="card"><h4>Об игре</h4><p>Map: © участники OpenStreetMap (ODbL). Объекты, цены и фото: публичные объявления hge.ge. Собственники, клиенты и телефоны вымышлены.</p></div>
    <div class="card"><h4>Новая игра</h4><p>Прогресс текущей игры будет потерян.</p><button class="btn r" data-a="reset">Начать заново</button></div></div>`;
  }
  scr.innerHTML = h;
  if (view === 'map') drawBigMap();
}
$('scr').addEventListener('click', e => {
  const b = e.target.closest('[data-v],[data-a]'); if (!b) return;
  if (b.dataset.v) return renderPhone(b.dataset.v);
  const a = b.dataset.a, lead = S.leads.find(l => l.id === b.dataset.id);
  if(a==='flight'){closePhone();openFlightMap();}
  if (a === 'call') callOwner(lead);
  if (a === 'fix') { lead.fixed = true; lead.fixedAt = now(); log('Объект зафиксирован в CRM за вами на 90 дней'); renderPhone('crm'); }
  if (a === 'oi') ownerInfo(lead);
  if (a === 'pub') publish(lead);
  if (a === 'route') { const L = LB(lead.id); S.target = { x: L.ex, y: L.ey, label: L.street, id: lead.id }; routeFor = ''; log('Маршрут: ' + L.street); closePhone(); }
  if (a === 'answer') answerClient();
  if (a === 'decline') { const l = S.leads.find(q => q.id === S.ring.lead); l.client = null; l.clientT = now() + 40; S.ring = null; renderPhone('home'); }
  if (a === 'save') saveGame();
  if (a === 'mute') { muted = !muted; renderPhone('set'); }
  if (a === 'help') { closePhone(); modal++; overlay(`<h2>Controls</h2>${ctrlHelp()}<p class="mut">Сесть можно в любую машину (E). Самокаты и каршеринг — поминутно. Метро — красные «M»: быстрые поездки по городу. Маршрут к ближайшей задаче — <kbd>G</kbd>.</p><button class="big" id="go">Ок</button>`); $('go').onclick = () => { closeOverlay(); modal--; }; }
  if (a === 'reset'&&(Lisi.active||Vake.preview)){location.href='./';return;}
  if (a === 'reset') { try { localStorage.removeItem(SAVE_KEY); } catch (e2) { } closePhone(); startScreen(); }
  if (a === 'tow') { if (PL.car === MYCAR) return log('Вы уже в своей машине'); if (S.money < 15) return log('Не хватает денег'); const nr = nearestRoad(PL.x, PL.y, 80); if (!nr) return log('Рядом нет дороги'); S.money -= 15; S.t += 20; MYCAR.x = nr.qx; MYCAR.y = nr.qy; MYCAR.a = Math.atan2(nr.dy, nr.dx); MYCAR.vx = MYCAR.vy = 0; if (!ent.cars.includes(MYCAR)) ent.cars.push(MYCAR); log('Prius подогнали к вам'); renderPhone('me'); }
  if (a === 'fixcar') { const c = Math.ceil((100 - MYCAR.hp) * .8); if (S.money < c) return log('Не хватает денег'); S.money -= c; MYCAR.hp = 100; log('Машина отремонтирована'); renderPhone('me'); }
});
function drawBigMap() {
  const c = $('bigmap'); if (!c) return; const g = c.getContext('2d'), B = W_.bounds;
  const s = Math.min(c.width / MINI.width, c.height / MINI.height); g.fillStyle = '#26313b'; g.fillRect(0, 0, c.width, c.height);
  const ox = (c.width - MINI.width * s) / 2, oy = (c.height - MINI.height * s) / 2; g.drawImage(MINI, ox, oy, MINI.width * s, MINI.height * s);
  const M = (x, y) => [ox + (x - B[0]) * MS * s, oy + (y - B[1]) * MS * s];
  const pts = [];
  for (const m of METRO) { const [x, y] = M(m.x, m.y); g.fillStyle = '#E3172D'; g.font = '900 13px Montserrat'; g.fillText('M', x - 5, y + 5); pts.push([x, y, m.ex, m.ey, 'м. ' + m.n]); }
  for (const k of ['chiti', 'stamba']) { const p = PLACES[k]; const [x, y] = M(p.x, p.y); g.fillStyle = p.col; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#fff'; g.font = '700 11px Montserrat'; g.fillText(p.name, x + 9, y + 4); pts.push([x, y, p.ex, p.ey, p.name]); }
  for (const l of S.leads) { if (['won', 'lost'].includes(l.st)) continue; const L = LB(l.id); const [x, y] = M(L.x, L.y); g.fillStyle = l.st === 'new' ? '#ffd34d' : '#ff5a6a'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke(); pts.push([x, y, L.ex, L.ey, L.street]); }
  const p = PL.car || PL; const [px, py] = M(p.x, p.y); g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py, 6, 0, TAU); g.fill(); g.strokeStyle = '#032D6A'; g.lineWidth = 3; g.stroke();
  if (S.target) { const [tx, ty] = M(S.target.x, S.target.y); g.strokeStyle = '#E3172D'; g.lineWidth = 3; g.beginPath(); g.arc(tx, ty, 10, 0, TAU); g.stroke(); }
  c.onclick = e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * c.width / r.width, y = (e.clientY - r.top) * c.height / r.height; let best = null, bd = 400; for (const q of pts) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; best = q; } } if (best) { S.target = { x: best[2], y: best[3], label: best[4] }; routeFor = ''; log('Маршрут: ' + best[4]); drawBigMap(); } };
}
const STANDARDS = [
  ['Обучение Давида', '10 учебных сделок', 'Сделки 1–5: 25% агенту, 50% наставнику, 25% платформе. Сделки 6–10: 50% агенту, 25% наставнику, 25% платформе.'],
  ['Обучение Давида', 'Завершение сделки', 'Договор → подтверждение получения аренды и депозита собственником → счётчики, акт и ключи → счёт на комиссию → подтверждение её оплаты → полный отчёт в CRM. Подпись и скрин перевода сами по себе не подтверждают оплату.'],
  ['Обучение Давида', 'Подготовка съёмки', 'Осмотр с собственником, открытые шторы, порядок и закрытая крышка унитаза. Съёмка днём при естественном свете: минимум 9 фото и один видео-обход.'],
  ['2.2.5', 'Путь собственника', 'Внесение в базу закрепляет собственника за агентом на 90 дней. Только транзакция даёт вечную фиксацию. Если потом работает другой агент: 50% первичному, 40% вторичному, 10% платформе.'],
  ['2.1.8', 'Закрепление объекта', 'Фиксируйте планы в «Make a Photo from Platform» ДО съёмки, даже если она через неделю. После съёмки — Owner Information.'],
  ['2.2.11', 'Типы собственников', 'Профи — цифры и аналоги. Новичок — дружелюбие и простые шаги. «Вылетевший» — вопросы и тест цены. «Хам» — спокойствие и границы. Неуверенный — взять инициативу и рекомендовать.'],
  ['2.2.10', 'Вопросы', 'Собственнику: кто решает, срок, минимальная цена, коммуналка, обременения, срочность. Клиенту: сколько человек, срок, животные, заселение, оплата.'],
  ['2.5.6', 'Комиссии', 'Аренда: 50% одного месяца платит собственник. Клиент из канала — 0%. Персональный подбор — 50% с клиента по договорённости. Продажа — 3%. Коммерция — 100%.'],
  ['2.5.12', 'Правило 5+5 и лестница', 'Сделки 1–5 — 25%, 6–10 — 50%. Затем 50 → 70 → 90 по подтверждённым эксклюзивам (10 и 100).'],
  ['2.2.8', 'Owner Information', 'Имя, телефон, адрес, условия (цена, срок, депозит, коммуналка), минимум 9 фото интерьера и экстерьера, видео — если есть.'],
  ['2.1.11', 'Главное фото', 'Гостиная, кухня или вид. Не санузел. Порядок: главное, общий вид, спальня, кухня, санузел, балкон, экстерьер и подъезд. Уберите лишнее.'],
  ['2.1.7', 'Адреса', 'Только как в Google Maps, на английском: «23 Shota Rustaveli Avenue».'],
  ['2.2.2', 'Телефон собственника', 'Без «+» и «=», с 995 подряд.'],
  ['2.2.1', 'Эксклюзив', 'Собственник присылает подтверждение по шаблону: адрес, кадастровый код, право работать эксклюзивно, разрешение на фото и видео, просьба снять другие объявления.'],
  ['1.2.2', 'Голос бренда', 'Коротко, по фактам, без восклицаний. Начинаем с района и сути: «Vake · 2 спальни · 78 м² · $850/мес».'],
  ['2.5.7', 'Ответственность', 'Не обещать за собственника или поставщика. Фиксировать, что обещал агент, кто уточняет и что подписано.']
];

/* ---------- player update ---------- */
let interactT = 0;
function nearestInteract() {
  if(S.campaign&&S.campaign.phase==='brief'&&!PL.car){const c=campaignPlace();if(hyp(PL.x-c.x,PL.y-c.y)<5)return [0,'Давид · начать обучение',()=>campaignBrief()];}
  const p = PL; const out = [];
  if (!p.car && S.party && S.party.phase === 'drive' && hyp(p.x - S.party.ex, p.y - S.party.ey) < 6) return [0, 'Joys · войти на корпоратив', () => corpEnter()];
  if (!p.car) {
    for (const c of ent.cars) {
      if (c.rival || c.chase) continue; const d = hyp(c.x - p.x, c.y - p.y); if (d > c.l * .5 + 2.4) continue;
      const lab = c === MYCAR ? 'Enter HOMES 369' : c.kind === 'scooter' ? `${SCOOT[c.brand || 0]} scooter · ${usd(RENT.scooter.start)} + ${usd(RENT.scooter.min)}/min · battery ${c.bat}%` : c.share ? `Car share · ${usd(RENT.share.start)} + ${usd(RENT.share.min)}/min` : c.ai ? 'Ask to drive' : 'Enter car';
      out.push([c === MYCAR && d < c.l * .5 + 1.6 ? -.1 : Math.max(.05, d - c.l * .5), lab, () => enterCar(c)]);
    }
    const place=Vake.action();if(place)out.push(place);
    const ch = PLACES.chiti; if (hyp(ch.ex - p.x, ch.ey - p.y) < 4) out.push([0, 'Chiti Café', () => cafe()]);
    const sb = PLACES.stamba; if (hyp(sb.ex - p.x, sb.ey - p.y) < 4) out.push([0, 'Homes in Georgia Office (Stamba)', () => office()]);
    for (const m of METRO) if (hyp(m.ex - p.x, m.ey - p.y) < 4) out.push([0, 'Metro · «' + m.n + '»', () => metro(m)]);
    for (const lead of S.leads) {
      const L = LB(lead.id); const d = hyp(L.ex - p.x, L.ey - p.y); if (d > 4) continue;
      if (lead.st === 'agreed' && (now() >= lead.appt - 15 || lead.hot)) out.push([0, 'Enter apartment · ' + lead.owner.name, () => enterInterior(lead)]);
      else if (lead.st === 'agreed') out.push([0, `Wait for owner until ${fmtT(lead.appt % 1440)}`, () => { S.t = Math.max(S.t, lead.appt - 15 - (S.day - 1) * 1440); log('Вы подождали у подъезда'); }]);
      if (lead.st === 'showing') out.push([0, now() >= lead.show - (S.demo ? 0 : 10) ? `Start showing · ${lead.client.name}` : `Wait for client until ${fmtT(lead.show % 1440)}`, () => { if (now() < lead.show - (S.demo ? 0 : 10)) { S.t = Math.max(S.t, lead.show - (S.demo ? 0 : 10) - (S.day - 1) * 1440); log('Вы подождали клиента'); } else doShowing(lead); }]);
    }
  } else out.push([0, PL.car.kind === 'scooter' ? 'Return scooter' : PL.car.share ? 'Return car' : 'Exit car', () => exitCar()]);
  out.sort((a, b) => a[0] - b[0]); return out[0];
}
const SCOOT = ['JET', 'JET', 'Yandex'];
const RENT = { scooter: { start: .5, min: .04 }, share: { start: 1, min: .12 } };
function enterCar(c) {
  const plan = c.kind === 'scooter' ? RENT.scooter : c.share ? RENT.share : null;
  if (plan) {
    if (c.kind === 'scooter' && c.bat < 5) return log('Scooter battery empty. Find another scooter.');
    if (S.money < plan.start + 1) return log('Insufficient funds for rental');
    S.money -= plan.start; c.rent = { t: S.t, plan }; c.keep = true;
    PL.car = c; PL.x = c.x; PL.y = c.y; PL.a = c.a; c.driver = true; c.v = 0; c.vx = c.vy = 0; beep(880, .08, 'sine', .05); setTimeout(() => beep(1320, .08, 'sine', .05), 90);
    log(c.kind === 'scooter' ? `Scooter unlocked · ${usd(plan.start)} start` : `Car unlocked · ${usd(plan.start)} start`);
    return;
  }
  if (c !== MYCAR) {
    if (c.ai) { const d = mkPed(c.x + Math.cos(c.a + 1.57) * 1.6, c.y + Math.sin(c.a + 1.57) * 1.6); d.st = 'flee'; d.t = 4; ent.peds.push(d); }
    c.ai = null; c.keep = true; c.stolen = true;
  }
  PL.car = c; PL.x = c.x; PL.y = c.y; PL.a = c.a; c.driver = true; c.v = 0; c.vx = c.vy = 0; beep(140, .15, 'sawtooth', .05);
}
function endRent(c) {
  if (!c.rent) return; const mins = Math.max(1, Math.round(S.t - c.rent.t)); const cost = Math.round((mins * c.rent.plan.min) * 100) / 100;
  S.money -= cost; log(`Rental ended · ${mins} мин · ${usd(cost)}`); c.rent = null; c.keep = false;
}
function exitCar() {
  const c = PL.car; if (Math.abs(c.v) > (c.kind === 'scooter' ? 3 : 4)) return log('Stop first');
  PL.car = null; c.driver = false; c.vx = c.vy = 0; c.v = 0; endRent(c);
  let ex = c.x + Math.cos(c.a - 1.57) * 1.7, ey = c.y + Math.sin(c.a - 1.57) * 1.7; if (collide(ex, ey, .35, false)) { ex = c.x + Math.cos(c.a + 1.57) * 1.7; ey = c.y + Math.sin(c.a + 1.57) * 1.7; }
  PL.x = ex; PL.y = ey;
}
async function cafe() {
  if (S.t < 10 * 60 || S.t > 21 * 60) return log('Chiti работает с 10:00 до 21:00');
  dlgOpen('Chiti Café', 'ул. Такаишвили · кофе и завтраки', '#2e9e5b', 'C', null);
  say('Бариста', 'Гамарджоба! Что будете?');
  const c = await choose([{ t: 'Флэт уайт — $3 (+40 энергии)', e: 40, p: 3 }, { t: 'Хачапури и кофе — $9 (+75 энергии)', e: 75, p: 9 }, { t: 'Сесть за столик и обзванивать собственников (+10 к доверию в звонках)', call: 1 }, { t: 'Save game и выйти', save: 1 }]);
  dlgClose();
  if (c.e) { if (S.money < c.p) return log('Не хватает денег'); S.money -= c.p; S.energy = clamp(S.energy + c.e, 0, 100); S.t += 10; log('Энергия восстановлена'); beep(700, .08, 'sine', .05); }
  if (c.call) openPhone('crm');
  if (c.save) saveGame();
}
async function office() {
  dlgOpen('Homes in Georgia Office', 'Stamba, 14 Kostava Street', '#032D6A', 'H', null);
  say('Наставник', `${S.name}, как день? Помни: процент — это объём ответственности, а не награда.`);
  const c = await choose([{ t: 'Закончить день (до 09:00)', end: 1 }, { t: 'Открыть стандарты', std: 1 }, { t: 'Save game', save: 1 }, { t: 'Уйти' }]);
  dlgClose();
  if (c.end) endDay(); if (c.std) openPhone('std'); if (c.save) saveGame();
}
function metro(m) {
  modal++;
  overlay(`<h2>Metro · «${esc(m.n)}»</h2><p class="mut">Fare $0.30 · 15 minutes. The car stays here. Retrieve it from your profile.</p><div>${METRO.filter(q => q.n !== m.n).map((q, i) => `<button class="btn" data-i="${METRO.indexOf(q)}">${esc(q.n)}</button>`).join('')}</div><button class="big" id="go" style="background:#4A5A75">Cancel</button>`);
  $('ovbox').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const q = METRO[+b.dataset.i]; if(S.money<.3)return toast("Insufficient funds");if(S.target?.vake)S.target=null; S.money -= .3; S.t += 15; PL.x = q.ex; PL.y = q.ey; cam.x = q.ex; cam.y = q.ey; ent.cars = ent.cars.filter(c => !c.ai); ent.peds = []; closeOverlay(); modal--; $('ovbox').onclick = null; toast('Metro · ' + q.n); };
  $('go').onclick = () => { closeOverlay(); modal--; $('ovbox').onclick = null; };
}
function endDay() {
  const d = S.dayStats; modal++;
  overlay(`<h2>Итоги дня ${S.day}</h2><p>Звонков: ${d.calls} · фото: ${d.photos} · постов: ${d.posts} · показов: ${d.shows} · сделок: ${d.deals}</p><p style="font:900 30px Montserrat;color:#2e9e5b" class="num">${money(d.earned)}</p><p class="mut">Ошибка — сигнал для обучения, а не повод для наказания. Завтра новые собственники.</p><button class="big" id="go">Новый день</button>`);
  $('go').onclick = () => {
    closeOverlay(); modal--; S.day++; S.t = 9 * 60; S.energy = 100; S.wanted = 0; S.dayStats = { calls: 0, photos: 0, posts: 0, shows: 0, deals: 0, earned: 0 }; S.nextLead = now() + 5;
    for (const l of S.leads) { if (l.st === 'agreed' && !l.hot) { l.st = 'new'; } if (l.st === 'showing') { l.st = 'published'; l.client = null; l.clientT = now() + 30; } }
    ent.cars = ent.cars.filter(c => !c.chase); saveGame(true); toast(`Day ${S.day}`, '09:00 · Tbilisi');
  };
}
function addWanted() { /* полиции в игре нет */ }
function onCrash(imp, other) {
  if (!PL.car) return;
  if (PL.car.kind === 'scooter') { if (imp > 3.5) { const c = PL.car; c.v = 0; c.vx = c.vy = 0; PL.car = null; c.driver = false; endRent(c); PL.x = c.x - Math.cos(c.a) * .8; PL.y = c.y - Math.sin(c.a) * .8; S.energy = clamp(S.energy - 12, 0, 100); noise(.15, .3); toast('Падение с самоката', 'Энергия −12. Аккуратнее на тротуарах'); } return; }
  PL.car.hp = clamp(PL.car.hp - imp * .9, 0, 100);
  if (other && other.ai && imp > 6) { S.rep = clamp(S.rep - 1, 0, 100); }
  noise(.12, clamp(imp / 20, .05, .4));
}
function updPlayer(dt) {
  const p = PL;
  let mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + touch.x;
  let my = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + touch.y;
  if (p.car) {
    const c = p.car; const fx = Math.cos(c.a), fy = Math.sin(c.a);
    let vf = c.vx * fx + c.vy * fy, vs = -c.vx * fy + c.vy * fx;
    const thr = clamp(-(touch.gas || touch.brk ? my - touch.y : my) + touch.gas - touch.brk, -1, 1), steer = clamp(mx, -1, 1), hb = keys[' '];
    if (c.kind === 'scooter') { updScooter(c, thr, steer, hb, dt); return finishPlayer(); }
    const dead = c.hp <= 0;
    if (!dead) {
      if (thr > 0) vf += (vf < 0 ? 16 : 8.5 * (1 - vf / 24)) * thr * dt;
      else if (thr < 0) vf += (vf > .5 ? -18 : -6 * (1 + vf / 9)) * -thr * dt;
    }
    vf -= vf * (thr === 0 ? .55 : .12) * dt; if (thr === 0 && Math.abs(vf) < .3) vf = 0;
    if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 7 * dt);
    c.st = lerp(c.st || 0, steer, Math.min(1, dt * (steer ? 7 : 10))); const turn = c.st * 2.1 * clamp(vf / 5, -1, 1) * (1 - Math.min(.5, Math.abs(vf) / 45));
    c.a += turn * dt;
    vs *= Math.exp(-dt * (hb ? 1.6 : 16));
    const nfx = Math.cos(c.a), nfy = Math.sin(c.a);
    c.vx = nfx * vf - nfy * vs; c.vy = nfy * vf + nfx * vs; c.v = vf; c.brake = thr < 0 && vf > 0 ? 1 : 0;
    c.x += c.vx * dt; c.y += c.vy * dt;
    const imp = carWorldCollide(c, false);
    if (imp > 6) onCrash(imp * .7, null);
    p.x = c.x; p.y = c.y;
    // pedestrians
    for (const q of ent.peds.concat(npcs)) {
      if (q.st === 'down') continue; const d = hyp(q.x - c.x, q.y - c.y);
      if (d < c.l * .45 && Math.abs(vf) > 3) { q.st = 'down'; q.t = 5; q.npc = false; S.rep = clamp(S.rep - 3, 0, 100); noise(.1, .2); }
    }
    if (pressed.h) beep(410, .35, 'square', .07);
    if (eng && AC) { eng.g.gain.value = muted ? 0 : .025 + Math.min(.03, Math.abs(vf) / 900); eng.o.frequency.value = 38 + Math.abs(vf) * 3.2 + (thr > 0 ? 8 : 0); }
  } else {
    if (eng) eng.g.gain.value = 0;
    if (window.FP && FP.on) [mx, my] = FP.foot(mx, my, dt);
    const m = hyp(mx, my); if (m > 1) { mx /= m; my /= m; }
    const sp = (keys.shift || touch.run ? 7 : 4.3) * (S.energy < 15 ? .6 : 1);
    if (m > .1) { p.a = Math.atan2(my, mx); p.ph += dt * sp * 2.6; }
    p.x += mx * sp * dt; p.y += my * sp * dt;
    const r = collide(p.x, p.y, .35, false); if (r) { p.x += r[0]; p.y += r[1]; }
    for (const c of ent.cars) { const d = hyp(c.x - p.x, c.y - p.y), md = c.w * .5 + .4; if (d < md + c.l * .3 && d > 1e-3) { const lx = (p.x - c.x) * Math.cos(c.a) + (p.y - c.y) * Math.sin(c.a), ly = -(p.x - c.x) * Math.sin(c.a) + (p.y - c.y) * Math.cos(c.a); if (Math.abs(lx) < c.l / 2 + .35 && Math.abs(ly) < c.w / 2 + .35) { const px = (c.l / 2 + .35) - Math.abs(lx), py = (c.w / 2 + .35) - Math.abs(ly); let nlx = lx, nly = ly; if (px < py) nlx = Math.sign(lx) * (c.l / 2 + .36); else nly = Math.sign(ly) * (c.w / 2 + .36); p.x = c.x + nlx * Math.cos(c.a) - nly * Math.sin(c.a); p.y = c.y + nlx * Math.sin(c.a) + nly * Math.cos(c.a); if (c.v > 5) { S.energy = clamp(S.energy - 5, 0, 100); } } } }
    // exterior shot at a lead entrance
    if (pressed[' '] || pressed.f) {
      const lead = S.leads.find(l => l.st === 'agreed' && hyp(LB(l.id).ex - p.x, LB(l.id).ey - p.y) < 14);
      if (lead) { const day = S.t > 8 * 60 && S.t < 19 * 60; const q = day ? 72 + Math.round(Math.random() * 15) : 38; lead.shots = lead.shots.filter(s => s.k !== 'ext'); lead.shots.push({ n: 'Экстерьер и подъезд', k: 'ext', q, img: window.FP && FP.snap ? FP.snap() : null }); S.stats.photos++; S.dayStats.photos++; noise(.08, .25); $('shot').style.transition = 'none'; $('shot').style.opacity = .8; requestAnimationFrame(() => { $('shot').style.transition = 'opacity .35s'; $('shot').style.opacity = 0; }); log(`Фото: экстерьер и подъезд · ${q}/100${day ? '' : ' — темно, лучше снимать днём'}`); }
      else if (pressed.f) log('Фото экстерьера — у подъезда объекта на съёмке');
    }
  }
  finishPlayer();
}
function finishPlayer() {
  const it = nearestInteract();
  hint(it ? `<kbd>E</kbd>${esc(it[1])}` : '');
  if (pressed.e && it) it[2]();
}
function updScooter(c, thr, steer, hb, dt) {
  const p = PL; const vmax = 7.5 * (c.bat > 0 ? 1 : .25); // ~27 km/h
  let v = c.v;
  if (thr > 0 && c.bat > 0) v += 3.6 * thr * (1 - v / vmax) * dt;
  else if (thr < 0) v -= (v > .2 ? 7 : 1.2) * -thr * dt;
  v -= v * (thr === 0 ? .35 : .05) * dt; if (hb) v -= Math.sign(v) * Math.min(Math.abs(v), 6 * dt);
  v = clamp(v, -1.2, vmax); if (thr === 0 && Math.abs(v) < .15) v = 0;
  c.st = lerp(c.st || 0, steer, Math.min(1, dt * 7)); c.a += steer * 2.8 * clamp(Math.abs(v) / 2, 0, 1) * Math.sign(v || 1) * dt;
  c.vx = Math.cos(c.a) * v; c.vy = Math.sin(c.a) * v; c.v = v; c.brake = thr < 0 ? 1 : 0;
  c.x += c.vx * dt; c.y += c.vy * dt;
  c.dist = (c.dist || 0) + Math.abs(v) * dt; if (c.dist > 60) { c.dist = 0; c.bat = Math.max(0, c.bat - 1); if (c.bat === 10) log('Заряд самоката 10%'); }
  const imp = carWorldCollide(c, false); if (imp > 3.5) onCrash(imp, null);
  if (!PL.car) return;
  p.x = c.x; p.y = c.y; p.a = c.a; p.ph = 0;
  for (const q of ent.peds.concat(npcs)) { if (q.st === 'down') continue; const d = hyp(q.x - c.x, q.y - c.y); if (d < .8 && Math.abs(v) > 2) { q.st = 'flee'; q.t = 3; c.v *= .4; S.rep = clamp(S.rep - 1, 0, 100); beep(600, .1, 'square', .04); if (!S.tips.scoot) { S.tips.scoot = 1; log('Пешеходы на тротуаре важнее — сбавьте Coming soonсть'); } } }
  if (pressed.h) { beep(1800, .05, 'sine', .05); setTimeout(() => beep(1800, .05, 'sine', .05), 90); }
  if (eng) eng.g.gain.value = 0;
}
const driving = () => PL.car && PL.car.kind !== 'scooter';
function spawnRentals(px, py) {
  const near = ent.cars.filter(c => (c.kind === 'scooter' || c.share) && !c.driver && hyp(c.x - px, c.y - py) < 300);
  ent.cars = ent.cars.filter(c => !((c.kind === 'scooter' || c.share) && !c.driver && !c.rent && hyp(c.x - px, c.y - py) > 450));
  const sc = near.filter(c => c.kind === 'scooter').length, sh = near.length - sc;
  const many = globalThis.FP?.mobile ? 9 : 16; if (sc < many || sh < 3) spawnAround(px, py, 1, node => {
    const e = G.adj[node][0]; if (!e) return; const r = W_.roads[e.r]; if (r.c >= 4) return;
    const dx = G.x[e.to] - G.x[node], dy = G.y[e.to] - G.y[node], L = hyp(dx, dy) || 1, t = Math.random() * .6 + .2;
    const scoot = sc < many && (sh >= 3 || Math.random() < .75), side = Math.random() < .5 ? 1 : -1, ux = dx / L, uy = dy / L, ave = onAve({ from: node, to: e.to, r: e.r });
    const at = (k, off) => { const x = G.x[node] + dx * t + ux * k, y = G.y[node] + dy * t + uy * k; if (ave) { const q = Avenue.pos(x, side * (off + Avenue.width(x))); return [q.x, q.y]; } return [x - uy * off * side, y + ux * off * side]; };
    if (!scoot) { // a rented car stands at the kerb on the carriageway, and only where the lane beside it stays free
      const lane = laneOff({ r: e.r }), off = r.w / 2 - 1.1, s = r.ow ? side : 1; if (ave || L < 14 || off - lane < 2.3 || r.br) return; const x = G.x[node] + dx * t - uy * off * s, y = G.y[node] + dy * t + ux * off * s;
      if (collide(x, y, 1.2, false) || (Walkers.zebras || []).some(z => hyp(z.x - x, z.y - y) < 10) || ent.cars.some(o => hyp(o.x - x, o.y - y) < 7) || Vake.around(x, y, 12).some(q => q.k === 'bus')) return;
      const c = mkCar(x, y, Math.atan2(dy, dx), 'sedan', '#13a3a8'); c.share = true; c.driver = false; ent.cars.push(c); return;
    }
    if (L < 5 || r.br) return; const n = 1 + Math.floor(Math.random() * 3); // small groups on the pavement, handlebars to the street, brands mixed
    for (let k = 0; k < n; k++) {
      const [x, y] = at(k * .78, ave ? 16.4 : r.w / 2 + .95); if (collide(x, y, .75, false) || Walkers.onRoad(x, y, -.5) || (Walkers.zebras || []).some(z => hyp(z.x - x, z.y - y) < z.half + 3) || ent.cars.some(o => o.kind === 'scooter' ? hyp(o.x - x, o.y - y) < .6 : hyp(o.x - x, o.y - y) < 4)) break;
      ent.cars.push(mkCar(x, y, Math.atan2(uy, ux) - side * (1.2 + Math.random() * .14), 'scooter'));
    }
  });
}
function updPolice() { S.wanted = 0; }

/* ---------- route ---------- */
function updRoute(dt) {
  routeT -= dt; if (!S.target) { routePath = null; return; }
  const p = PL.car || PL; const key = S.target.x + ',' + S.target.y;
  if (hyp(S.target.x - p.x, S.target.y - p.y) < 8) { routePath = null; return; }
  if (key !== routeFor || routeT <= 0) { routeFor = key; routeT = 2.5; routePath = astar(nearestNode(p.x, p.y, !!driving()), (S.target.liveId||S.target.tour) && driving()?Live.accessNode(S.target.x,S.target.y):nearestNode(S.target.x, S.target.y, false), !!driving()) || astar(nearestNode(p.x, p.y, false), nearestNode(S.target.x, S.target.y, false), false); }
}
function drawRoute() {
  if (!routePath || !S.target) return; const p = PL.car || PL;
  cx.strokeStyle = 'rgba(227,23,45,.7)'; cx.lineWidth = Math.max(3, cam.z * 1.1); cx.lineJoin = cx.lineCap = 'round'; cx.setLineDash([cam.z * 2, cam.z * 2]);
  cx.beginPath(); let [a, b] = w2s(p.x, p.y); cx.moveTo(a, b);
  for (let i = routePath.length - 2; i >= 0; i -= 2) { [a, b] = w2s(routePath[i], routePath[i + 1]); cx.lineTo(a, b); }
  [a, b] = w2s(S.target.x, S.target.y); cx.lineTo(a, b); cx.stroke(); cx.setLineDash([]);
}

/* ---------- markers ---------- */
addEventListener('cityfeed',()=>{
  if(!S.target?.liveId||!PL)return;
  S.target=Live.destination(Live.mapped.find(p=>p.id===S.target.liveId));
  if(!S.target)toast('Объект больше недоступен на карте');
});
function markerList() {
  const m = [];
  if(S.target?.vake)m.push({...S.target,lab:S.target.label,col:"#039e83",icon:"V",big:1});
  if(S.target?.liveId)m.push({...S.target,lab:S.target.label,col:'#18ac8b',icon:'$',big:1});
  if(Lisi.house&&!Lisi.auto)m.push({x:Lisi.origin[0]-21,y:Lisi.origin[1]+7,lab:'Permtserta 111/1',col:'#e3172d',icon:'Л',small:1});
  if(S.campaign&&S.campaign.phase==='brief'){const c=campaignPlace();m.push({x:c.x,y:c.y,col:'#e8b765',lab:'Давид · наставник',icon:'Д',big:1});}
  if (S.party && S.party.phase === 'drive') m.push({ x: S.party.ex, y: S.party.ey, col: '#b267e6', lab: 'Joys · 15 December · 18:00', icon: 'J', big: 1 });
  for (const k of ['chiti', 'stamba']) { const p = PLACES[k]; m.push({ x: p.ex, y: p.ey, col: p.col, lab: p.name, icon: k === 'chiti' ? 'C' : 'H' }); }
  for (const q of METRO) m.push({ x: q.ex, y: q.ey, col: '#E3172D', lab: 'Metro · ' + q.n, icon: 'M', small: 1 });
  for (const lead of S.leads) {
    const L = LB(lead.id);
    if (lead.st === 'agreed') m.push({ x: L.ex, y: L.ey, col: '#E3172D', lab: lead.hot ? 'Urgent shoot' : `Shoot ${fmtT(lead.appt % 1440)}`, icon: '◉', big: 1 });
    else if (lead.st === 'showing') m.push({ x: L.ex, y: L.ey, col: '#d8a21c', lab: `Showing ${fmtT(lead.show % 1440)}`, icon: '★', big: 1 });
    else if (lead.st === 'new' || lead.st === 'published') m.push({ x: L.ex, y: L.ey, col: lead.st === 'new' ? '#ffd34d' : '#2a9fd6', lab: lead.st === 'new' ? 'New owner' : 'Published', icon: '$', small: 1 });
  }
  return m;
}
function drawMarkersGround(ms) {
  const t = performance.now() / 1000;
  for (const m of ms) {
    if (m.small && cam.z < 2.5) continue;
    const [x, y] = w2s(m.x, m.y); if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
    const r = (m.big ? 2.6 : 1.6) * cam.z * (1 + Math.sin(t * 3) * .06);
    cx.fillStyle = m.col + '55'; cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.fill(); cx.strokeStyle = m.col; cx.lineWidth = 2; cx.stroke();
  }
}
function drawMarkersTop(ms) {
  const t = performance.now() / 1000;
  for (const m of ms) {
    if (m.small && cam.z < 2.5) continue;
    const [x, y0] = w2s(m.x, m.y); if (x < -60 || y0 < -60 || x > W + 60 || y0 > H + 60) continue;
    const y = y0 - 26 - Math.sin(t * 3) * 4;
    cx.fillStyle = m.col; cx.beginPath(); cx.moveTo(x, y + 14); cx.lineTo(x - 9, y); cx.arc(x, y - 2, 10, Math.PI * .85, Math.PI * .15); cx.closePath(); cx.fill();
    cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.stroke(); cx.fillStyle = '#fff'; cx.font = '900 12px Montserrat'; cx.textAlign = 'center'; cx.fillText(m.icon, x, y + 2);
    if (cam.z > 3 && hyp(m.x - PL.x, m.y - PL.y) < 70) { cx.font = '800 12px Montserrat'; cx.lineWidth = 3; cx.strokeStyle = 'rgba(0,0,0,.7)'; cx.strokeText(m.lab, x, y - 16); cx.fillText(m.lab, x, y - 16); }
    cx.textAlign = 'left';
  }
  // off-screen arrow to target
  if (S.target) {
    const [x, y] = w2s(S.target.x, S.target.y); if (x < 20 || y < 20 || x > W - 20 || y > H - 20) {
      const a = Math.atan2(y - H / 2, x - W / 2), R = Math.min(W, H) / 2 - 40; const ax = W / 2 + Math.cos(a) * R, ay = H / 2 + Math.sin(a) * R;
      cx.save(); cx.translate(ax, ay); cx.rotate(a); cx.fillStyle = '#E3172D'; cx.beginPath(); cx.moveTo(16, 0); cx.lineTo(-10, -11); cx.lineTo(-5, 0); cx.lineTo(-10, 11); cx.closePath(); cx.fill(); cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.stroke(); cx.restore();
      const p = PL.car || PL; cx.fillStyle = '#fff'; cx.font = '800 12px Montserrat'; cx.textAlign = 'center'; cx.fillText(Math.round(hyp(S.target.x - p.x, S.target.y - p.y)) + ' м', ax - Math.cos(a) * 26, ay - Math.sin(a) * 26 + 4); cx.textAlign = 'left';
    }
  }
}
function drawMini() {
  const c = $('mini'), g = c.getContext('2d'), Wm = c.width, B = W_.bounds, p = PL.car || PL;
  const sc = PL.car ? 1.6 : 2.4;
  g.save(); g.clearRect(0, 0, Wm, Wm); g.beginPath(); g.arc(Wm / 2, Wm / 2, Wm / 2, 0, TAU); g.clip(); g.fillStyle = '#26313b'; g.fillRect(0, 0, Wm, Wm);
  g.translate(Wm / 2, Wm / 2); g.scale(sc, sc); g.translate(-(p.x - B[0]) * MS, -(p.y - B[1]) * MS);
  g.drawImage(MINI, 0, 0);
  for(const a of Vake.around(p.x,p.y,Math.min(420,Wm/(2*sc*MS)))){
    if(!['bus','light','food'].includes(a.k))continue;
    const x=(a.ex-B[0])*MS,y=(a.ey-B[1])*MS;
    g.fillStyle=a.k==='bus'?'#439eff':a.k==='food'?'#f6ad55':({green:'#10db90',amber:'#ffcb43',red:'#ff375a'})[Vake.phase(a)];
    g.fillRect(x-2/sc,y-2/sc,4/sc,4/sc);
  }
  g.fillStyle='#36dec1';
  if(StreetListings.enabled)for(const q of Live.mapped)if(Math.abs(q.x-p.x)<600&&Math.abs(q.y-p.y)<600){
    g.beginPath();g.arc((q.x-B[0])*MS,(q.y-B[1])*MS,3.5/sc,0,TAU);g.fill();
  }
  if (routePath) { g.strokeStyle = '#E3172D'; g.lineWidth = 3 / sc; g.beginPath(); g.moveTo((p.x - B[0]) * MS, (p.y - B[1]) * MS); for (let i = routePath.length - 2; i >= 0; i -= 2) g.lineTo((routePath[i] - B[0]) * MS, (routePath[i + 1] - B[1]) * MS); g.stroke(); }
  for (const m of markerList()) { g.fillStyle = m.col; g.beginPath(); g.arc((m.x - B[0]) * MS, (m.y - B[1]) * MS, (m.big ? 5 : 3.2) / sc * 1.4, 0, TAU); g.fill(); }
  for (const cc of ent.cars) if (cc.chase) { g.fillStyle = (performance.now() / 200 | 0) % 2 ? '#ff3030' : '#3060ff'; g.beginPath(); g.arc((cc.x - B[0]) * MS, (cc.y - B[1]) * MS, 3.5 / sc * 1.4, 0, TAU); g.fill(); }
  if (MYCAR && PL.car !== MYCAR) { g.fillStyle = '#fff'; g.fillRect((MYCAR.x - B[0]) * MS - 2, (MYCAR.y - B[1]) * MS - 2, 4, 4); }
  g.restore();
  g.save(); g.translate(Wm / 2, Wm / 2); g.rotate(PL.car ? PL.car.a : PL.a); g.fillStyle = '#fff'; g.strokeStyle = '#032D6A'; g.lineWidth = 2; g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, -7); g.lineTo(-3, 0); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
  g.fillStyle = '#fff'; g.font = '900 20px Montserrat'; g.textAlign = 'center'; g.fillText('N', Wm / 2, 26); g.textAlign = 'left';
}

/* ---------- main loop ---------- */
let streetT = 0, lastStreet = '';
function updStreet(dt, p) {
  streetT -= dt; if (streetT <= 0) { streetT = .5; const r = nearestRoad(p.x, p.y, 30); const nm = r ? (r.r.en || r.r.ru) : ''; const d = districtAt(p.x, p.y); const s = `${esc(nm)}${PL.car ? `<small>${esc(d)} · ${Math.round(Math.abs(PL.car.v) * 3.6)} km/h${PL.car.kind === 'scooter' ? ' · battery ' + PL.car.bat + '%' + (PL.car.rent ? ' · ' + usd(PL.car.rent.plan.start + Math.max(1, Math.round(S.t - PL.car.rent.t)) * PL.car.rent.plan.min) : '') : PL.car.share ? ' · car share ' + usd(PL.car.rent.plan.start + Math.max(1, Math.round(S.t - PL.car.rent.t)) * PL.car.rent.plan.min) : PL.car.hp < 100 ? ' · car ' + Math.round(PL.car.hp) + '%' : ''}</small>` : `<small>${esc(d)}</small>`}`; if (s !== lastStreet) { $('street').innerHTML = s; lastStreet = s; } }
}
function districtAt(x, y) { if(Lisi.path&&hyp(x-Lisi.origin[0],y-Lisi.origin[1])<1700)return 'Lisi'; let best = null, bd = 1e12; for (const l of LST) { const d = (l.x - x) ** 2 + (l.y - y) ** 2; if (d < bd && l.dist) { bd = d; best = l.dist; } } return best || ''; }
function loop(t) {
  const dt = Math.min(.05, (t - lastT) / 1000 || .016); lastT = t;
  if (!PL || $('flightPanel') || $('atlas')) { requestAnimationFrame(loop); return; }
  touchMode();
  if(Lisi.active){const busy=modal||phoneOn||dlgState.on||INT;$('lisiBar').style.display=busy?'none':'flex';$('westTrips').style.display=busy?'none':'block';}
  FlatTours.update();
  if(!INT?.tour){
  campaignTick(dt);
  partyStoryTick();
  }
  if(window.JoysMusic)JoysMusic.sync();
  // The pool mini-game has its own canvas and animation loop; keep the paused city frame.
  if (modal && ($('pool') || $('partyArcade'))) { requestAnimationFrame(loop); return; }
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if(INT?.tour)updInterior(dt);
  else if (!modal) {
    // time & needs
    S.t += dt * .5;
    S.energy = clamp(S.energy - (S.demo || S.party ? 0 : dt * .5 / 7), 0, 100);
    if (S.t > 26 * 60) endDayForced();
    if (PARTY_ROOM) updPartyRoom(dt);
    else if (INT) updInterior(dt);
    else {
      Vake.tick(dt);if(!Lisi.tick(dt))updPlayer(dt);
      if(!Lisi.auto){spawnTraffic(PL.x, PL.y); despawn(PL.x, PL.y); spawnRentals(PL.x, PL.y);}
      for (const c of ent.cars) { if (c === PL.car) continue; if (c.ai || c.chase) updateAICar(c, dt); else if (!c.rival) { c.vx *= Math.exp(-dt * 2); c.vy *= Math.exp(-dt * 2); c.x += c.vx * dt; c.y += c.vy * dt; c.v = 0; if (hyp(c.vx, c.vy) > .3) carWorldCollide(c, false); } }
      ent.cars = ent.cars.filter(c => !(c.ai && (c.ai.gone || c.ai.dead && hyp(c.x - PL.x, c.y - PL.y) > 60)));
      updRival(dt);
      carCarCollide(dt);
      if (typeof Walkers !== 'undefined') Walkers.ride(dt, PL.x, PL.y); for (const p of ent.peds) updatePed(p, dt); for (const p of npcs) { p.face = PL; updatePed(p, dt); }
      updPolice(dt); updRoute(dt);
      // rival race: arrive first
      for (const lead of S.leads) if (lead.st === 'agreed' && lead.hot && rival && rival.rival.lead === lead.id) { const L = LB(lead.id); if (hyp(L.ex - PL.x, L.ey - PL.y) < 10) { ent.cars = ent.cars.filter(c => c !== rival); rival = null; toast('Вы первые!', 'Конкурент разворачивается'); S.rep = clamp(S.rep + 2, 0, 100); } }
    }
    updAppointments();
    if (S.ring) { S.ring.t += dt; if (S.ring.t % 1.6 < dt) { beep(1320, .12, 'sine', .06); setTimeout(() => beep(1100, .12, 'sine', .06), 150); } if (S.ring.t > 25) { const l = S.leads.find(q => q.id === S.ring.lead); if (l) { l.client = null; l.clientT = now() + 30; } S.ring = null; log('Пропущенный звонок от клиента'); } }
  }
  if (phoneOn && phoneView === 'ring' && !S.ring) renderPhone('home');
  if (!INT?.tour && S.ring && phoneOn && phoneView !== 'ring' && !modal) renderPhone('ring');
  if ((pressed.tab || pressed.p) && !modal) phoneOn ? closePhone() : openPhone();
  if (pressed.g && !modal && !INT) routeToTask();
  for (const k in pressed) delete pressed[k];
  // render
  const party3 = !!PARTY_ROOM;
  const int3 = !!(INT && window.FP && FP.intOn), fpOn = !!(window.FP && FP.on && !INT), show3 = party3 || int3 || fpOn, vk = show3 + '|' + int3 + '|' + party3;
  if (window.FP && loop.fp !== vk) { loop.fp = vk; if (!int3 && loop.wasInt) FP.leaveInt(); loop.wasInt = int3; FP.show(show3, int3 || party3); }
  const skipCity=window.FP?.mobile && fpOn && !party3 && (modal||phoneOn||dlgState.on) && t-loop.lastCity<350;
  if(skipCity){requestAnimationFrame(loop);return}
  if(fpOn)loop.lastCity=t;
  if (party3) FP.frameParty(dt);
  else if (INT) { if (int3) FP.frameInt(dt); else drawInterior(); }
  else if (fpOn) { FP.frame(dt); updStreet(dt, PL.car || PL); if(!FP.mobile||!loop.mini||t-loop.mini>90){drawMini();loop.mini=t;} }
  else {
    const p = PL.car || PL; const sp = PL.car ? Math.abs(PL.car.v) : 0;
    const base = Math.min(W, H);
    const targetZ = base / (driving() ? 95 + sp * 3.2 : PL.car ? 58 + sp * 2.2 : 72);
    cam.z = lerp(cam.z, clamp(targetZ, 1.6, 14), dt * 2);
    const lx = PL.car ? PL.car.vx * .9 : 0, ly = PL.car ? PL.car.vy * .9 : 0;
    cam.x = lerp(cam.x, p.x + lx, clamp(dt * 5, 0, 1)); cam.y = lerp(cam.y, p.y + ly, clamp(dt * 5, 0, 1));
    cam.hc = Math.max(W, H) / cam.z * 1.15;
    const hr = S.t / 60; const nightK = hr < 6 ? 1 : hr < 8 ? 1 - (hr - 6) / 2 : hr < 18.5 ? 0 : hr < 21 ? (hr - 18.5) / 2.5 : 1;
    drawGround(); drawRoute();
    const ms = markerList(); drawMarkersGround(ms);
    const vb = visibleBuildings();
    drawShadows(vb, nightK);
    for (const q of ent.peds) drawPed(q); for (const q of npcs) drawPed(q, { accent: '#E3172D' });
    for (const c of ent.cars) drawCar(c, nightK);
    if (!driving()) drawPed(PL, { accent: '#E3172D', cam: 1, phone: phoneOn && !PL.car });
    drawBuildings(vb, nightK);
    // player ghost on top (visible under roofs)
    const [gx, gy] = w2s(p.x, p.y); cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(gx, gy, Math.max(8, (driving() ? 3 : 1.1) * cam.z), 0, TAU); cx.stroke();
    const lights = [{ x: p.x, y: p.y, r: 16, k: .7 }];
    for (const c of ent.cars) { const fx = Math.cos(c.a), fy = Math.sin(c.a); lights.push({ x: c.x + fx * (c.l * .5 + 7), y: c.y + fy * (c.l * .5 + 7), r: 11, k: .85 }); }
    for (const k of ['chiti', 'stamba']) lights.push({ x: PLACES[k].ex, y: PLACES[k].ey, r: 22, k: .8 });
    for (const m of ms) if (m.big) lights.push({ x: m.x, y: m.y, r: 14, k: .7 });
    drawNightLayer(nightK, lights);
    drawMarkersTop(ms);
    updStreet(dt, p);
    drawMini();
  }
  if(!INT&&!party3)StreetListings.update(t,fpOn);
  if (toastT > 0) { toastT -= dt * 1000; if (toastT <= 0) $('toast').style.opacity = 0; }
  const inInt = !!INT || !!PARTY_ROOM; if (loop.ii !== inInt) { loop.ii = inInt; $('mini').style.display = $('street').style.display = inInt ? 'none' : ''; }
  if(!window.FP?.mobile||!loop.hud||t-loop.hud>100){updHUD();loop.hud=t;}
  requestAnimationFrame(loop);
}
function endDayForced() { log('Уже ночь — вы засыпаете. Новый день.'); S.dayStats.forced = 1; endDay(); }

// Boot starts from index.html after the campaign modules load.
