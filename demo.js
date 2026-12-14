/* =====================================================================
   Demo mission «Первая сделка»: one flat, one deal, start to signature.
   o15181 · 18g Ateni Street, Vake — the flat rebuilt in 3D from its photos.
   1 shoot → 2 operator sends a client, agree the viewing time →
   3 come on time and show the flat → 4 run the deal and sign the lease.
   Every answer is scored against the company standards; the summary
   at the end lists what to fix.
   ===================================================================== */
const DEMO_ID = 'o15181';
/* Terms of the reference deal. Replace these with the company's reference deal. */
const DEMO_DEAL = {
  owner: 'Нино Беридзе', client: 'Анна', clientFrom: 'из Москвы', people: 2,
  rent: 950, deposit: 950, months: 12, from: '1 января', payDay: 5,
  ownerComm: .5,            // the owner pays half of one month
  clientComm: 0,            // a client from our channel pays nothing
  pets: 'нельзя', occupants: 2,
  utilities: 'арендатор оплачивает коммунальные по счётчикам; собственник показывает, как и где платить',
};
const DEMO_CONFIG = { referenceStatus: 'draft', corporate: { venue: 'Joys', location: 'joys', lon: 44.783016, lat: 41.708503, description: 'Корпоратив 15 декабря в 18:00' } };
async function loadDemoConfig() {
  try {
    const r = await fetch('demo/scenario.json'); if (!r.ok) throw new Error('scenario');
    const c = await r.json(), d = c.deal || {}, next = { ...DEMO_DEAL };
    for (const k of Object.keys(DEMO_DEAL)) {
      if (typeof d[k] === typeof DEMO_DEAL[k] && (typeof d[k] !== 'number' || Number.isFinite(d[k]) && d[k] >= 0)) next[k] = d[k];
    }
    if (next.rent <= 0 || next.months < 1 || next.months > 120 || next.payDay < 1 || next.payDay > 31 || next.ownerComm > 1) throw new Error('terms');
    Object.assign(DEMO_DEAL, next);
    DEMO_CONFIG.referenceStatus = c.referenceStatus || 'draft';
    if (c.corporate && ['chiti','stamba','joys'].includes(c.corporate.location)) DEMO_CONFIG.corporate = c.corporate;
  } catch (e) { console.warn('Демо использует встроенные условия сценария'); }
}
function demoReset() {
  PARTY_ROOM = null;
  delete S.demo; delete S.party; modal = 0; dlgState.on = false; $('dlg').classList.remove('on'); closeOverlay();
  closePhone(); S.ring = null; INT = null; rival = null; npcs.length = 0;
  for (const k in keys) keys[k] = false;
  Object.assign(touch, { x: 0, y: 0, gas: 0, brk: 0, run: false, on: false });
  routePath = null; routeFor = ''; renderCheck.k = null;
}


