/* David's fifteen-frame corporate assignment, adapted to the existing Joys hall. */
const JOYS_PHOTO_TASKS=[
 ['Вывеска','Снимите Joys с улицы: понятно, куда приехала команда.','street'],
 ['Вход с улицы','Покажите дверь и пространство вокруг входа.','street'],
 ['Общий план зала','Отойдите ко входу: столы и синий свет в одном кадре.','hall'],
 ['Бильярдный стол','Зелёное сукно, шары и лампа над столом.','pool'],
 ['Деталь интерьера','Подойдите ближе к светильнику или детали обстановки.','detail'],
 ['Первый удар','Сыграйте разбитие в пуле и снимите стол после него.','strike'],
 ['Реакция после удара','Коллеги у стола: не только шары, но и люди.','people'],
 ['Игровой уголок','Экран, PlayStation и геймпады — что происходит вечером.','console'],
 ['Разговор за столом','Напитки, еда и разговор команды.','table'],
 ['Тост','Возьмите напиток и снимите тёплый момент вечера.','toast'],
 ['Портрет коллеги','Подойдите к коллеге, держите камеру ровно.','portrait'],
 ['Второй портрет','Другой человек и другой ракурс.','portrait2'],
 ['Наставник с новичком','Два человека в кадре — история, а не только интерьер.','pair'],
 ['Команда вместе','Соберите коллег в центре зала и снимите общий кадр.','team'],
 ['Финал вечера','Закончите серию общим планом, который передаёт настроение.','final']
];
let partyPhotoActive=false;
function partyGetAlbum(){if(S.party.album)return S.party.album;try{const d=JSON.parse(localStorage.getItem('zazhgi-joys-album-v1')||'null');if(d&&d.name===S.name&&Array.isArray(d.shots)&&d.shots.length<=15){S.party.album={shots:d.shots,cover:d.cover??null};return S.party.album;}}catch(e){}return S.party.album={shots:[],cover:null};}
function partySaveAlbum(){try{localStorage.setItem('zazhgi-joys-album-v1',JSON.stringify({name:S.name,...S.party.album}));}catch(e){toast('Альбом','На устройстве недостаточно места. Кадры доступны до закрытия страницы.');}}

