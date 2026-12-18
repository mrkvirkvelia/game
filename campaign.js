/* «Зажги город» — David's n17 curriculum on the existing mobile game runtime. */
const CAMPAIGN_KEY='zazhgi-gorod-campaign-v1';
let DAVID_TRAINING=null,CAMPAIGN_PROGRESS={name:'',completed:[],lights:[],history:[],snapshot:null},campaignSaveT=0;
try{const p=JSON.parse(localStorage.getItem(CAMPAIGN_KEY)||'null');if(p&&Array.isArray(p.completed))CAMPAIGN_PROGRESS={...CAMPAIGN_PROGRESS,...p};}catch(e){}
async function campaignLoad(){const [r,m]=await Promise.all([fetch('data/campaign/david-training.json'),fetch('data/campaign/oldtown-landmarks.json')]);if(!r.ok||!m.ok)throw Error('Не загрузилась общая кампания');DAVID_TRAINING=await r.json();window.CAMPAIGN_LANDMARKS=await m.json();}
function campaignStore(){try{localStorage.setItem(CAMPAIGN_KEY,JSON.stringify(CAMPAIGN_PROGRESS));}catch(e){console.warn('Не удалось сохранить обучение',e);}}
function campaignSave(){if(!S.campaign||S.party||INT||dlgState.on||modal)return;const data=JSON.parse(JSON.stringify(S));for(const l of data.leads||[]){for(const sh of l.shots||[])delete sh.img;}CAMPAIGN_PROGRESS.snapshot={state:data,pos:[PL.x,PL.y],car:[MYCAR.x,MYCAR.y,MYCAR.a,MYCAR.hp],deal:{...DEMO_DEAL}};CAMPAIGN_PROGRESS.name=S.name;campaignStore();}
function campaignResume(){const snap=CAMPAIGN_PROGRESS.snapshot;if(!snap)return;demoReset();Object.assign(DEMO_DEAL,snap.deal);for(const k in S)delete S[k];Object.assign(S,snap.state);spawnWorld(snap.pos,snap.car);S.target=null;routeFor='';if(S.campaign.phase==='brief')campaignRouteMentor();else if(S.campaign.phase==='call')openPhone('crm');else routeToTask();toast('Обучение продолжено',`Сделка ${S.campaign.number}/10 · ${campaignLesson().title}`);}
function campaignLesson(){return DAVID_TRAINING.lessons[(S.campaign?.number||1)-1];}
function campaignSplit(n=S.campaign?.number||1){return n<=5?DAVID_TRAINING.trainingSplit.firstFive:DAVID_TRAINING.trainingSplit.nextFive;}
function campaignLead(){return S.leads.find(l=>l.id===(S.campaign?.leadId||DEMO_ID));}
function campaignPlace(){const [x,y]=P(41.69045,44.80763),[ex,ey]=entrance(x,y);return {x:ex,y:ey};}
function campaignRouteMentor(){const p=campaignPlace();S.target={x:p.x,y:p.y,label:'Старый город · Давид, наставник'};routeFor='';}
function campaignStart(name,number=1){
  const n=clamp(number|0,1,10);newState(name||'Сандро');demoReset();S.leads=[];S.nextLead=1e12;
  const lesson=DAVID_TRAINING.lessons[n-1],centre=P(41.69045,44.80763),choices=LST.filter(l=>l.svc==='rent'&&l.id!==DEMO_ID).sort((a,b)=>(hyp(a.x-centre[0],a.y-centre[1])-(a.ph?1000:0))-(hyp(b.x-centre[0],b.y-centre[1])-(b.ph?1000:0)));
  const L=n===1?LB(DEMO_ID):choices[n-2];
  S.campaign={number:n,phase:'brief',leadId:L.id,source:'n17',callCount:0,prepared:false,confirmedRent:false,confirmedFee:false,report:false};S.demo={step:0,err:[],good:0,t0:Date.now()};
  const lead=addLead(L,n===3?'unsure':'novice');Object.assign(lead.owner,{name:lesson.owner,fem:lesson.female});Object.assign(lead,{price:L.price,src:'Учебная CRM · сценарий Давида',hot:false});
  Object.assign(DEMO_DEAL,{owner:lesson.owner,client:lesson.client,clientFrom:'',rent:L.price,deposit:L.price,months:12,from:'1 января',payDay:5,ownerComm:.5,clientComm:0,pets:lesson.details?.pets||'по согласованию с собственником',occupants:2,people:2});
  const previous=CAMPAIGN_PROGRESS.history.find(h=>h.number===n-1);if(previous){S.money=previous.balance??S.money;S.rep=previous.reputation??S.rep;S.excl=previous.exclusives??S.excl;}
  S.deals=n-1;S.t=9*60;CAMPAIGN_PROGRESS.name=S.name;
  const p=campaignPlace();spawnWorld([p.x,p.y]);const r=nearestRoad(p.x,p.y,80);if(r){MYCAR.x=r.qx;MYCAR.y=r.qy;MYCAR.a=Math.atan2(r.dy,r.dx);}campaignRouteMentor();
  modal++;overlay(`<div class="camp-kicker">ЗАЖГИ ГОРОД · ГЛАВА ${n}/10</div><h2>${esc(lesson.title)}</h2><p>${n===1?'Старый Тбилиси. С одним чемоданом и идеей всё только начинается. Теперь вы — агент команды Homes in Georgia. Давид проведёт первую сделку вместе с вами.':'Вы возвращаетесь к Давиду за следующим учебным объектом. Каждый раз — новый собственник и новая ситуация.'}</p><p><b>Маршрут:</b> наставник → звонок → осмотр и 9 фото + видео → объявление → клиент → показ → договор → оплата → ключи → комиссия → отчёт.</p><p class="mut">Учебные ситуации и персонажи взяты из сборки Давида n17; адреса объектов — из нашей карты. Условия и недостатки в сценариях вымышлены и не описывают реальные квартиры.</p><button class="big" id="campaignBegin">${n===1?'Начать историю':'К наставнику'}</button>`);
  $('campaignBegin').onpointerdown=e=>{e.preventDefault();closeOverlay();modal--;campaignSave();toast('Старый город','Подойдите к Давиду — красная кнопка действия');};
}
async function campaignQuestion(question,good,bad,why){say('Давид',question);const c=await choose(shuffle([{t:good,g:1},{t:bad,g:0,why}]));say(S.name,c.t,'me');if(!c.g)sys('Давид: '+why);return c;}
async function campaignBrief(){
  if(modal||dlgState.on||!S.campaign)return;const l=campaignLead(),L=LB(l.id),a=campaignLesson(),split=campaignSplit();
  dlgOpen('Давид · наставник',`Сделка ${S.campaign.number}/10 · ${a.title}`,'#032D6A','Д',null);
  say('Давид',S.campaign.number===1?'Первую сделку покажу я. Дальше будешь повторять сам, а я помогу, когда попросишь. Сильный агент не угадывает: спрашивает, фиксирует и доводит до результата.':'Сегодня твоя очередь. Помни: весь цикл проходит агент, а не кнопка «закрыть сделку».');
  say('Давид',`Наш учебный объект: ${L.addr}. Собственник — ${a.owner}. Комиссия за сдачу — 50% месячной аренды, её платит собственник. Клиенту из нашего канала — 0%.`);
  say('Давид',`Сделки 1–5: 25% агенту / 50% наставнику / 25% платформе. Сделки 6–10: 50/25/25. Сейчас: ${split.agent}/${split.mentor}/${split.platform}. Подпись и ключи сами по себе ещё не означают оплату комиссии.`);
  await choose([{t:'Открыть карточку собственника в CRM'}]);dlgClose();S.campaign.phase='call';S.target=null;campaignSave();openPhone('crm');
}
async function campaignCall(lead){
  if(dlgState.on||modal)return;if(lead.st!=='new')return log('Договорённость уже записана. Продолжайте текущую задачу.');closePhone();const a=campaignLesson(),C=S.campaign,L=LB(lead.id);C.callCount++;S.stats.calls++;S.dayStats.calls++;
  dlgOpen(a.owner,'Учебный звонок · сценарий Давида','#4A5A75',a.owner[0],null);
  if(a.call==='later'&&C.callCount===1){say(a.owner,'Сейчас за рулём. Перезвоните через пять минут.');await campaignQuestion('Собственник занят. Что делаем?','Уточнить удобное время, записать и перезвонить.','Продолжать рассказ про наши услуги.','Не ведём переговоры, когда человеку неудобно. Фиксируем время следующего контакта.');await choose([{t:'Записать звонок и дождаться времени'}]);dlgClose();S.t+=5;C.phase='call';campaignSave();openPhone('crm');return;}
  say(a.owner,'Здравствуйте. Вы по квартире?');
  await campaignQuestion('Представься и сразу объясни условия услуги.',`Здравствуйте! Я ${S.name}, Homes in Georgia / Rent in Tbilisi. За сдачу собственник платит 50% месячной аренды. Мы снимаем фото и видео, публикуем объект и организуем показы.`,'Сначала найдём жильца, а комиссию обсудим потом.','Условия комиссии называют до начала работы, а не после найденного клиента.');
  if(a.call==='terms')await campaignQuestion('Собственник сомневается в комиссии.','Объяснить состав работы: съёмка, публикация, отбор клиентов, показы и сопровождение договора.','Обещать, что комиссия будет меньше, не согласовав это.','Не меняем условия платформы на своё усмотрение. Объясняем услугу.');
  await campaignQuestion('Как получить исходные данные?','Уточнить срок, цену, депозит, жильцов, животных, ограничения, доступ и право на публикацию.','Скопировать всё из старого объявления без проверки.','Ответственность за точность данных остаётся у агента. Всё уточняем у собственника.');
  say(a.owner,`Приезжайте. Фото, видео и публикацию разрешаю. ${a.permission?'Условия понятны.':'Эксклюзив сразу не обещаю — сначала обсудим формат работы.'}`);
  await choose([{t:`Подтвердить съёмку: ${L.addr}, ${fmtT((S.t+75)%1440)}`}]);
  lead.st='agreed';lead.trust=75;lead.appt=now()+75;lead.fixed=true;lead.fixedAt=now();C.phase='shoot';S.demo.step=1;
  sys('CRM: договорённость, условия и время контакта записаны. Объект закреплён до съёмки.');await choose([{t:'Зафиксировать договорённость в CRM и построить маршрут'}]);dlgClose();routeToTask();campaignSave();toast('Давид','Сначала экстерьер, затем квартира. Девять фото и видео-обход.');
}
async function campaignInspect(){
  if(!S.campaign||!INT||dlgState.on||modal)return;const C=S.campaign;if(C.prepared)return;
  dlgOpen('Давид · осмотр перед съёмкой','Шторы → свет → порядок → фото и видео','#032D6A','Д',null);
  await campaignQuestion('Перед съёмкой что проверяем?','Осмотреть квартиру с собственником, открыть шторы, убрать лишнее и закрыть крышку унитаза.','Сразу фотографировать, как есть.','В обучении Давида сначала подготовка, затем съёмка днём при естественном свете.');
  say('Давид','Снимай комнаты, кухню, санузел, вид и экстерьер. Не меньше девяти кадров и один видео-обход. Главный кадр — комната, а не санузел.');
  await choose([{t:'Начать съёмку'}]);dlgClose();C.prepared=true;
}
async function campaignPublication(lead){
  if(S.campaign.phase==='published')return;closePhone();const a=campaignLesson(),L=LB(lead.id),C=S.campaign;
  dlgOpen('Давид · разбор объекта','Цена, данные и публикация','#032D6A','Д',null);
  say('Давид',`Съёмка готова: ${lead.shots.length} фото${lead.video?', видео-обход есть':''}. Теперь проверяем условия глазами клиента.`);
  if(a.asking>a.rent)await campaignQuestion('Собственник хочет выше рынка. Что предложишь?','Сначала спросить о сроках, показать похожие варианты и согласовать цену аргументами.','Сразу пообещать сдать по любой цене.','Цена согласуется с собственником через аналоги и его задачу. Не обещаем гарантированный результат.');
  await campaignQuestion('В архиве похожая карточка.','Сверить адрес, этаж, планировку, собственника и обновить ту же карточку, если это тот же объект.','Создать новую карточку на всякий случай.','Похожие фото ещё не означают ту же квартиру. Не создаём дубли без проверки.');
  await campaignQuestion('Проверь объявление перед публикацией.','Адрес, цена, комиссия, условия, ограничения, главное фото и порядок кадров — всё сверено с собственником.','Опубликовать красивую обложку, условия добавить потом.','Объявление должно быть точным и полным до первой заявки.');
  if(!a.permission)say('Давид','Согласован обычный формат работы. Эксклюзив не ставим, пока собственник явно его не подтвердил.');
  await choose([{t:'Опубликовать проверенное объявление'}]);dlgClose();
  const q=Math.round(lead.shots.reduce((s,x)=>s+(x.q||0),0)/lead.shots.length);lead.q=q;lead.st='published';lead.clientT=null;C.phase='published';S.demo.step=2;S.demo.shotQ=q;S.demo.opT=now()+2;
  S.posts.unshift({id:lead.id,h:headline(L,lead.price),t:now()});S.stats.posts++;S.dayStats.posts++;campaignSave();toast('Объект опубликован','Теперь ждём заявку оператора.');
}
async function campaignHonesty(lead){
  const a=campaignLesson();if(!S.campaign||S.campaign.honesty)return;S.campaign.honesty=true;
  say(lead.client.name,a.question);const c=await choose(shuffle([{t:a.honest,g:1},{t:a.wrong,g:0,why:'На показе говорим проверенные факты и честно обозначаем неизвестное.'}]));say(S.name,c.t,'me');if(!c.g)sys('Давид: '+a.honest);if(a.details?.ans)say('Давид','В учебной ситуации ответ после проверки: '+a.details.ans);
}
async function campaignSettlement(lead){
  const C=S.campaign,D=DEMO_DEAL,a=campaignLesson();dlgOpen('Давид · завершение сделки','Оплата → акт → ключи → комиссия → CRM','#032D6A','Д',null);
  await campaignQuestion('Клиент прислал скрин перевода за аренду и депозит.','Попросить собственника подтвердить фактическое получение денег.','Считать оплату подтверждённой по скриншоту.','Скриншот — не подтверждение поступления денег. Подтверждает получатель.');
  say(a.owner,`Подтверждаю получение: аренда ${money(D.rent)} и депозит ${money(D.deposit)}.`);C.confirmedRent=true;
  await campaignQuestion('Теперь заселяем клиента.','Сфотографировать счётчики, вписать показания в акт, подписать акт и передать ключи.','Отдать ключи, акт оформить потом.','Заселение фиксируется актом и показаниями счётчиков, а не только передачей ключей.');C.keys=true;
  await campaignQuestion('Договор подписан, ключи переданы. Комиссия уже в кошельке?','Нет. Выставить собственнику счёт и дождаться подтверждения оплаты комиссии.','Да, подписи достаточно — начислить деньги.','В версии Давида комиссия начисляется только после подтверждённой оплаты.');
  say(a.owner,`Подтверждаю оплату комиссии: ${money(D.rent*.5)}.`);C.confirmedFee=true;
  await campaignQuestion('Что должно остаться в CRM?','Объект, стороны, условия, показы, договор, акт, подтверждённые оплаты и итог сделки.','Только сумма заработка.','Полный отчёт делает сделку видимой и проверяемой для команды.');C.report=true;
  await choose([{t:'Сдать полный отчёт и завершить учебную сделку'}]);dlgClose();
}
function campaignFinish(){
  const C=S.campaign,d=S.demo,number=C.number,score=Math.max(0,100-d.err.length*7);if(!CAMPAIGN_PROGRESS.completed.includes(number))CAMPAIGN_PROGRESS.completed.push(number);
  const L=LB(C.leadId);if(!CAMPAIGN_PROGRESS.lights.some(l=>l.id===L.id))CAMPAIGN_PROGRESS.lights.push({id:L.id,x:L.ex,y:L.ey});CAMPAIGN_PROGRESS.history=CAMPAIGN_PROGRESS.history.filter(h=>h.number!==number);CAMPAIGN_PROGRESS.history.push({number,title:campaignLesson().title,score,earned:campaignLead().earned,balance:S.money,reputation:S.rep,exclusives:S.excl,errors:d.err});CAMPAIGN_PROGRESS.snapshot=null;campaignStore();if(window.FP?.lightWindow)FP.lightWindow(L);
  modal++;overlay(`<div class="camp-kicker">ЗАЖГИ ГОРОД · ГЛАВА ${number}/10</div><h2>Ещё одно окно зажглось</h2><p><b>${score}/100</b> · ${esc(campaignLesson().title)}</p><p>Договор, подтверждение оплаты, акт, ключи и отчёт в CRM — полный цикл пройден.</p>${d.err.length?'<p class="mut">Давид разобрал ошибки:</p><ul>'+d.err.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p>Давид: «Всё точно. Так и работает агент, которому доверяют».</p>'}<button class="big" id="campaignNext">${number<10?'Следующая учебная сделка':'Обучение завершено · свободный город'}</button><button id="campaignParty">На корпоратив в Joys</button><button id="campaignMenu">В главное меню</button>`);
  $('campaignNext').onpointerdown=()=>{closeOverlay();modal--;if(number<10)campaignStart(S.name,number+1);else{delete S.campaign;delete S.demo;S.nextLead=now()+45;S.deals=10;saveGame(true);toast('Вы агент','Город открыт. Следующая цель — эксклюзивы.');}};
  $('campaignParty').onpointerdown=()=>{const name=S.name;closeOverlay();modal--;corpStart(name);};$('campaignMenu').onpointerdown=()=>{closeOverlay();modal--;startScreen();};
}
function campaignJournal(fromMenu=false){
  if(modal||dlgState.on)return;modal++;overlay(`<h2>Зажги город · обучение Давида</h2><p>Закрыто ${CAMPAIGN_PROGRESS.completed.length}/10 учебных сделок. Первые пять — 25/50/25, следующие пять — 50/25/25.</p><div class="camp-lessons">${DAVID_TRAINING.lessons.map(l=>{const open=l.number===1||CAMPAIGN_PROGRESS.completed.includes(l.number-1)||CAMPAIGN_PROGRESS.completed.includes(l.number);return `<button data-lesson="${l.number}" ${open?'':'disabled'}><b>${CAMPAIGN_PROGRESS.completed.includes(l.number)?'✓':open?'▶':'🔒'} ${l.number}. ${esc(l.title)}</b><small>${esc(l.question)}</small></button>`;}).join('')}</div><button id="journalBack">Назад</button>`);$('journalBack').onclick=()=>{closeOverlay();modal--;if(fromMenu)startScreen();};document.querySelectorAll('[data-lesson]:not(:disabled)').forEach(b=>b.onclick=()=>{const name=S.name||CAMPAIGN_PROGRESS.name||'Сандро';closeOverlay();modal--;campaignStart(name,Number(b.dataset.lesson));});
}
function campaignHelp(){
  if(!S.campaign||modal||dlgState.on)return;const C=S.campaign,l=campaignLead();if(C.phase==='brief')return campaignBrief();
  dlgOpen('Давид · подсказка по текущей задаче',campaignLesson().title,'#032D6A','Д',null);const tips={call:'Открой телефон → CRM → карточка собственника → позвонить. Представься, объясни комиссию, уточни условия и разрешение на съёмку.',shoot:'На улице сними экстерьер. В квартире — подготовка, все комнаты, минимум девять фото и видео. Выход и собственник доступны в меню квартиры.',published:'После публикации ждём заявку оператора. Клиенту уточняем условия и согласуем время с собственником до подтверждения показа.'};say('Давид',tips[C.phase]||(l?.st==='showing'?'Проверь время показа. Приезжай к подъезду вместе с клиентом и собственником. Не обещай то, что не проверено.':'Доведи сделку до подтверждённых оплат и полного отчёта.'));choose([{t:'Понятно, продолжаю'}]).then(()=>dlgClose());
}
function campaignText(){const C=S.campaign,l=campaignLead();if(C.phase==='brief')return 'Пролог · Старый город. Подойдите к Давиду, наставнику.';if(C.phase==='call')return `Обучение ${C.number}/10 · CRM → ${campaignLesson().owner} → звонок собственнику.`;return `Учебная сделка ${C.number}/10 · ${demoMission()}`;}
function campaignTick(dt){const on=!!S.campaign&&!S.party;$('mentorHelp').style.display=on?'':'none';if(on&&!modal&&!dlgState.on&&!INT){campaignSaveT+=dt;if(campaignSaveT>12){campaignSaveT=0;campaignSave();}if(S.campaign.phase==='brief'){const p=campaignPlace();ensureNPC('david-mentor',p.x+1.4,p.y+.4,{shirt:'#746452',hair:'#564239',skin:'#d8b39a',pants:'#2b3440'},'Давид · наставник');}}}
const mentorHelp=document.createElement('button');mentorHelp.id='mentorHelp';mentorHelp.textContent='Давид · помощь';mentorHelp.style.cssText='position:fixed;top:max(76px,env(safe-area-inset-top));left:12px;z-index:12;display:none;min-height:42px;padding:10px 14px;border-radius:12px;border:1px solid #ffffff70;background:#032d6ae8;color:white;font:600 12px Montserrat';document.body.appendChild(mentorHelp);mentorHelp.onpointerdown=e=>{e.preventDefault();e.stopPropagation();campaignHelp();};
const campStyle=document.createElement('style');campStyle.textContent='.camp-kicker{color:#e3172d;font:800 11px Montserrat;letter-spacing:.16em}.camp-lessons{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.camp-lessons button{padding:14px;text-align:left;border:1px solid #ccd5df;border-radius:12px;min-height:70px;background:#f3f6fb}.camp-lessons small{display:block;margin-top:6px}.camp-lessons button:disabled{opacity:.45}.busy #mentorHelp,.inapt #mentorHelp{display:none!important}@media(max-width:500px){.camp-lessons{grid-template-columns:1fr}#mentorHelp{top:100px}}';document.head.appendChild(campStyle);

function oldTownPoint(x,z){const d=window.CAMPAIGN_LANDMARKS.projection,phi=d.phi,c=Math.cos(phi),s=Math.sin(phi),e=(x+37)*c+(z+21)*s,n=-(-(x+37)*s+(z+21)*c),k=Math.cos(41.6895*Math.PI/180)*111320;return P(d.anchor.lat+n/110540,d.anchor.lon+e/k);}
function campaignLandmarkAt(x,y){if(!window.CAMPAIGN_LANDMARKS)return false;return [[-118,238,9],[-90,230,9],[-67,223,9],[-46,238,9],[-28,256,9],[-11,271,9],[8,266,9],[29,256,9],[50,246,9],[70,232,9],[43,200,12],[-318,290,12],[145,-91,18]].some(([ox,oz,r])=>{const p=oldTownPoint(ox,oz);return hyp(x-p[0],y-p[1])<r;});}
