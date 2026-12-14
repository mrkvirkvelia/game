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

function demoStart(name) {
  newState(name);
  S.leads = []; S.nextLead = 1e12;
  S.demo = { step: 1, err: [], good: 0, t0: Date.now() };
  const L = LB(DEMO_ID), lead = addLead(L, 'novice');
  Object.assign(lead.owner, { name: DEMO_DEAL.owner, fem: true });
  Object.assign(lead, { fixed: true, trust: 70, st: 'agreed', appt: now() + 45, src: 'SS.ge' });
  spawnWorld();
  modal++;
  overlay(`<h2>Миссия: первая сделка</h2>
  <p>Собственник <b>${esc(DEMO_DEAL.owner)}</b> согласилась работать с нами. Объект уже в CRM за вами:<br>
  <b>Ваке, ${esc(L.addr)}</b> · ${beds(L)} · ${L.area} м² · ${money(L.price)}/мес.</p>
  <div class="dsteps"><div><b>1</b> Доехать к ${fmtT(lead.appt)} и снять квартиру: все комнаты, минимум 9 фото</div>
  <div><b>2</b> Оператор пришлёт клиента — созвониться и договориться о показе</div>
  <div><b>3</b> Приехать вовремя и показать квартиру вместе с собственником</div>
  <div><b>4</b> Провести сделку и подписать договор аренды</div></div>
  <p class="mut">Каждый ответ оценивается по стандартам Homes in Georgia. В конце — итог и разбор ошибок.</p>
  <div class="gfoot"><button class="big" id="go">Поехали</button></div>`);
  $('go').onclick = () => { closeOverlay(); modal--; routeToTask(); toast('Шаг 1 из 4', 'Prius у кафе. Тап по задаче — маршрут'); };
}
function demoMission() {
  const lead = S.leads.find(l => l.id === DEMO_ID); if (!lead) return '';
  const L = LB(lead.id);
  if (lead.st === 'agreed') return `Шаг 1/4 · Съёмка: Ваке, ${L.addr}, к ${fmtT(lead.appt % 1440)}. Prius у кафе — садитесь и езжайте.`;
  if (lead.st === 'published') return S.demo.opShown ? 'Шаг 2/4 · Свяжитесь с клиентом.' : 'Шаг 2/4 · Объект опубликован. Ждите сообщения оператора о клиенте.';
  if (lead.st === 'showing') return `Шаг 3/4 · Показ в ${fmtT(lead.show % 1440)}: Ваке, ${L.addr}. Клиент и собственник будут у подъезда.`;
  if (lead.st === 'won') return 'Миссия выполнена!';
  return '';
}
/* after the shoot: the operator checks the photos and posts the flat */
function demoAfterShoot(lead) {
  const L = LB(lead.id), q = lead.shots.length ? Math.round(lead.shots.reduce((a, s) => a + (s.q || 0), 0) / lead.shots.length) : 0;
  lead.q = q; lead.st = 'published'; lead.clientT = null; S.demo.step = 2; S.demo.shotQ = q; S.demo.opT = now() + 8;
  if (lead.shots.length < 9) S.demo.err.push(`Съёмка: ${lead.shots.length} фото вместо минимум 9`);
  S.posts.unshift({ id: lead.id, h: headline(L, lead.price), t: now() }); S.stats.posts++;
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
  const L = LB(lead.id), D = DEMO_DEAL; haptic('warning');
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
  S.demo.step = 4;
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
  closeDeal(lead);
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
    $('go').onclick = () => { if (ink < 60) { toast('Подпись', 'Сначала распишитесь'); return; } haptic('success'); closeOverlay(); modal--; res(); };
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
    $('go').onclick = () => { closeOverlay(); modal--; toast('CRM', 'Сделка отправлена оператору на подтверждение'); res(); };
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
  <div class="gfoot"><button class="big" id="go">Сыграть ещё раз</button></div>`);
  $('go').onclick = () => location.reload();
}