function partyStory(){
  if(modal)return;modal++;const album=partyGetAlbum();
  overlay(`<h2>Вечер команды · 15 кадров</h2><p>Задание Давида: по серии должно быть понятно, где мы, что происходило и кто был рядом. Готово ${album.shots.filter(Boolean).length}/15.</p><div class="camp-lessons">${JOYS_PHOTO_TASKS.map(([name,desc],i)=>`<button data-jshot="${i}"><b>${album.shots[i]?'✓':'○'} ${i+1}. ${esc(name)}</b><small>${esc(desc)}</small></button>`).join('')}</div><div class="gfoot"><button id="joysAlbum">Альбом и обложка</button><button id="joysStoryBack">Вернуться в зал</button></div>`);
  $('joysStoryBack').onpointerdown=()=>{closeOverlay();modal--;};$('joysAlbum').onpointerdown=()=>{closeOverlay();modal--;partyAlbum();};
  document.querySelectorAll('[data-jshot]').forEach(b=>b.onpointerdown=()=>{const i=Number(b.dataset.jshot);album.active=i;partyPhotoActive=true;closeOverlay();modal--;if(JOYS_PHOTO_TASKS[i][2]==='street'&&PARTY_ROOM)leavePartyRoom();toast(JOYS_PHOTO_TASKS[i][0],JOYS_PHOTO_TASKS[i][1],3500);});
}
function partyPhotoCapture(){
  if(modal||dlgState.on||!partyPhotoActive||!S.party)return;const a=S.party.album,i=a.active,task=JOYS_PHOTO_TASKS[i],kind=task[2];
  if(kind==='street'&&PARTY_ROOM)return toast('Нужен кадр с улицы','Выйдите из Joys.');if(kind!=='street'&&!PARTY_ROOM)return toast('Нужен кадр внутри','Войдите в Joys.');
  if(kind==='street'&&hyp(PL.x-S.party.ex,PL.y-S.party.ey)>18)return toast('Подойдите к Joys','Снимите вход и здание с улицы.');
  if(kind==='strike'&&(!joyPool||joyPool.shots<1))return toast('Сначала разбитие','Занятия → бильярд → сделайте первый удар.');
  if(kind==='toast'&&!S.party.drink)return toast('Возьмите напиток','У столика выберите напиток для тоста.');
  if(kind==='team'&&window.FP?.partyGather)FP.partyGather();
  let q=60,tips=[];if(Math.abs(FP.pitch)<.12)q+=15;else tips.push('Выровняйте горизонт');
  if(PARTY_ROOM){const targets={pool:[-2,1],strike:[-2,1],console:[4.25,5.21],table:[1.5,3.8],toast:[1.5,3.8],portrait:[4.6,1.2],portrait2:[4,1.5],people:[4.6,1.2],pair:[4.3,1.4],team:[2.7,1.5],detail:[.85,-1.2],hall:[0,0],final:[0,0]},t=targets[kind];if(t){const dx=t[0]-PARTY_ROOM.x,dz=t[1]-PARTY_ROOM.z,d=hyp(dx,dz),angle=Math.abs(angDiff(FP.yaw,Math.atan2(dz,dx)));if(angle<.62)q+=15;else return toast('Поверните камеру к сюжету',task[1]);if(d>.7&&d<8)q+=10;else tips.push('Подберите расстояние');}}
  const img=PARTY_ROOM?FP.partySnap():FP.snap();if(!img)return toast('Камера загружается','Попробуйте ещё раз через секунду.');
  modal++;overlay(`<h2>${i+1}. ${esc(task[0])}</h2><img src="${img}" style="display:block;max-width:100%;max-height:45dvh;margin:auto;border-radius:10px"><p>Композиция ${q}/100${tips.length?' · '+tips.join(' · '):' · хороший кадр'}</p><button id="storyKeep" class="big">В альбом</button><button id="storyRetake">Переснять</button>`);
  $('storyRetake').onpointerdown=()=>{closeOverlay();modal--;};$('storyKeep').onpointerdown=()=>{a.shots[i]={name:task[0],img,q};partySaveAlbum();closeOverlay();modal--;partyPhotoActive=false;toast('Кадр сохранён',`${a.shots.filter(Boolean).length}/15 · продолжить через «Занятия»`);};
}
function partyAlbum(){const a=partyGetAlbum();modal++;const count=a.shots.filter(Boolean).length;overlay(`<h2>Альбом вечера · ${count}/15</h2><p>Выберите обложку. ${count===15?'Серия готова! Средняя оценка '+Math.round(a.shots.reduce((s,x)=>s+x.q,0)/15)+'/100.':'Продолжайте снимать историю вечера.'}</p><div class="gal">${a.shots.map((s,i)=>s?`<button data-cover="${i}" style="padding:3px;border:${a.cover===i?'3px solid #e3172d':'1px solid #ccd5df'}"><img src="${s.img}" alt="${esc(s.name)}"><small>${esc(s.name)}</small></button>`:'').join('')}</div><p id="coverName">${a.cover===null?'Обложка пока не выбрана':'Обложка: '+esc(a.shots[a.cover].name)}</p><button id="albumBack">К заданиям</button>`);document.querySelectorAll('[data-cover]').forEach(b=>b.onpointerdown=()=>{a.cover=Number(b.dataset.cover);partySaveAlbum();closeOverlay();modal--;partyAlbum();});$('albumBack').onpointerdown=()=>{closeOverlay();modal--;partyStory();};}
function realCorporateCamera(){
 if(!window.openJoysCamera){location.href='corporate-camera.html?corp';return}
 modal++
 openJoysCamera(()=>{modal--})
}
const partyPhotoControls=document.createElement('div');partyPhotoControls.id='partyPhotoControls';partyPhotoControls.style.cssText='position:fixed;right:12px;bottom:155px;z-index:14;display:none;gap:8px;align-items:center';partyPhotoControls.innerHTML='<button id="partyPhotoStop" style="min-height:44px">Закрыть камеру</button><button id="partyPhotoShutter" style="min-height:54px;padding:12px 20px;border-radius:16px;border:2px solid white;background:#e3172d;color:white;font-weight:700">◉ Снять кадр</button>';document.body.appendChild(partyPhotoControls);$('partyPhotoStop').onpointerdown=e=>{e.preventDefault();partyPhotoActive=false;};$('partyPhotoShutter').onpointerdown=e=>{e.preventDefault();e.stopPropagation();partyPhotoCapture();};
function partyStoryTick(){if(!S.party)partyPhotoActive=false;partyPhotoControls.style.display=partyPhotoActive&&!modal&&!dlgState.on?'flex':'none';}

// Access the real phone camera without leaving the hall.
(()=>{
 const btn=document.createElement('button')
 btn.id='joysLens'
 btn.type='button'
 btn.innerHTML='📷 <span>Камера телефона</span>'
 btn.setAttribute('aria-label','Камера телефона')
 $('partyChoose').before(btn)
 btn.addEventListener('touchend',e=>e.stopPropagation(),{passive:true})
 btn.onclick=e=>{
   e.stopPropagation()
   if(PARTY_ROOM&&!modal&&!phoneOn&&!dlgState.on)realCorporateCamera()
 }
 const css=document.createElement('style')
 css.textContent=`
 #joysLens{pointer-events:auto;touch-action:manipulation;border:1px solid #ffebae;border-radius:12px;color:#17253b;background:#ffda8f;padding:10px 14px;font:700 13px Montserrat,sans-serif;min-height:44px}
 #partyHud>div:last-child{flex-wrap:wrap;justify-content:flex-end}
 @media(max-width:900px){#partyHud>div:first-child{display:none}#partyHud>div:last-child{width:100%;justify-content:flex-start}#partyHud #partyExit{margin-left:auto}}
 @media(max-width:740px){#partyHud button{padding:8px;font-size:11px;min-height:44px}#partyHud>div:last-child{gap:4px!important}}
 `
 document.head.append(css)
})()