function demoStart(name) {
  newState(name); demoReset();
  S.leads = []; S.nextLead = 1e12;
  S.demo = { step: 1, err: [], good: 0, t0: Date.now() };
  const L = LB(DEMO_ID); if (!L) { toast('Объект демо не загружен', 'Обновите страницу'); return; }
  const lead = addLead(L, 'novice');
  lead.price = DEMO_DEAL.rent;
  Object.assign(lead.owner, { name: DEMO_DEAL.owner, fem: true });
  Object.assign(lead, { fixed: true, trust: 70, st: 'agreed', appt: now() + 45, src: 'SS.ge' });
  spawnWorld(); routeToTask();
  modal++;
  overlay(`<h2>Миссия: первая сделка</h2>
  <p>Собственник <b>${esc(DEMO_DEAL.owner)}</b> согласилась работать с нами. Объект уже в CRM за вами:<br>
  <b>Ваке, ${esc(L.addr)}</b> · ${beds(L)} · ${L.area} м² · ${money(lead.price)}/мес.</p>
  <div class="dsteps"><div><b>1</b> Доехать к ${fmtT(lead.appt)} и снять квартиру: все комнаты, минимум 9 фото</div>
  <div><b>2</b> Оператор пришлёт клиента — созвониться и договориться о показе</div>
  <div><b>3</b> Приехать вовремя и показать квартиру вместе с собственником</div>
  <div><b>4</b> Провести сделку и подписать договор аренды</div></div>
  <p class="mut">Каждый ответ оценивается по стандартам Homes in Georgia. В конце — итог и разбор ошибок.</p>
  <div class="gfoot"><button class="big" id="go">Поехали</button></div>`);
  $('go').onclick = () => { closeOverlay(); modal--; routeToTask(); toast('Шаг 1 из 4', 'Внедорожник у кафе. Тап по задаче — маршрут'); };
}
function demoMission() {
  const lead = S.leads.find(l => l.id === DEMO_ID); if (!lead) return '';
  const L = LB(lead.id);
  if (lead.st === 'agreed') return `Шаг 1/4 · Съёмка: Ваке, ${L.addr}, к ${fmtT(lead.appt % 1440)}. Внедорожник у кафе — садитесь и езжайте.`;
  if (lead.st === 'published') return S.demo.opShown ? 'Шаг 2/4 · Свяжитесь с клиентом.' : 'Шаг 2/4 · Объект опубликован. Ждите сообщения оператора о клиенте.';
  if (lead.st === 'showing') return `Шаг 3/4 · Показ в ${fmtT(lead.show % 1440)}: Ваке, ${L.addr}. Клиент и собственник будут у подъезда.`;
  if (lead.st === 'won') return 'Миссия выполнена!';
  return '';
}
/* after the shoot: the operator checks the photos and posts the flat */
function demoAfterShoot(lead) {
  if (S.demo.step !== 1 || lead.shots.length < 9) return;
  const L = LB(lead.id), q = lead.shots.length ? Math.round(lead.shots.reduce((a, s) => a + (s.q || 0), 0) / lead.shots.length) : 0;
  lead.q = q; lead.st = 'published'; lead.clientT = null; S.demo.step = 2; S.demo.shotQ = q; S.demo.opT = now() + 2;
  if (lead.shots.length < 9) S.demo.err.push(`Съёмка: ${lead.shots.length} фото вместо минимум 9`);
  S.posts.unshift({ id: lead.id, h: headline(L, lead.price), t: now() }); S.stats.posts++; S.dayStats.posts++;
  modal++;
  overlay(`<h2>Шаг 1 выполнен ✓</h2><p>${lead.shots.length} фото, среднее качество <b>${q}/100</b>. Оператор проверил съёмку и опубликовал объект в канал @rent_tbilisi_ge.</p>
  <p class="mut">Ждите: оператор пришлёт клиента.</p><button class="big" id="go">Дальше</button>`);
  $('go').onclick = () => { closeOverlay(); modal--; };
}
function demoTick(T) {
  const lead = S.leads.find(l => l.id === DEMO_ID); if (!lead) return;
  if (lead.st === 'published' && !lead.client && !S.demo.opShown && T >= S.demo.opT && !modal && !dlgState.on && !INT) { S.demo.opShown = true; demoOperator(lead); }
  if (lead.st === 'showing' && !lead.lateNoted && T > lead.show + 15) { lead.lateNoted = 1; S.demo.err.push('Опоздание на показ: клиент и собственник ждали у подъезда'); log(`${DEMO_DEAL.client} и ${DEMO_DEAL.owner} ждут у подъезда — вы опаздываете`); }
}
async function demoOperator(lead) {
  const L = LB(lead.id), D = DEMO_DEAL; closePhone(); haptic('warning');
  dlgOpen('Оператор Мари', 'Homes in Georgia · рабочий чат', '#032D6A', 'М', null);
  await wait(250);
  say('Мари', `Новая заявка по ${L.addr} (${lead.id}). Клиент — ${D.client} ${D.clientFrom}, ${D.people} человека, на ${D.months} месяцев, заселение с ${D.from}. Нашла объект в нашем канале.`);
  say('Мари', 'Свяжитесь с клиентом и договоритесь о времени показа. Собственника предупредите сами.');
  const c = await choose(shuffle([{ t: 'Принял(а). Звоню клиенту сейчас.', g: 1 }, { t: 'Позвоню вечером, сейчас занят(а).', g: 0, why: 'Заявку от оператора берут сразу: горячий клиент за час находит другой вариант' }]));
  say(S.name, c.t, 'me');
  if (!c.g) sys('Клиент ждёт: оператор уже сказал ему, что агент перезвонит. Звоните сейчас.');
  await choose([{ t: `☎ Позвонить: ${D.client}` }]);
  dlgClose();
  lead.client = { name: D.client, from: D.clientFrom, people: D.people, months: D.months, pets: false, moveIn: 5, minM: 6, sale: false };
  S.ring = { lead: lead.id, t: 0 }; answerClient();
}
/* the viewing time: agree it with the owner first, then offer the client two options */
async function demoTime(lead, trust) {
  const L = LB(lead.id), C = lead.client, D = DEMO_DEAL;
  const t1 = Math.ceil((now() + 50) / 10) * 10, t2 = t1 + 60;
  say(C.name, 'Когда можно посмотреть? Я сегодня свободна.');
  let c = await choose(shuffle([
    { t: `Согласую с собственником и предложу вам два времени — ${fmtT(t1 % 1440)} или ${fmtT(t2 % 1440)}. Подходит?`, g: 1 },
    { t: 'Давайте через 15 минут, я как раз рядом!', g: 0, why: 'Время показа сначала согласуют с собственником — показ без него не проводим' },
    { t: 'Приходите, когда удобно, там всегда кто-то есть.', g: 0, why: 'Показ — в конкретное время с агентом и собственником, «когда удобно» не работает' }]));
  say(S.name, c.t, 'me');
  if (!c.g) { sys(`Так нельзя: ${c.why.toLowerCase()}. Вы написали ${D.owner} и согласовали два времени.`); }
  else sys(`Вы написали ${D.owner} — она подтвердила оба времени.`);
  say(C.name, `Давайте в ${fmtT(t1 % 1440)}.`);
  c = await choose(shuffle([
    { t: `Записал(а): ${fmtT(t1 % 1440)}, ${L.addr}. Пришлю локацию и напомню за час. Собственник тоже будет.`, g: 1 },
    { t: 'Ок, до встречи.', g: 0, why: 'Подтверждение показа: время, точный адрес, локация и напоминание — иначе клиент теряется' }]));
  say(S.name, c.t, 'me'); say(C.name, 'Отлично, спасибо!');
  lead.show = t1; lead.st = 'showing'; lead.ctrust = trust; S.demo.step = 3;
  S.target = { x: L.ex, y: L.ey, label: L.street, id: lead.id };
  await choose([{ t: 'Записать показ в календарь CRM' }]);
  dlgClose(); S.t += 4; toast('Шаг 3 из 4', `Показ в ${fmtT(t1 % 1440)} — ${L.addr}`);
}
/* the deal: company signing standard (2.4.7) */
async function demoSign(lead) {
  const L = LB(lead.id), D = DEMO_DEAL, C = lead.client, O = D.owner, comm = D.rent * D.ownerComm, today = D.rent + D.deposit;
  if (lead.st === 'won' || S.demo.signing) return;
  S.demo.signing = true; S.demo.step = 4;
  dlgOpen('Подписание договора аренды', `${L.addr} · ${C.name} и ${O}`, '#2e9e5b', '✍', null);
  sys('Все на месте: клиент, собственник и вы. Договор распечатан.');
  say(O, 'Давайте быстрее, я спешу. Может, просто подпишем?');
  let c = await choose(shuffle([
    { t: 'Я прочитаю договор вслух по пунктам — это десять минут и защита для вас обоих.', g: 1 },
    { t: 'Конечно, подпишите вот тут и тут.', g: 0, why: 'Договор зачитывают вслух полностью — иначе потом споры о том, что «не знали»' },
    { t: 'Пусть клиент дома почитает, а подпишем сейчас.', g: 0, why: 'Условия проговаривают до подписи, при обеих сторонах' }]));
  say(S.name, c.t, 'me'); if (!c.g) sys(`Стандарт: ${c.why}. Вы всё-таки зачитываете договор.`);
  sys(`п.1 Срок — ${D.months} месяцев, с ${D.from}.`); await wait(350);
  sys(`п.2 Аренда — ${money(D.rent)} в месяц, оплата до ${D.payDay} числа.`); await wait(350);
  sys(`п.3 Депозит — ${money(D.deposit)}. Возвращается в конце срока, если нет долгов по коммунальным, ничего не сломано и у собственника нет претензий к состоянию.`); await wait(350);
  sys(`п.4 Коммунальные: ${D.utilities}.`); await wait(350);
  sys(`п.5 Животные — ${D.pets}. Жильцов — не больше ${D.occupants}.`); await wait(300);
  say(C.name, 'А депозит — это ещё один месяц аренды? Его потом вернут?');
  c = await choose(shuffle([
    { t: `Нет, это гарантия. ${money(D.deposit)} вернутся полностью в конце срока, если нет долгов по коммуналке, ничего не сломано и нет претензий к состоянию.`, g: 1 },
    { t: 'Депозит не возвращается, так везде.', g: 0, why: 'Депозит возвращается — клиент должен чётко понимать условия возврата' },
    { t: 'Это вы потом с собственником решите.', g: 0, why: 'Условия депозита агент объясняет при подписании, а не оставляет «на потом»' }]));
  say(S.name, c.t, 'me'); say(C.name, c.g ? 'Понятно, спасибо.' : 'Странно… ну ладно.');
  sys('Сколько клиент платит сегодня, при подписании?');
  c = await choose(shuffle([
    { t: `${money(today)} — первый месяц и депозит`, g: 1 },
    { t: `${money(D.rent)} — только первый месяц`, g: 0, why: `При подписании клиент платит первый месяц и депозит: ${money(today)}` },
    { t: `${money(today + comm)} — первый месяц, депозит и комиссия`, g: 0, why: 'Клиент из нашего канала комиссию не платит' }]));
  say(S.name, c.t, 'me'); if (!c.g) sys(`Правильно: ${money(today)} — первый месяц и депозит.`);
  say(O, 'А мне сколько платить вам за работу?');
  c = await choose(shuffle([
    { t: `Половину месячной аренды: ${money(comm)}. Клиент из нашего канала — 0%.`, g: 1 },
    { t: `Месяц аренды: ${money(D.rent)}.`, g: 0, why: `Собственник платит половину месячной аренды: ${money(comm)}` },
    { t: 'Вам ничего, всё платит клиент.', g: 0, why: `Комиссию платит собственник — половину месяца, ${money(comm)}` }]));
  say(S.name, c.t, 'me'); if (!c.g) sys(`Правильно: ${money(comm)} — половина месячной аренды.`);
  dlgClose();
  await demoSignature(C.name, O);
  dlgOpen('Подписание договора аренды', `${L.addr} · подписано`, '#2e9e5b', '✍', null);
  sys(`${O} и ${C.name} подписали. ${C.name} передала ${money(today)}.`);
  c = await choose(shuffle([
    { t: 'Каждой стороне — свой экземпляр. Ещё раз напомнить про возврат депозита и как платить коммунальные.', g: 1 },
    { t: 'Забрать оба экземпляра в офис, потом раздам.', g: 0, why: 'После подписания каждая сторона сразу получает свой экземпляр' }]));
  say(S.name, c.t, 'me');
  c = await choose(shuffle([
    { t: 'Сразу внести сделку в CRM и отправить оператору на подтверждение', g: 1 },
    { t: 'Внесу в CRM в конце месяца', g: 0, why: 'Сделку вносят в CRM сразу — запись должна быть корректной и видимой' }]));
  say(S.name, c.t, 'me'); await wait(250); dlgClose();
  await demoDealForm(lead);
  S.demo.signed = true; S.demo.signing = false; closeDeal(lead);
}
function demoSignature(client, owner) {
  return new Promise(res => {
    modal++;
    overlay(`<h2>Подпись агента</h2><p class="mut">Распишитесь пальцем или мышью — затем подпишут ${esc(owner)} и ${esc(client)}.</p>
    <canvas id="sig" width="560" height="200" style="width:100%;max-width:560px;height:auto;aspect-ratio:14/5;background:#f7f8fa;border:2px dashed #b8c2d0;border-radius:8px;touch-action:none;display:block"></canvas>
    <div class="gfoot"><button class="big" id="go">Подписать</button><button class="big" id="clr" style="background:#4A5A75">Стереть</button></div>`);
    const cv = $('sig'), g = cv.getContext('2d'); let on = false, ink = 0, lx = 0, ly = 0;
    g.lineWidth = 3.2; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#032D6A';
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.onpointerdown = e => { on = true; cv.setPointerCapture(e.pointerId); const [x, y] = at(e); g.beginPath(); g.moveTo(x, y); lx = x; ly = y; };
    cv.onpointermove = e => { if (!on) return; const [x, y] = at(e); g.lineTo(x, y); g.stroke(); ink += Math.hypot(x - lx, y - ly); lx = x; ly = y; };
    cv.onpointerup = cv.onpointercancel = () => { on = false; };
    $('clr').onclick = () => { g.clearRect(0, 0, cv.width, cv.height); ink = 0; };
    $('go').onclick = () => { if (ink < 60) { toast('Подпись', 'Сначала распишитесь'); return; } $('go').disabled = true; haptic('success'); closeOverlay(); modal--; res(); };
  });
}
function demoDealForm(lead) {
  const L = LB(lead.id), D = DEMO_DEAL, comm = D.rent * D.ownerComm;
  const row = (k, v) => `<div class="dfr"><span>${k}</span><b>${v}</b></div>`;
  return new Promise(res => {
    modal++;
    overlay(`<h2>CRM · Сделка</h2>
    <div class="dform"><h4>Объект и стороны</h4>${row('Объект', `${esc(lead.id)} · ${esc(L.addr)}, Ваке`)}${row('Собственник', esc(D.owner))}${row('Клиент', `${esc(D.client)} ${esc(D.clientFrom)}`)}${row('Агент', esc(S.name))}
    <h4>Процесс</h4>${row('Аренда с', D.from)}${row('Срок', D.months + ' месяцев')}${row('Повторная сдача', 'нет')}
    <h4>Деньги по сделке</h4>${row('Аренда', money(D.rent) + '/мес')}${row('Депозит', money(D.deposit))}${row('Клиент платит при подписании', money(D.rent + D.deposit))}${row('Комиссия собственника', `${money(comm)} (50% месяца)`)}${row('Комиссия клиента', '0% — клиент из канала')}</div>
    <div class="gfoot"><button class="big" id="go">Отправить оператору на подтверждение</button></div>`);
    $('go').onclick = () => { $('go').disabled = true; closeOverlay(); modal--; toast('CRM', 'Сделка отправлена оператору на подтверждение'); res(); };
  });
}
function demoFinish() {
  const d = S.demo, n = d.err.length, score = Math.max(0, 100 - n * 9), min = Math.max(1, Math.round((Date.now() - d.t0) / 60000));
  const grade = score >= 90 ? 'Агент-профи' : score >= 70 ? 'Уверенный агент' : score >= 50 ? 'Стажёр' : 'Нужна ещё одна попытка';
  modal++;
  overlay(`<h2>Миссия выполнена 🎉</h2>
  <p style="font:900 44px Montserrat;color:${score >= 70 ? '#2e9e5b' : '#E3172D'};margin:2px 0" class="num">${score}/100</p>
  <p><b>${grade}</b> · ${esc(S.name)} · ${min} мин · съёмка ${d.shotQ || 0}/100</p>
  ${n ? `<p><b>Что исправить:</b></p><div class="derr">${d.err.map(e => `<div>• ${esc(e)}</div>`).join('')}</div>` : '<p>Ни одной ошибки — всё по стандартам компании.</p>'}
  <div class="gfoot"><button class="big" id="party">🎉 На корпоратив</button><button class="big" id="go" style="background:#4A5A75">Сыграть ещё раз</button></div>`);
  const name = S.name;
  $('party').onclick = () => { closeOverlay(); modal--; corpStart(name); };
  $('go').onclick = () => { closeOverlay(); modal--; demoStart(name); };
}

