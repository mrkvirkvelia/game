// Joys. Match results belong to the player, independent of the story save.
const JoysPrizes=(()=>{
 const games={pool:'Бильярд · Восьмёрка',pong:'Пинг-понг',ttt:'Крестики-нолики',snake:'Змейка',bricks:'Арканоид',platform:'Монетный герой',tanks:'Танки'}
 const key='hge.joys.results.1',art='./shaumaucher.webp'
 let memory={next:3,matches:[]},volatile=false
 function read(){
   try{if(!volatile){const raw=localStorage.getItem(key);if(raw){const db=JSON.parse(raw);if(Array.isArray(db.matches)&&Number.isSafeInteger(db.next))memory=db}}}catch{volatile=true}
   return memory
 }
 function owner(name){
  const id=window.Telegram?.WebApp?.initDataUnsafe?.user?.id
  return id?'tg:'+id:'agent:'+name.trim().normalize().toLowerCase()
 }
 const date=r=>new Date(r.time).toLocaleString('ru-RU',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
 const results=name=>read().matches.filter(r=>r.owner===owner(name))
 function record(game,outcome,score){
  if(!S.party||!Object.hasOwn(games,game))return
  const db=read(),name=S.name||'Агент'
  db.lastName=name
  const row={game,score,name,owner:owner(name),time:Date.now(),outcome,no:outcome==='win'?db.next++:null}
  db.matches.unshift(row)
  try{localStorage.setItem(key,JSON.stringify(db));volatile=false}catch{volatile=true}
  if(row.no)open('prize',name,row,true)
 }
 const dlg=document.createElement('dialog');dlg.id='joyPrizes';dlg.setAttribute('aria-label','Соревнования и награды Joys')
 document.body.append(dlg)
 const styles=document.createElement('style')
 styles.textContent=`
 #joyPrizes{margin:auto;padding:0;border:none;overflow:hidden;border-radius:21px;background:#f3f6fb;color:#0b2c57;width:min(680px,calc(100vw - 28px - env(safe-area-inset-left) - env(safe-area-inset-right)));max-height:calc(100dvh - 24px);font:500 15px/1.35 system-ui,sans-serif;box-shadow:0 16px 70px #0005;touch-action:pan-y}
 #joyPrizes[open]{display:flex;flex-direction:column}
 #joyPrizes::backdrop{background:#031428ba;backdrop-filter:blur(5px)}
 #joyPrizes *{box-sizing:border-box}
 #joyPrizes header,#joyPrizes .jrline,#joyPrizes footer{display:flex;align-items:center;gap:10px;justify-content:space-between}
 #joyPrizes header{background:#032d6a;color:white;padding:12px 18px;flex:none}
 #joyPrizes header strong{font-size:19px}
 #joyPrizes button,#joyPrizes a{font:700 14px system-ui;cursor:pointer;min-height:40px;display:inline-flex;align-items:center;justify-content:center;background:white;border:1px solid #dce3ef;padding:9px 14px;border-radius:11px;color:#0a326b;text-decoration:none;touch-action:manipulation}
 #joyPrizes button:active{opacity:.72}
 #joyPrizes header button{border:none;background:#ffffff20;color:white;font-size:21px;padding:4px 12px}
 #joyPrizes .jrbody{overflow:auto;min-height:0;padding:16px;overscroll-behavior:contain;touch-action:pan-y}
 #joyPrizes .jrline{border-bottom:1px solid #d5dfed;min-height:54px;padding:10px 0;text-align:left;width:100%;border-radius:0;background:transparent;border-width:0 0 1px}
 #joyPrizes small,.jrCard small{display:block;color:#536782;font-size:12px;font-weight:500;margin-top:3px}
 #joyPrizes .jrwin{color:#087452;font-weight:800;white-space:nowrap}
 #joyPrizes .jrhero{display:grid;grid-template-columns:38% 1fr;gap:16px;text-align:left;width:100%;padding:11px;margin-bottom:6px}
 #joyPrizes img,.jrCard img{width:100%;border-radius:9px;display:block}
 #joyPrizes .jrticket{max-width:100%;width:auto;max-height:calc(100dvh - 168px);min-height:95px;margin:auto;object-fit:contain}
 #joyPrizes footer{justify-content:center;flex-wrap:wrap;margin-top:12px}
 #joyPrizes .blue,#jrOpen{background:#1057bc;color:white;border:0}
 #joyPrizes .jrnote{margin:6px 0 0;font-size:13px;text-align:center;overflow-wrap:anywhere}
 #joyPrizes .jrnote.err{color:#b72236}
 #joyPrizes .jrlabel{font-weight:800;font-size:12px;letter-spacing:1.4px;color:#486387;margin:18px 0 4px}
 .jrCard img{margin:8px 0}
 #startPrizes{background:#123961;color:white;border:0;padding:13px;border-radius:13px;font-size:15px;font-weight:750;width:100%;cursor:pointer}
 @media(max-height:480px){#joyPrizes header{padding:6px 12px}#joyPrizes .jrbody{padding:9px 14px}#joyPrizes footer{margin-top:7px}#joyPrizes .jrticket{max-height:calc(100dvh - 160px)}}
 `
 document.head.append(styles)
 let previous
 function close(){if(!dlg.open)return;dlg.close();modal--;previous?.focus?.({preventScroll:true})}
 dlg.addEventListener('cancel',e=>{e.preventDefault();close()})
 addEventListener('keydown',e=>{if(dlg.open){e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();close()}}},true)
 for(const k of ['touchstart','touchmove','touchend','pointerdown','pointerup','click'])dlg.addEventListener(k,e=>e.stopPropagation())
 function open(page='list',name=S.name||'Агент',row=null,fresh=false){
  const rows=results(name),wins=rows.filter(r=>r.no)
  const ticket=page==='prize',wallet=page==='wallet'
  const title=ticket?(fresh?'Победа! Шаурмаучер № '+row.no:row?'Шаурмаучер № '+row.no:'Образец приза'):wallet?'Мои награды · '+wins.length:'Соревнования · Joys'
  const line=r=>'<strong>'+games[r.game]+'</strong><small>'+esc(date(r))+' · '+esc(r.score)+'</small>'
  let html=''
  if(ticket){
   html='<img class="jrticket" alt="Шаурмаучер на одну шаурму" src="'+art+'"><p class="jrnote">'+(row?esc(row.name)+' · '+games[row.game]+' · '+date(row):'Выиграйте в бильярд или в одну из шести игр на приставке в Joys.')+'</p><footer><button data-j="list">Соревнования</button><button class="blue" data-j="wallet">Мои награды</button>'+(row?'<button data-j="share">Поделиться</button>':'')+'</footer>'
  }else{
   html='<button class="jrhero" data-j="'+(wallet?'sample':'wallet')+'"><img src="'+art+'" alt=""><span><strong>'+esc(name)+' · '+(wallet?'Посмотреть приз':'Мои награды · '+wins.length)+'</strong><small>За каждую победу в Joys — один Шаурмаучер на одну шаурму.</small></span></button>'
   if(wallet)html+='<button data-j="list">Соревнования</button>'
   else html+='<div class="jrlabel">ИГРЫ И ПОБЕДЫ</div>'+Object.entries(games).map(([id,title])=>{
    const all=rows.filter(r=>r.game===id),won=all.filter(r=>r.no)
    return '<div class="jrline"><span>'+title+'<small>Матчей · '+all.length+'　Побед · '+won.length+'</small></span>'+(won.length?'<button data-j="'+won[0].no+'">Шаурмаучер № '+won[0].no+'</button>':'<small>Приз за победу</small>')+'</div>'
   }).join('')
   html+='<div class="jrlabel">'+(wallet?'ВЫИГРАННЫЕ ВАУЧЕРЫ':'ИСТОРИЯ МАТЧЕЙ')+'</div>'
   const shown=wallet?wins:rows
   html+=shown.length?shown.map(r=>r.no?'<button class="jrline" data-j="'+r.no+'"><span>'+line(r)+'</span><span class="jrwin">Шаурмаучер № '+r.no+' ›</span></button>':'<div class="jrline"><span>'+line(r)+'</span><span>'+(r.outcome==='draw'?'Ничья':'Поражение')+'</span></div>').join(''):'<p>Пока пусто. Откройте «Корпоратив» и выберите занятие в Joys.</p>'
   html+='<small>Результаты этого профиля хранятся в этом браузере.</small>'
  }
  dlg.innerHTML='<header><strong>'+title+'</strong><button aria-label="Закрыть награды" data-j="close">×</button></header><div class="jrbody">'+html+(volatile?'<p class="jrnote err">Не удалось сохранить результат на устройстве. Он доступен до закрытия страницы.</p>':'')+'</div>'
  if(!dlg.open){previous=document.activeElement;modal++;dlg.showModal()}
  dlg.querySelector('.jrbody').scrollTop=0
  if(row){
   const img=dlg.querySelector('img'),share=dlg.querySelector('[data-j=share]')
   share.disabled=true
   const raw=new Image()
   raw.onload=()=>{
    const c=document.createElement('canvas');c.width=raw.width;c.height=raw.height
    const g=c.getContext('2d');g.drawImage(raw,0,0);g.scale(c.width/1836,c.height/856)
    g.fillStyle='#fff';g.font='bold 58px system-ui';g.fillText('№ '+row.no+'   ·   '+row.name,80,705,1000)
    g.font='38px system-ui';g.fillText('Joys  /  '+games[row.game]+'  /  '+date(row).split(',')[0],80,786,1000)
    img.src=c.toDataURL('image/jpeg',.95)
    c.toBlob(blob=>{if(!blob)return;share.disabled=false;share.onclick=async()=>{
     const file=new File([blob],'Joys-'+row.no+'.jpg',{type:blob.type})
     try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return}}catch(e){if(e.name==='AbortError')return}
     const a=document.createElement('a');a.href=img.src;a.download=file.name;a.click()
    }},'image/jpeg',.95)
   };raw.src=art
  }
  dlg.onclick=e=>{
   const k=e.target.closest('[data-j]')?.dataset.j
   if(!k||k==='share')return
   if(k==='close')return close()
   if(k==='list'||k==='wallet')return open(k,name)
   open('prize',name,wins.find(r=>r.no===Number(k)))
  }
 }
 function profile(body){
  const wins=results(S.name).filter(r=>r.no),card=document.createElement('div')
  card.className='card jrCard'
  card.innerHTML='<h4>Мои награды · '+wins.length+'</h4>'+(wins.length?'<img src="'+art+'" alt="Шаурмаучер"><p>Шаурмаучер № '+wins[0].no+' · '+games[wins[0].game]+'</p>':'<p>Выиграйте Шаурмаучер на корпоративе в Joys.</p>')+'<button class="btn" id="jrOpen">Мои награды</button><button class="btn s">Соревнования</button>'
  card.querySelector('button').onclick=()=>open('wallet');card.lastChild.onclick=()=>open()
  body.prepend(card)
 }
 return {record,open,profile,last:()=>read().lastName||''}
})()