/* Mission 2: Joys, 15 December 18:00; a playable team evening. */
window.corpStart = function corpStart(name) {
  newState(name); demoReset(); S.leads = []; S.nextLead = 1e12;
  const meta = W_.meta, lon = Number(DEMO_CONFIG.corporate.lon) || 44.783016, lat = Number(DEMO_CONFIG.corporate.lat) || 41.708503;
  const x = (lon - meta.origin[1]) * meta.kx, y = -(lat - meta.origin[0]) * meta.ky;
  const e = entrance(x, y);
  S.party = { phase: 'drive', date: '15 декабря', due: 18 * 60, ex: e[0], ey: e[1], venue: 'Joys', late: false, quiz: 0 };
  S.day = 2; S.t = 17 * 60 + 30; spawnWorld(); corpRoute();
  modal++;
  overlay(`<h2>Миссия 2 · Корпоратив</h2><p><b>15 декабря · 18:00 · Joys</b><br>8/3 Giorgi Kuchishvili Street, Тбилиси.</p><p>Рабочий день окончен. Доберитесь до Joys к шести вечера, встретьтесь с командой и сыграйте в бильярд.</p><p class="mut">Игровой интерьер и задания придуманы для демоверсии.</p><button class="big" id="go">Построить маршрут</button>`);
  $('go').onclick = () => { closeOverlay(); modal--; corpRoute(); };
};
function corpRoute() {
  const p = S.party; S.target = { x: p.ex, y: p.ey, label: 'Joys · 15 декабря, 18:00' }; routeFor = '';
}
function corpTick() {
  if (!S.party || S.party.phase !== 'drive') return;
  const p = S.party; p.late = S.t > p.due + 5;
  if (hyp(PL.x - p.ex, PL.y - p.ey) < 90) {
    ensureNPC('party-host', p.ex + 1.2, p.ey + .4, { shirt: '#7c398e', hair: '#34251a' }, 'Команда Homes in Georgia');
  }
}
async function corpEnter() {
  const p = S.party; if (!p || p.phase !== 'drive' || modal) return;
  if (PL.car) return log('Припаркуйтесь и выйдите из машины');
  if (p.arrivedAt == null) p.arrivedAt = S.t;
  if (S.t < p.due) {
    dlgOpen('Joys · корпоратив', '15 декабря · встреча в 18:00', '#753e9d', 'J', null);
    say('Администратор', 'Вы приехали заранее. Команда собирается к шести.');
    const c = await choose([{ t: 'Подождать до 18:00', wait: true }, { t: 'Вернуться на улицу' }]); dlgClose();
    if (!c.wait) return; S.t = p.due;
  }
  p.late = p.arrivedAt > p.due + 5; p.phase = 'inside'; S.target = null; routePath = null;
  dlgOpen('Joys · команда собралась', '15 декабря · 18:00', '#753e9d', 'J', null);
  say('Коллега', p.late ? 'Наконец-то! Мы уже разложили шары. Присоединяйся.' : 'Вовремя! Сегодня отдыхаем. Стол уже готов.');
  await choose([{ t: 'Войти в зал' }]); dlgClose(); enterPartyRoom();
}
function poolGame() {
  modal++;
  overlay(`<h2 style="margin:0;font-size:22px">Joys · бильярд с коллегой</h2><p id="poolInfo" style="margin:5px 0;font-size:13px">Твой ход: укажи направление на столе. У каждого 3 удара.</p><canvas id="pool" width="900" height="430" aria-label="Бильярдный стол: коснитесь стола, чтобы прицелиться" style="display:block;width:100%;max-height:51dvh;object-fit:contain;border-radius:14px;touch-action:none"></canvas><div style="display:flex;align-items:center;gap:14px;margin-top:8px"><label style="font-size:12px;flex:1">Сила <input id="poolPower" type="range" min="15" max="100" value="58" style="width:65%;vertical-align:middle;touch-action:auto"></label><button class="big" id="poolShot" style="margin:0">Удар</button></div>`);
  const cv = $('pool'), g = cv.getContext('2d'), B = { x: 50, y: 58, w: 800, h: 324 }, R = 10;
  const pockets = [[50,58],[450,58],[850,58],[50,382],[450,382],[850,382]];
  let balls = [{x:240,y:225,vx:0,vy:0,c:'#fff9e9',cue:true},{x:610,y:180,vx:0,vy:0,c:'#e64748'},{x:640,y:230,vx:0,vy:0,c:'#e9b742'},{x:600,y:290,vx:0,vy:0,c:'#509ee9'}];
  let a = -.12, moving = false, turn = 0, side = 0, scores = [0,0], last = performance.now(), alive = true;
  const info = $('poolInfo'), shot = $('poolShot');
  const point = e => { const r=cv.getBoundingClientRect(), scale=Math.min(r.width/900,r.height/430), ox=(r.width-900*scale)/2, oy=(r.height-430*scale)/2; return {x:(e.clientX-r.left-ox)/scale,y:(e.clientY-r.top-oy)/scale}; };
  const aim = e => { if (moving || side) return; const p=point(e), c=balls.find(b=>b.cue); a=Math.atan2(p.y-c.y,p.x-c.x); };
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);aim(e);};cv.onpointermove=e=>{if(e.buttons)aim(e);};
  function launch(angle,power) { const c=balls.find(b=>b.cue); c.vx=Math.cos(angle)*power; c.vy=Math.sin(angle)*power;moving=true;shot.disabled=true; }
  shot.onclick=()=>{if(!moving&&!side) launch(a,Number($('poolPower').value)*5);};
  function settle() {
    moving=false; turn++;
    if(turn>=6 || balls.filter(b=>!b.cue).every(b=>b.sunk)) { finish(); return; }
    side=1-side;
    if(side) {
      info.textContent=`Коллега целится… · вы ${scores[0]} : ${scores[1]} коллега`;
      setTimeout(()=>{if(!alive)return;const c=balls.find(b=>b.cue),t=balls.find(b=>!b.cue&&!b.sunk);launch(Math.atan2(t.y-c.y,t.x-c.x)+.06,330);},650);
    } else { shot.disabled=false; info.textContent=`Твой ход ${Math.floor(turn/2)+1}/3 · вы ${scores[0]} : ${scores[1]} коллега`; }
  }
  function finish() {
    alive=false; S.party.pool={you:scores[0],colleague:scores[1]}; closeOverlay(); modal--;
    dlgOpen('Партия сыграна', `Joys · ${scores[0]} : ${scores[1]}`, '#753e9d','🎱',null);
    say('Коллега', scores[0]>scores[1] ? 'Хорошая партия! Реванш в следующий раз.' : scores[0]<scores[1] ? 'Сегодня мой стол. Зато первая сделка за тобой!' : 'Ничья. Отличная командная игра.');
    choose([{t:'Присоединиться к команде'}]).then(()=>{dlgClose();corpTeam();});
  }
  function draw(t) {
    if(!alive)return; const dt=Math.min(.05,(t-last)/1000);last=t;
    // warm club room, timber frame, green baize and six real pockets
    const bg=g.createLinearGradient(0,0,900,430);bg.addColorStop(0,'#24172f');bg.addColorStop(1,'#111726');g.fillStyle=bg;g.fillRect(0,0,900,430);
    g.fillStyle='#e8b563';g.font='900 18px Montserrat';g.fillText('JOYS  /  HOMES IN GEORGIA',50,30);g.font='700 16px Montserrat';g.fillText(`${scores[0]} : ${scores[1]}`,786,30);
    g.shadowColor='rgba(0,0,0,.65)';g.shadowBlur=20;g.fillStyle='#70452e';g.fillRect(27,37,846,366);g.shadowBlur=0;g.fillStyle='#134e42';g.fillRect(41,49,818,342);
    const felt=g.createLinearGradient(0,58,0,382);felt.addColorStop(0,'#287969');felt.addColorStop(1,'#165d50');g.fillStyle=felt;g.fillRect(B.x,B.y,B.w,B.h);
    g.strokeStyle='rgba(255,255,255,.09)';g.lineWidth=1;g.beginPath();g.arc(250,220,70,0,Math.PI*2);g.stroke();
    for(const [x,y]of pockets){g.fillStyle='#090c10';g.beginPath();g.arc(x,y,19,0,Math.PI*2);g.fill();}
    let speed=0;
    if(moving) for(let step=0;step<3;step++) {
      for(const b of balls.filter(b=>!b.sunk)) {
        b.x+=b.vx*dt/3;b.y+=b.vy*dt/3;b.vx*=Math.exp(-1.1*dt/3);b.vy*=Math.exp(-1.1*dt/3);
        if(pockets.some(([x,y])=>Math.hypot(b.x-x,b.y-y)<18)) { if(b.cue){b.x=240;b.y=220;b.vx=b.vy=0;}else{b.sunk=true;scores[side]++;}continue; }
        if(b.x<B.x+R||b.x>B.x+B.w-R){b.x=clamp(b.x,B.x+R,B.x+B.w-R);b.vx*=-.87;}
        if(b.y<B.y+R||b.y>B.y+B.h-R){b.y=clamp(b.y,B.y+R,B.y+B.h-R);b.vy*=-.87;}
      }
      const active=balls.filter(b=>!b.sunk);for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
        const b=active[i],c=active[j],dx=c.x-b.x,dy=c.y-b.y,d=Math.hypot(dx,dy);if(d>0&&d<2*R){const nx=dx/d,ny=dy/d,v=(b.vx-c.vx)*nx+(b.vy-c.vy)*ny;if(v>0){b.vx-=v*nx;b.vy-=v*ny;c.vx+=v*nx;c.vy+=v*ny;}const m=(2*R-d)/2;b.x-=nx*m;b.y-=ny*m;c.x+=nx*m;c.y+=ny*m;}
      }
    }
    for(const b of balls.filter(b=>!b.sunk)) {
      speed+=Math.hypot(b.vx,b.vy);g.shadowColor='#0008';g.shadowBlur=5;g.shadowOffsetY=3;
      const grad=g.createRadialGradient(b.x-3,b.y-4,1,b.x,b.y,R);grad.addColorStop(0,'#fff');grad.addColorStop(.25,b.c);grad.addColorStop(1,b.cue?'#a5a49b':'#242631');g.fillStyle=grad;g.beginPath();g.arc(b.x,b.y,R,0,Math.PI*2);g.fill();g.shadowBlur=0;g.shadowOffsetY=0;
    }
    if(!moving&&!side){const c=balls.find(b=>b.cue);g.setLineDash([5,6]);g.strokeStyle='#fffd';g.beginPath();g.moveTo(c.x,c.y);g.lineTo(c.x+Math.cos(a)*150,c.y+Math.sin(a)*150);g.stroke();g.setLineDash([]);g.strokeStyle='#cba575';g.lineWidth=5;g.beginPath();g.moveTo(c.x-Math.cos(a)*24,c.y-Math.sin(a)*24);g.lineTo(c.x-Math.cos(a)*130,c.y-Math.sin(a)*130);g.stroke();}
    if(moving&&speed<7){for(const b of balls)b.vx=b.vy=0;settle();}
    if(alive)requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
async function corpTeam() {
  dlgOpen('Команда Homes in Georgia', 'Joys · корпоратив', '#753e9d','H',null);
  say('Ведущий','Последний вопрос вечера: что делает агента сильнее?');
  const c=await choose([{t:'Доверие команды, точные договорённости и ответственность после сделки.',g:1},{t:'Только количество закрытых сделок.',g:0},{t:'Обещать клиенту всё, что он хочет услышать.',g:0}]);
  S.party.quiz=c.g?1:0;say('Ведущий',c.g?'За команду, которой можно доверять!':'Результат важен. Но доверие и ответственность делают его устойчивым.');
  await choose([{t:'Завершить вечер с командой'}]);dlgClose();
  PARTY_ROOM=null; S.party.phase='done'; const p=S.party;
  modal++;overlay(`<h2>🎉 Корпоратив в Joys</h2><p><b>15 декабря · команда собралась</b></p><p>${p.late?'Приехали с опозданием — в следующий раз выезжаем раньше.':'Приехали вовремя к 18:00 ✓'}</p><p>Бильярд: вы ${p.pool.you} : ${p.pool.colleague} коллега</p><p>Спасибо за работу. До встречи в новом году!</p><button class="big" id="go">В меню миссий</button>`);
  $('go').onclick=()=>{closeOverlay();modal--;startScreen();};
}


/* Joys: the referenced billiards hall, entered from the street. */
let PARTY_ROOM = null;
async function enterPartyRoom() {
  if (!window.FP) { S.party.phase = 'drive'; corpRoute(); return log('3D ещё загружается. Попробуйте войти снова.'); }
  modal++;
  overlay('<h2>Joys · бильярдный зал</h2><p>Открываем двери…</p>');
  try {
    await FP.loadParty();
    PARTY_ROOM = { x: -.52, z: 5.06, yaw: FP.yaw, pitch: FP.pitch };
    FP.yaw = -Math.PI / 2 - .12; FP.pitch = -.10;
    S.party.phase = 'inside';
    closeOverlay(); modal--;
    toast('Добро пожаловать в Joys', 'Подойдите к столу. Выход на улицу всегда доступен сверху.', 5000);
  } catch (e) {
    modal--; S.party.phase = 'drive'; corpRoute();
    overlay('<h2>Зал не загрузился</h2><p>Проверьте соединение и попробуйте ещё раз.</p><button id="hallRetry" class="big">Вернуться на улицу</button>');
    modal++; $('hallRetry').onclick = () => {closeOverlay(); modal--;};
    console.warn('Joys', e);
  }
}
function leavePartyRoom() {
  if (!PARTY_ROOM || modal || dlgState.on) return;
  FP.yaw = PARTY_ROOM.yaw; FP.pitch = PARTY_ROOM.pitch;
  PARTY_ROOM = null; S.party.phase = 'drive'; corpRoute();
  for (const k in keys) keys[k] = false;
  touch.x = touch.y = 0;
  toast('Вы вышли из Joys', 'Можно снова войти через дверь');
}
function partyAllowed(x,z) {
  return Math.abs(x)<5.92 && Math.abs(z)<5.43 && !FP.partySolid.some(([cx,cz,hw,hd])=>Math.hypot(Math.max(0,Math.abs(x-cx)-hw),Math.max(0,Math.abs(z-cz)-hd))<.24);
}
function partyNearTable() {
  return [[-2,1],[-2,-3.05],[3.45,-2.55]].some(([x,z])=>Math.hypot(PARTY_ROOM.x-x,PARTY_ROOM.z-z)<2.35);
}
function partyAction() {
  if (!PARTY_ROOM) return;
  if (Math.hypot(PARTY_ROOM.x+.52,PARTY_ROOM.z-5.06)<.85) return leavePartyRoom();
  if (partyNearTable()) return poolGame();
  log('Подойдите к одному из трёх столов');
}
function updPartyRoom(dt) {
  const r=PARTY_ROOM;
  let mx=(keys.d?1:0)-(keys.a?1:0)+touch.x, my=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+touch.y;
  const l=Math.hypot(mx,my); if(l>1){mx/=l;my/=l;}
  if(keys.arrowleft) FP.yaw-=dt*1.7; if(keys.arrowright) FP.yaw+=dt*1.7;
  const [dx,dz]=FP.foot(mx,my), speed=1.85;
  if(partyAllowed(r.x+dx*dt*speed,r.z))r.x+=dx*dt*speed;
  if(partyAllowed(r.x,r.z+dz*dt*speed))r.z+=dz*dt*speed;
  hint(Math.hypot(r.x+.52,r.z-5.06)<.85?'<kbd>E</kbd> Выйти на улицу':partyNearTable()?'<kbd>E</kbd> Сыграть с коллегой':'Подойдите к бильярдному столу');
  if(pressed.e)partyAction();
}
const partyHud=document.createElement('div');partyHud.id='partyHud';
partyHud.innerHTML='<div><b>JOYS · КОРПОРАТИВ</b><small>Левый палец — идти · правый — осмотреться</small></div><button id="partyExit">На улицу ↗</button>';
document.body.appendChild(partyHud);$('partyExit').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();leavePartyRoom();});
const partyCss=document.createElement('style');partyCss.textContent=`
#partyHud{display:none;position:fixed;top:max(12px,env(safe-area-inset-top));left:max(16px,env(safe-area-inset-left));right:max(16px,env(safe-area-inset-right));z-index:12;align-items:center;justify-content:space-between;pointer-events:none;color:white;text-shadow:0 2px 5px #000;font:600 13px Montserrat,sans-serif}
#partyHud small{display:block;font-size:10px;margin-top:5px}#partyExit{pointer-events:auto;padding:13px 18px;border:1px solid #ffffff50;border-radius:12px;color:white;background:#171a32e6;font:600 13px Montserrat,sans-serif}
.inparty #partyHud{display:flex}.inparty #stats,.inparty #mission,.inparty #mini,.inparty #street,.inparty #tF,.inparty #tP,.inparty #tCab,.inparty #tG,.inparty #tV{display:none!important}.inparty.busy #partyHud{display:none}
`;document.head.appendChild(partyCss);
