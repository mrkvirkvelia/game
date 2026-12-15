(()=>{
let dialog,finish
window.openJoysCamera=(exit)=>{
if(dialog?.open)return
finish=exit
if(!dialog){
dialog=document.createElement('dialog')
dialog.style.cssText='padding:0;border:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;background:#0a1425'
document.body.append(dialog)
const root=document.createElement('div').attachShadow({mode:'open'})
dialog.append(root.host)
root.innerHTML="<style>\n#corp{position:fixed;inset:0;z-index:200;background:#0f1013;color:var(--st,#ece7dd);font-family:'Golos Text',system-ui,sans-serif;-webkit-tap-highlight-color:transparent}\n#corp[hidden],#corp .cp[hidden],#corp [hidden]{display:none!important}\n#corp .cp{position:absolute;inset:0;display:flex;flex-direction:column}\n#corp button{font:inherit;cursor:pointer}\n.cpHead{display:flex;align-items:center;gap:10px;padding:calc(12px + env(safe-area-inset-top,0px)) 16px 10px}\n.cpHead h2{margin:0;font-size:17px;font-weight:700;flex:1;letter-spacing:.01em}\n.cpX{color:#ece7dd;width:40px;height:40px;border-radius:12px;border:1px solid rgba(236,231,221,.16);background:#1b1d21;display:grid;place-items:center;flex:none}\n.cpBody{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:4px 16px calc(24px + env(safe-area-inset-bottom,0px))}\n.cpCard{background:#1b1d21;border:1px solid rgba(236,231,221,.12);border-radius:16px;padding:16px;margin:0 0 12px}\n.cpEp{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#f2c27b;font-weight:600}\n.cpBig{font-size:24px;font-weight:700;line-height:1.2;margin:6px 0 8px}\n.cpP{font-size:15px;line-height:1.45;color:#bfb8ac;margin:0 0 10px}\n.cpIn{width:100%;box-sizing:border-box;min-height:50px;border-radius:12px;border:1px solid rgba(236,231,221,.22);background:#121316;color:#ece7dd;font:500 17px 'Golos Text',system-ui;padding:12px 14px;margin:4px 0 12px}\n.cpBtn{color:#ece7dd;min-height:50px;width:100%;border-radius:14px;border:1px solid rgba(236,231,221,.16);background:#2a2d33;font-weight:600;font-size:16px;display:flex;align-items:center;justify-content:center;gap:10px;margin:0 0 10px;padding:0 16px}\n.cpBtn.pri{background:#f2c27b;color:#17130c;border-color:#f2c27b}\n.cpBtn.tg{background:#2b9ee0;border-color:#2b9ee0;color:#fff}\n.cpBtn:disabled{opacity:.45}\n.cpProg{display:flex;align-items:center;gap:14px}\n.cpRing{width:64px;height:64px;flex:none}\n.cpGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}\n.cpSlot{color:#ece7dd;position:relative;aspect-ratio:3/4;border-radius:12px;border:1px dashed rgba(236,231,221,.22);background:#141518;overflow:hidden;padding:0;text-align:left}\n.cpSlot img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n.cpSlot .n{position:absolute;left:7px;top:6px;font-size:12px;font-weight:700;color:#f2c27b;text-shadow:0 1px 3px #000}\n.cpSlot .t{position:absolute;left:7px;right:7px;bottom:7px;font-size:11.5px;line-height:1.25;color:#ece7dd;text-shadow:0 1px 3px #000}\n.cpSlot.done{border:1px solid rgba(242,194,123,.6)}\n.cpSlot.sent::after{content:'✓';position:absolute;right:6px;top:5px;width:20px;height:20px;border-radius:10px;background:#2b9ee0;color:#fff;font-size:12px;display:grid;place-items:center}\n.cpTips{margin:0;padding-left:18px;font-size:14px;line-height:1.5;color:#bfb8ac}\n.cpTips b{color:#ece7dd}\n.cpSmall{font-size:12.5px;color:#8f897f;line-height:1.4}\n/* camera */\n#cpCam{background:#000}\n#cpVid{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}\n#cpVid.mir{transform:scaleX(-1)}\n#cpOver{position:absolute;inset:0;pointer-events:none}\n#cpTop{position:absolute;left:0;right:0;top:0;padding:calc(10px + env(safe-area-inset-top,0px)) 12px 18px;background:linear-gradient(rgba(0,0,0,.65),transparent);display:flex;gap:10px;align-items:flex-start}\n#cpTask{flex:1;min-width:0}\n#cpTask .k{font-size:12px;color:#f2c27b;font-weight:700;letter-spacing:.06em;text-transform:uppercase}\n#cpTask .h{font-size:16px;font-weight:700;margin-top:2px}\n#cpTask .d{font-size:13px;color:#d9d3c8;margin-top:2px;line-height:1.35}\n#cpHint{position:absolute;left:50%;transform:translateX(-50%);top:calc(116px + env(safe-area-inset-top,0px));max-width:calc(100% - 32px);padding:9px 14px;border-radius:20px;font-size:15px;font-weight:600;background:rgba(20,21,24,.78);border:1px solid rgba(255,255,255,.18);display:flex;gap:8px;align-items:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background .2s}\n#cpHint.ok{background:rgba(34,120,70,.85);border-color:rgba(120,230,160,.5)}\n#cpHint.warn{background:rgba(150,92,20,.88);border-color:rgba(255,200,120,.5)}\n#cpHint .dot{width:9px;height:9px;border-radius:5px;background:currentColor;flex:none}\n#cpMeters{position:absolute;right:12px;top:calc(160px + env(safe-area-inset-top,0px));display:flex;flex-direction:column;gap:6px}\n.cpM{font-size:11.5px;font-weight:600;padding:4px 8px;border-radius:9px;background:rgba(20,21,24,.7);border:1px solid rgba(255,255,255,.14);display:flex;gap:6px;align-items:center}\n.cpM i{width:8px;height:8px;border-radius:4px;background:#7c7;display:inline-block}\n.cpM.w i{background:#f0a43a}.cpM.b i{background:#e5533d}\n#cpBar{position:absolute;left:0;right:0;bottom:0;padding:16px 22px calc(18px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;justify-content:space-between;background:linear-gradient(transparent,rgba(0,0,0,.7))}\n.cpRound{width:52px;height:52px;border-radius:26px;border:1px solid rgba(255,255,255,.3);background:rgba(20,21,24,.6);display:grid;place-items:center;color:#fff}\n#cpShut{width:78px;height:78px;border-radius:39px;border:4px solid #fff;background:rgba(255,255,255,.18);padding:0;display:grid;place-items:center}\n#cpShut span{width:60px;height:60px;border-radius:30px;background:#fff;display:block;transition:transform .1s}\n#cpShut:active span{transform:scale(.88)}\n#cpShut.ok{border-color:#7ee2a0}\n#cpFlash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .25s}\n#cpNoCam{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;padding:24px;background:#0f1013}\n/* review */\n#cpRev{background:#0f1013}\n#cpRevImg{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:0 12px}\n#cpRevImg img{max-width:100%;max-height:100%;border-radius:12px;object-fit:contain}\n#cpRevPanel{padding:12px 16px calc(14px + env(safe-area-inset-bottom,0px))}\n.cpChecks{display:grid;gap:6px;margin:0 0 12px}\n.cpChk{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.35}\n.cpChk i{flex:none;width:20px;height:20px;border-radius:10px;display:grid;place-items:center;font-style:normal;font-size:12px;font-weight:700;margin-top:1px}\n.cpChk.ok i{background:#1f6f45;color:#bff3d2}.cpChk.w i{background:#7a5214;color:#ffe0b0}\n.cpStars{font-size:20px;letter-spacing:2px;color:#f2c27b}\n.cpRow{display:flex;gap:10px}.cpRow .cpBtn{flex:1}\n/* share fallback list */\n.cpSave{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}\n.cpSave img{width:100%;border-radius:10px;display:block}.cpPick{position:relative;border-radius:12px;border:2px solid transparent;padding:0;background:none;overflow:hidden}.cpPick.on{border-color:#2b9ee0}.cpPick .tk{position:absolute;right:6px;top:6px;width:24px;height:24px;border-radius:12px;background:rgba(0,0,0,.55);border:2px solid #fff;color:#fff;font-size:13px;display:grid;place-items:center}.cpPick.on .tk{background:#2b9ee0}.cpPick .lb{position:absolute;left:6px;bottom:6px;font-size:11.5px;font-weight:600;color:#fff;text-shadow:0 1px 3px #000}\n/* start screen + menu entry */\n.corpGo{display:flex!important;align-items:center;gap:10px;background:#2b2418!important;border-color:rgba(242,194,123,.55)!important;color:#f2c27b!important}\n.corpGo small{margin-left:auto;color:#ece7dd;font-weight:600}\n#corpChip{position:fixed;z-index:58;left:max(12px,env(safe-area-inset-left,0px));bottom:calc(190px + env(safe-area-inset-bottom,0px));padding:8px 12px;border-radius:14px;background:rgba(43,36,24,.9);border:1px solid rgba(242,194,123,.55);color:#f2c27b;font:600 13px 'Golos Text',system-ui;display:flex;gap:7px;align-items:center}\n#corpChip[hidden]{display:none}\n@keyframes cpPop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}\n.cpWin{animation:cpPop .5s ease-out}\n\n*{box-sizing:border-box}\n#corp{background:#0a1425;color:#fff;left:0;top:0;padding:0}\n#corp .cp{padding:var(--T,env(safe-area-inset-top,0px)) var(--R,env(safe-area-inset-right,0px)) var(--B,env(safe-area-inset-bottom,0px)) var(--L,env(safe-area-inset-left,0px))}\n.cpHead{padding:8px 16px}\n.cpBody{overscroll-behavior:contain;touch-action:pan-y}\n.cpCard,#quick{background:#14243b;border-radius:16px}\n#quick{padding:16px;margin-bottom:12px}\n#hint{margin-top:6px;color:#dae6f8}\n#choices{display:grid;grid-template-columns:1fr 1fr;gap:10px}\n#choices label{position:relative;overflow:hidden;cursor:pointer;font-weight:700;padding:0 5px}\n#choices input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}\n#choices label:focus-within{outline:2px solid #90caf9}\n#cpNoCam{overflow:auto;justify-content:safe center;padding:calc(12px + var(--T,env(safe-area-inset-top))) 20px 20px;z-index:20}\n#cpNoCam>*{flex-shrink:0}\n#cpTop{padding-top:calc(8px + var(--T,env(safe-area-inset-top,0px)))}\n#cpTop,#cpBar{left:var(--L,env(safe-area-inset-left,0px));right:var(--R,env(safe-area-inset-right,0px))}\n#cpHint{top:calc(100px + var(--T,env(safe-area-inset-top,0px)))}\n@media(max-height:490px){#cpMeters{display:none}#cpHint{font-size:13px}}\n#cpRevPanel{padding:6px 12px}\n@media(max-height:490px){#cpRev{display:grid!important;grid-template-columns:1fr 1fr;grid-template-rows:auto minmax(0,1fr)}#cpRev .cpHead{grid-column:1/-1}#cpRevPanel{overflow:auto}#cpRevImg{overflow:hidden}#cpRevPanel button{font-size:14px;padding:4px}}\n\n#corp,#cpRev,#cpNoCam{background:#021e48;color:white}\n#corp .cpBody{width:100%;max-width:960px;margin:auto}\n.cpHead{border-bottom:1px solid #204372;margin-bottom:8px}\n.homes{font:950 19px Arial;letter-spacing:.03em;margin-right:16px}.homes i{color:#ff203b;font-style:normal}\n#quick,.cpCard{background:#082f65;border:1px solid #24528f}\n#corp .cpBtn,#corp .cpX,#retry{background:#0b438d;color:white;border:1px solid #3866a0;border-radius:12px;font-weight:650}\n#corp .pri{background:#e51735;border-color:#f52b49;color:white}\n#corp .cpEp,#corp .cpSmall,#corp .cpP,#corp #hint,#cpTask .k,#corp .cpTips,#corp .cpSlot .t{color:#d3e5ff}\n#corp .cpSmall{font-size:14px}#corp .cpEp{font-size:14px;color:white}\n#task{border-left:4px solid #ff213f;padding-left:9px}\n#corp .cpSlot{background:#021e48;border-color:#3f689b}\n#corp .cpSlot .n,#corp .cpStars{color:white}\n#corp .cpSlot.done{border-color:#6ac5ff}\n#cpRingV{stroke:#ff2645}\n.cpIn{color:#031e48;background:#fff;border:0;min-height:44px;margin:0}\n#identity,.sync{display:flex;align-items:center;gap:12px;flex-wrap:wrap}\n#identity label{font-weight:650}\n#identity input{flex:1;min-width:104px}\n#identity button{width:auto;margin:0;min-height:44px}\n.sync{justify-content:space-between;font-size:14px;margin:8px 0;color:#b9ddff}\n#retry{padding:8px}\n#reviewName{margin:0 0 8px}\n#cpRevPanel .cpBtn{min-height:44px}\n#cpRevPanel .cpChecks{gap:2px}\n@media(max-width:500px){#identity{gap:6px}#identity label{width:100%}#identity button{padding:0 8px}.homes{font-size:16px;margin-right:6px}#corp .cpHead h2{font-size:16px}}\n@media(max-height:460px){#quick{padding:12px}#quick p{margin:5px 0}#choices label{margin-bottom:3px}#cpRevPanel{padding-top:0}#cpRevPanel .cpChecks{font-size:14px;margin-bottom:5px}#cpRevPanel .cpSmall{font-size:13px}#cpRevPanel .cpChk{font-size:13px;padding:0}#cpRevPanel .cpBtn{margin:0}}\n</style>\n\n<button id=\"corpChip\" hidden aria-label=\"Миссия Корпоратив\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 8h3l2-3h6l2 3h3v11H4z\"/><circle cx=\"12\" cy=\"13\" r=\"3.5\"/></svg><span id=\"corpChipN\">0/15</span></button>\n\n<div id=\"corp\" hidden>\n  <!-- home: name, progress, the 15 tasks, sending -->\n  <div class=\"cp\" id=\"cpHome\">\n    <div class=\"cpHead\"><h2><span class=\"homes\">HOMES <i>✠</i></span> Камера · Joys</h2><button class=\"cpX\" id=\"cpClose\" aria-label=\"Закрыть\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\"><path d=\"M6 6l12 12M18 6L6 18\"/></svg></button></div>\n    <div class=\"cpBody\">\n<div id=\"identity\"><label for=\"cpName\">Имя агента</label><input class=\"cpIn\" id=\"cpName\" maxlength=\"40\" autocomplete=\"name\" placeholder=\"Имя и фамилия\"><button class=\"cpBtn\" id=\"cpRegGo\">Запомнить</button></div>\n<div class=\"sync\"><span role=\"status\" id=\"syncState\"></span><button hidden id=\"retry\">Повторить</button></div><section id=\"quick\">\n<div class=\"cpEp\" id=\"task\"></div>\n<p class=\"cpP\" id=\"hint\"></p>\n<div id=\"choices\">\n<label class=\"cpBtn pri\">Сделать фото<input type=\"file\" id=\"snap\" accept=\"image/*\" capture=\"environment\"></label>\n<label class=\"cpBtn\">Из галереи<input type=\"file\" id=\"pick\" accept=\"image/*\"></label>\n</div>\n<p class=\"cpSmall\">После подтверждения имя и оригинал увидит организатор. Если камера недоступна, выбери фото из галереи.</p>\n</section>\n<div id=\"cpMain\">\n        <div class=\"cpCard\">\n          <div class=\"cpProg\">\n            <svg class=\"cpRing\" viewBox=\"0 0 64 64\"><circle cx=\"32\" cy=\"32\" r=\"27\" fill=\"none\" stroke=\"#2a2d33\" stroke-width=\"7\"/><circle id=\"cpRingV\" cx=\"32\" cy=\"32\" r=\"27\" fill=\"none\" stroke=\"#f2c27b\" stroke-width=\"7\" stroke-linecap=\"round\" transform=\"rotate(-90 32 32)\" stroke-dasharray=\"169.6\" stroke-dashoffset=\"169.6\"/><text id=\"cpRingT\" x=\"32\" y=\"37\" text-anchor=\"middle\" font-size=\"15\" font-weight=\"700\" fill=\"#ece7dd\">0/15</text></svg>\n            <div style=\"min-width:0\"><div class=\"cpEp\" id=\"cpWho\">Фотограф</div><div style=\"font-size:16px;font-weight:700;margin-top:3px\" id=\"cpState\">Сними первый кадр</div><div class=\"cpSmall\" id=\"cpSentN\" style=\"margin-top:3px\">В Telegram · 0</div></div>\n          </div>\n          <div style=\"margin-top:14px\"><button class=\"cpBtn pri\" id=\"cpShoot\"><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 8h3l2-3h6l2 3h3v11H4z\"/><circle cx=\"12\" cy=\"13\" r=\"3.5\"/></svg><span id=\"cpShootT\">Снять кадр 1</span></button>\n          <button class=\"cpBtn tg\" id=\"cpSend\" disabled><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M21.5 4.2 2.9 11.4c-1.2.5-1.2 1.2-.2 1.5l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.8-1.4-1.4zM8.6 14l9.6-6.1c.5-.3.9-.1.5.2l-8.1 7.3-.3 3.4z\"/></svg><span id=\"cpSendT\">Отправить в Telegram</span></button></div>\n          <div class=\"cpSmall\" id=\"cpSendNote\">Открой альбом, отметь кадры и поделись ими в общий чат Telegram. Отправленными кадры отмечаешь сам.</div>\n        </div>\n        <div class=\"cpCard\">\n          <div class=\"cpEp\">Задания</div>\n          <p class=\"cpP\" style=\"margin-top:6px\">Пятнадцать разных кадров: от общего плана до деталей. Нажми на клетку, чтобы снять именно её или переснять.</p>\n          <div class=\"cpGrid\" id=\"cpGrid\"></div>\n        </div>\n        <div class=\"cpCard\">\n          <div class=\"cpEp\">Как снимать красиво</div>\n          <ul class=\"cpTips\" style=\"margin-top:8px\">\n            <li><b>Горизонт ровно.</b> Линия в центре экрана станет зелёной.</li>\n            <li><b>Свет на лица.</b> Окно или лампа за тобой, не за людьми.</li>\n            <li><b>Без пересвета.</b> Если подсказка жёлтая — отойди от яркой лампы или окна.</li>\n            <li><b>Замри на секунду.</b> Нажми кнопку плавно, держи телефон двумя руками.</li>\n            <li><b>Ближе, а не зумом.</b> Подойди на шаг, сетка поможет поставить лицо на линию третей.</li>\n            <li><b>Лови момент.</b> Смех и разговор лучше позы.</li>\n          </ul>\n        </div>\n        <div class=\"cpCard\" id=\"cpDone\" hidden>\n          <div class=\"cpBig cpWin\">Миссия выполнена</div>\n          <p class=\"cpP\">15 кадров готовы. Спасибо! Проверь, что все отправлены в общий чат: у отправленных стоит синяя галочка.</p>\n        </div>\n        <button class=\"cpBtn\" id=\"cpPlay\">Вернуться в игру</button>\n\n      </div>\n    </div>\n  </div>\n\n  <!-- the camera with live hints -->\n  <div class=\"cp\" id=\"cpCam\" hidden>\n    <video id=\"cpVid\" playsinline muted autoplay></video>\n    <svg id=\"cpOver\" preserveAspectRatio=\"none\">\n      <g id=\"cpThirds\" stroke=\"rgba(255,255,255,.35)\" stroke-width=\"1\"></g>\n      <g id=\"cpLevel\"><line id=\"cpLvL\" stroke-width=\"2.5\" stroke-linecap=\"round\"/><line id=\"cpLvC\" stroke=\"rgba(255,255,255,.55)\" stroke-width=\"1.5\"/></g>\n    </svg>\n    <div id=\"cpTop\"><div id=\"cpTask\"><div class=\"k\" id=\"cpTaskK\">Кадр 1 из 15</div><div class=\"h\" id=\"cpTaskH\"></div><div class=\"d\" id=\"cpTaskD\"></div></div>\n      <button class=\"cpRound\" id=\"cpCamX\" aria-label=\"Назад\" style=\"width:44px;height:44px\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\"><path d=\"M6 6l12 12M18 6L6 18\"/></svg></button></div>\n    <div id=\"cpHint\"><span class=\"dot\"></span><span id=\"cpHintT\">Наводим камеру…</span></div>\n    <div id=\"cpMeters\"><div class=\"cpM\" id=\"cpMl\"><i></i>Свет</div><div class=\"cpM\" id=\"cpMh\"><i></i>Горизонт</div><div class=\"cpM\" id=\"cpMs\"><i></i>Резкость</div></div>\n    <div id=\"cpBar\">\n      <button class=\"cpRound\" id=\"cpPick\" aria-label=\"Из галереи\"><svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linejoin=\"round\"><rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"2.5\"/><path d=\"M3.5 16l5-5 4 4 3-3 5 5\"/><circle cx=\"15.5\" cy=\"9\" r=\"1.6\"/></svg></button>\n      <button id=\"cpShut\" aria-label=\"Снять\"><span></span></button>\n      <button class=\"cpRound\" id=\"cpFlip\" aria-label=\"Сменить камеру\"><svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 8h3l2-3h6l2 3h3v11H4z\"/><path d=\"M9.5 13.5a2.6 2.6 0 0 0 4.6 1.4M14.5 12.5a2.6 2.6 0 0 0-4.6-1.4\"/><path d=\"M14.6 15.6l-.5-.7.8-.4M9.4 10.4l.5.7-.8.4\"/></svg></button>\n    </div>\n    <div id=\"cpFlash\"></div>\n    <div id=\"cpNoCam\" hidden>\n      <div class=\"cpBig\">Откроем камеру телефона</div>\n      <p class=\"cpP\">Здесь живая камера недоступна, поэтому снимем обычной камерой телефона. Игра проверит кадр сразу после съёмки: горизонт, свет и резкость.</p>\n      <button class=\"cpBtn pri\" id=\"cpNative\">Сделать фото</button><button class=\"cpBtn\" id=\"fallback\">Из галереи</button>\n      <button class=\"cpBtn\" id=\"cpNoCamX\">Назад</button>\n    </div>\n    <input type=\"file\" id=\"cpFile\" accept=\"image/*\" capture=\"environment\" hidden>\n    <input type=\"file\" id=\"cpFileG\" accept=\"image/*\" hidden>\n  </div>\n\n  <!-- the check after the shot -->\n  <div class=\"cp\" id=\"cpRev\" hidden>\n    <div class=\"cpHead\"><h2 id=\"cpRevH\">Проверка кадра</h2><div class=\"cpStars\" id=\"cpStars\"></div><button class=\"cpX\" id=\"discard\" aria-label=\"Отменить\">✕</button></div>\n    <div id=\"cpRevImg\"><img id=\"cpRevI\" alt=\"Снятый кадр\"></div>\n    <div id=\"cpRevPanel\"><input id=\"reviewName\" class=\"cpIn\" placeholder=\"Имя агента\" aria-label=\"Имя агента\" maxlength=\"40\"><div class=\"cpSmall\" style=\"margin-bottom:6px\">Имя и оригинал с метаданными получит организатор.</div><div class=\"cpChecks\" id=\"cpChecks\"></div><div class=\"cpRow\"><button class=\"cpBtn\" id=\"cpRetake\">Переснять</button><button class=\"cpBtn pri\" id=\"cpKeep\">Сохранить кадр</button></div></div>\n  </div>\n\n  <!-- when the share sheet is not available here -->\n  <div class=\"cp\" id=\"cpSave\" hidden>\n    <div class=\"cpHead\"><h2>Альбом · отправка</h2><button class=\"cpX\" id=\"cpSaveX\" aria-label=\"Закрыть\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\"><path d=\"M6 6l12 12M18 6L6 18\"/></svg></button></div>\n    <div class=\"cpBody\">\n      <p class=\"cpP\">Посмотри кадры и отметь, какие отправить. Ничего не уходит само: отправляешь ты, через Telegram.</p>\n      <div class=\"cpSave\" id=\"cpSaveList\"></div>\n      <div style=\"margin-top:12px\"><button class=\"cpBtn tg\" id=\"cpShareSel\">Поделиться выбранными</button><div class=\"cpSmall\" id=\"cpShareNote\"></div>\n      <button class=\"cpBtn\" id=\"cpMarkSent\" style=\"margin-top:10px\">Отметить выбранные как отправленные</button></div>\n    </div>\n  </div>\n</div>\n\n"
const $=id=>root.getElementById(id)
for(const type of ['keydown','keyup','pointerdown','pointerup','touchstart','touchmove','touchend','click']) dialog.addEventListener(type,e=>e.stopPropagation())
dialog.oncancel=e=>{e.preventDefault();closeCorp()}
let ready
dialog.enter=async()=>{await ready;if(!dialog.open)return;$('corp').hidden=false;show('cpHome');render();$('cpName').value=LS.get('name','');syncAll()}
function closeCorp(){stopCam();pending=null;$('corp').hidden=true;dialog.close();finish?.()}
const N = 15;
const TASKS = [
  ['Общий план', 'Встань в угол зала, телефон горизонтально — весь зал в кадре.', 'h'],
  ['Где мы', 'Вход, вывеска, свет, декор — чтобы было понятно, где вечер.', 'h'],
  ['Вся команда', 'Собери всех, камера на уровне глаз, свет на лица.', 'h'],
  ['Портрет коллеги', 'Подойди ближе, глаза на верхней линии сетки, фон проще.', 'v'],
  ['Ещё портрет', 'Другой человек. Попроси не позировать — просто поговори с ним.', 'v'],
  ['Смех', 'Лови момент, а не позу. Можно серию из 2–3 снимков.', 'v'],
  ['Тост', 'Бокалы вверх, сними чуть снизу.', 'h'],
  ['Детали стола', 'Еда, бокалы, руки. Сверху или под углом 45°.', 'v'],
  ['Разговор', 'Двое-трое увлечены беседой. Не мешай, снимай со стороны.', 'h'],
  ['Наставник и новички', 'Опытный агент рядом с теми, кто только начал.', 'h'],
  ['Селфи с коллегами', 'Фронтальная камера, вытяни руку, все лица в кадре.', 'v', 'user'],
  ['Движение', 'Танец или игра. Держи телефон крепко двумя руками.', 'h'],
  ['Город', 'Тбилиси за окном или на улице. Горизонт — строго ровно.', 'h'],
  ['Тёплый свет', 'Свечи, гирлянды, лампы — самый красивый свет вечера.', 'v'],
  ['Финал', 'Все вместе в конце вечера. Самый главный кадр.', 'h']];

/* ---------- storage: the photos stay on this phone in IndexedDB until they are sent ---------- */
const LS = {get(k, d) { try { const v = localStorage.getItem('corp.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('corp.' + k, JSON.stringify(v)); } catch (e) {} }};
let DB = null; const MEM = new Map();
function dbOpen() { return new Promise(res => { try { const r = indexedDB.open('corp15', 1); r.onupgradeneeded = () => r.result.createObjectStore('shots', {keyPath: 'slot'}); r.onsuccess = () => { DB = r.result; res(); }; r.onerror = () => res(); } catch (e) { res(); } }); }
function dbAll() { return new Promise(res => { if (!DB) return res([...MEM.values()]); try { const q = DB.transaction('shots').objectStore('shots').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([...MEM.values()]); } catch (e) { res([...MEM.values()]); } }); }
function dbPut(o) { MEM.set(o.slot, o); return new Promise(res => { if (!DB) return res(); try { const t = DB.transaction('shots', 'readwrite'); t.objectStore('shots').put(o); t.oncomplete = () => res(); t.onerror = () => res(); } catch (e) { res(); } }); }
let SHOTS = new Map();
async function load() { await dbOpen(); const all = await dbAll(); SHOTS = new Map(all.map(o => [o.slot, o])); for (const o of all) MEM.set(o.slot, o); }

/* ---------- home ---------- */
let urls = new Map();
const thumb = o => { if (!o) return ''; let u = urls.get(o.slot); if (!u || u.ts !== o.ts) { if (u) URL.revokeObjectURL(u.u); u = {u: URL.createObjectURL(o.blob), ts: o.ts}; urls.set(o.slot, u); } return u.u; };
function nextSlot() { for (let i = 0; i < N; i++) if (!SHOTS.has(i)) return i; return -1; }
function render() {
  const name = LS.get('name', '');  $('cpWho').textContent = name || 'Фотограф';
  const n = SHOTS.size, sent = [...SHOTS.values()].filter(o => o.sent).length, unsent = n - sent;
  $('cpRingV').setAttribute('stroke-dashoffset', String(169.6 * (1 - n / N))); $('cpRingT').textContent = n + '/' + N;
  $('cpState').textContent = n === 0 ? 'Сними первый кадр' : n < N ? `Осталось ${N - n} ${plural(N - n, 'кадр', 'кадра', 'кадров')}` : 'Все 15 кадров сняты';
  $('cpSentN').textContent = `В Telegram · ${sent} из ${n}`;
  const ns = nextSlot();
  $('quick').hidden=ns<0
  if(ns>=0){
    $('task').textContent='Кадр '+(ns+1)+' / 15 · '+TASKS[ns][0]
    $('hint').textContent=TASKS[ns][1]
    $('snap').setAttribute('capture',TASKS[ns][3]||'environment')
  }
   $('cpShoot').hidden = ns < 0; $('cpShootT').textContent = ns < 0 ? '' : `Камера с подсказками`;
  $('cpSend').disabled = n === 0; $('cpSendT').textContent = !n ? 'Отправить в Telegram' : unsent ? `Альбом и отправка · ${unsent} новых` : 'Альбом · все отмечены отправленными';
  $('cpDone').hidden = !(n >= N);
  const G = $('cpGrid'); G.textContent = '';
  for (let i = 0; i < N; i++) { const o = SHOTS.get(i), b = document.createElement('button'); b.className = 'cpSlot' + (o ? ' done' : '') + (o && o.sent ? ' sent' : ''); b.setAttribute('aria-label', `Кадр ${i + 1}: ${TASKS[i][0]}`);
    if (o) { const im = document.createElement('img'); im.src = thumb(o); im.alt = ''; b.appendChild(im); }
    const nn = document.createElement('span'); nn.className = 'n'; nn.textContent = String(i + 1); const t = document.createElement('span'); t.className = 't'; t.textContent = TASKS[i][0]; b.append(nn, t); b.onclick = () => {if(o?.token&&!o.remote){syncAll();alert('Сначала дождись отправки предыдущего кадра.');return}openCam(i)}; G.appendChild(b); }
  chip(); syncLabel(); }
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; };
function chip() { const n = SHOTS.size, c = $('corpChip'), cg = $('corpGoN'); if (cg) cg.textContent = n + '/' + N; if (!c) return; $('corpChipN').textContent = `Корпоратив ${n}/${N}`; const inGame = window.__corpInGame && window.__corpInGame(); c.hidden = !LS.get('name', '') || !inGame || n >= N && [...SHOTS.values()].every(o => o.sent); }
function show(id) { for (const k of ['cpHome', 'cpCam', 'cpRev', 'cpSave']) $(k).hidden = k !== id; }
$('cpClose').onclick = closeCorp; $('cpPlay').onclick = closeCorp;
$('cpRegGo').onclick = () => { const v = $('cpName').value.trim().replace(/\s+/g, ' '); if (v.length < 2) { $('cpName').focus(); $('cpName').style.borderColor = '#f0a43a'; return; } LS.set('name', v); $('cpName').value=v; $('cpRegGo').textContent='Сохранено ✓'; render(); };
$('cpName').addEventListener('keydown', e => { if (e.key === 'Enter') $('cpRegGo').click(); });
$('cpShoot').onclick = () => { const s = nextSlot(); if (s >= 0) openCam(s); };

/* ---------- camera with live hints ---------- */
let stream = null, track = null, slot = 0, facing = 'environment', raf = 0, lastA = 0, prevL = null, live = {}, ori = null, expC = null, expT = 0;
const AC = document.createElement('canvas'), ACX = AC.getContext('2d', {willReadFrequently: true});

ready=load()
let generation=0,alarm
function stopCam(){generation++;clearTimeout(alarm);$('cpVid').srcObject=null; cancelAnimationFrame(raf); raf = 0; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; track = null; } }
async function openCam(i) {
  slot = i; const T = TASKS[i]; facing = T[3] || 'environment'; $('cpTaskK').textContent = `Кадр ${i + 1} из ${N}` + (T[2] === 'h' ? ' · горизонтально' : ' · вертикально'); $('cpTaskH').textContent = T[0]; $('cpTaskD').textContent = T[1];
  show('cpCam'); $('cpNoCam').hidden = true; prevL = null; live = {}; 
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { $('cpNoCam').hidden = false; return; }
  await startStream(); }
async function startStream() {
  stopCam(); const v = $('cpVid'); v.classList.toggle('mir', facing === 'user');

  const token=generation
  function fail(){if(token===generation){stopCam();$('cpNoCam').hidden=false}}
  alarm=setTimeout(fail,8500)
  try {
    const st=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1920},height:{ideal:1080}}})
    if(token!==generation){st.getTracks().forEach(t=>t.stop());return}
    stream=st;track=st.getVideoTracks()[0];track.onended=fail;v.srcObject=st;await v.play()
    if(token!==generation)return
    clearTimeout(alarm)
  }catch(e){fail();return}
  expC = null; try { const c = track.getCapabilities ? track.getCapabilities() : {}; if (c.exposureCompensation) { expC = {min: c.exposureCompensation.min, max: c.exposureCompensation.max, step: c.exposureCompensation.step || .33, v: 0}; } if (c.focusMode && c.focusMode.includes('continuous')) track.applyConstraints({advanced: [{focusMode: 'continuous'}]}).catch(() => {}); } catch (e) {}
  layout(); raf = requestAnimationFrame(tick); }
$('cpFlip').onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; startStream(); };
$('cpCamX').onclick = () => { stopCam(); show('cpHome'); render(); };
$('cpNoCamX').onclick = () => { show('cpHome'); render(); };
$('cpNative').onclick = () => $('cpFile').click(); $('cpPick').onclick = () => $('cpFileG').click();

document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open&&!$('cpCam').hidden){stopCam();$('cpNoCam').hidden=true}})
window.addEventListener('pagehide',stopCam)
$('fallback').onclick=()=>$('cpFileG').click()
$('discard').onclick=()=>{pending=null;show('cpHome');render()}
for(const id of ['snap','pick','cpFile','cpFileG']) $(id).onchange=async e=>{
 if(id==='snap'||id==='pick'){slot=nextSlot();if(slot<0)return}
 const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; stopCam();show("cpHome"); try { const bmp = await loadImg(f); await review(bmp, null, f); } catch (err) { alert('Не получилось открыть фото. Попробуй ещё раз.'); } };
function loadImg(file) { return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(u), 2000); }; im.onerror = rej; im.src = u; }); }
/* the level: the phone's tilt sensor when the page may read it, else the lines in the picture itself */
let oriAsked = false;
/* gravity in the phone's own axes; the angle off the nearest right angle is the roll — the same on iPhone and Android whatever their sign conventions */
function askOrientation() { if (oriAsked) return; oriAsked = true; const on = () => window.addEventListener('devicemotion', e => { const g = e.accelerationIncludingGravity; if (!g || g.x == null) return; ori = {x: g.x, y: g.y, z: g.z, t: performance.now()}; }, true);
  try { if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission().then(s => { if (s === 'granted') on(); }).catch(() => {}); else on(); } catch (e) {} }
function sensorTilt() { if (!ori || performance.now() - ori.t > 700) return null; const {x, y, z} = ori, m = Math.hypot(x, y, z) || 1; if (Math.abs(z) / m > .8) return null; const a = Math.atan2(x, y) * 180 / Math.PI; return a - Math.round(a / 90) * 90; }
function layout() { const o = $('cpOver'), w = innerWidth, h = innerHeight; o.setAttribute('viewBox', `0 0 ${w} ${h}`); const v = $('cpVid'), vw = v.videoWidth || 16, vh = v.videoHeight || 9, s = Math.min(w / vw, h / vh), W = vw * s, H = vh * s, x0 = (w - W) / 2, y0 = (h - H) / 2;
  const g = $('cpThirds'); g.innerHTML = ''; for (const k of [1, 2]) { const a = document.createElementNS('http://www.w3.org/2000/svg', 'line'); a.setAttribute('x1', x0 + W * k / 3); a.setAttribute('x2', x0 + W * k / 3); a.setAttribute('y1', y0); a.setAttribute('y2', y0 + H); g.appendChild(a); const b = document.createElementNS('http://www.w3.org/2000/svg', 'line'); b.setAttribute('y1', y0 + H * k / 3); b.setAttribute('y2', y0 + H * k / 3); b.setAttribute('x1', x0); b.setAttribute('x2', x0 + W); g.appendChild(b); }
  layout.c = [w / 2, y0 + H / 2, Math.min(W, H) * .32]; const C = $('cpLvC'); C.setAttribute('x1', w / 2 - layout.c[2] - 14); C.setAttribute('x2', w / 2 - layout.c[2]); C.setAttribute('y1', layout.c[1]); C.setAttribute('y2', layout.c[1]); }
addEventListener('resize', () => { if (!$('cpCam').hidden) layout(); });
/* picture analysis on a small copy: light, clipped highlights, shadows, sharpness, shake, and the angle of the strongest lines */
function analyse(src, sw, sh, W) { W = W || 160; const H = Math.max(1, Math.round(W * sh / sw)); AC.width = W; AC.height = H; ACX.drawImage(src, 0, 0, W, H); const d = ACX.getImageData(0, 0, W, H).data, L = new Float32Array(W * H);
  let sum = 0, hi = 0, lo = 0; for (let i = 0, j = 0; i < d.length; i += 4, j++) { const y = .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; L[j] = y; sum += y; if (d[i] > 250 && d[i + 1] > 250 && d[i + 2] > 250 || y > 252) hi++; if (y < 14) lo++; }
  const n = W * H, mean = sum / n; let lap = 0, lapN = 0; const hist = new Float32Array(90);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x, c = L[k], l = 4 * c - L[k - 1] - L[k + 1] - L[k - W] - L[k + W]; lap += l * l; lapN++;
    const gx = (L[k - W + 1] + 2 * L[k + 1] + L[k + W + 1]) - (L[k - W - 1] + 2 * L[k - 1] + L[k + W - 1]), gy = (L[k + W - 1] + 2 * L[k + W] + L[k + W + 1]) - (L[k - W - 1] + 2 * L[k - W] + L[k - W + 1]), m = Math.hypot(gx, gy);
    if (m > 90) { let a = Math.atan2(gy, gx) * 180 / Math.PI; a = ((a % 90) + 90) % 90; hist[Math.round(a) % 90] += m; } }
  /* the lines of a room or a street sit near 0° and 90°: the offset of the peak from the axes is the tilt */
  let best = -1, bi = 0, tot = 0; for (let i = 0; i < 90; i++) tot += hist[i]; for (let i = 0; i < 90; i++) { let s = 0; for (let k = -2; k <= 2; k++) s += hist[(i + k + 90) % 90] * (3 - Math.abs(k)); if (s > best) { best = s; bi = i; } }
  let tilt = bi > 45 ? bi - 90 : bi; const conf = tot ? best / (tot * 9 / 90 * 9) : 0;
  let motion = 0; if (prevL && prevL.length === L.length) { let s = 0; for (let j = 0; j < L.length; j += 3) s += Math.abs(L[j] - prevL[j]); motion = s / (L.length / 3); }
  return {mean, hi: hi / n, lo: lo / n, sharp: lapN ? lap / lapN : 0, tilt, conf, motion, L}; }
function verdict(a, tiltDeg, mode) {
  const out = [];
  const light = a.hi > .045 ? ['w', 'Пересвет: яркое пятно в кадре. Отойди от лампы или окна, или повернись к свету спиной.'] : a.mean < 52 || a.lo > .35 ? ['w', 'Темно: найди свет — встань ближе к лампе, свет должен падать на лица.'] : a.mean > 205 ? ['w', 'Слишком светло: картинка белёсая, повернись от источника света.'] : ['ok', 'Свет хороший'];
  const lev = tiltDeg == null ? ['ok', 'Горизонт: нет ровных линий, проверь на глаз'] : Math.abs(tiltDeg) > 2.5 ? ['w', `Завален горизонт на ${Math.abs(tiltDeg).toFixed(0)}° — поверни телефон ${tiltDeg > 0 ? 'против часовой' : 'по часовой'}`] : ['ok', 'Горизонт ровный'];
  const sharpLim = mode === 'live' ? 60 : 45; const sh = mode === 'live' && a.motion > 9 ? ['w', 'Телефон двигается — замри на секунду'] : a.sharp < sharpLim ? ['w', mode === 'live' ? 'Нечётко — коснись объекта или отойди на шаг' : 'Кадр нечёткий или смазан — переснять, держи телефон двумя руками'] : ['ok', 'Резко'];
  return {light, lev, sh}; }
function setM(id, st) { const e = $(id); e.className = 'cpM' + (st === 'ok' ? '' : ' w'); }
function tick(t) { raf = requestAnimationFrame(tick); const v = $('cpVid'); if (!v.videoWidth || t - lastA < 180) return; lastA = t; if (!layout.c || layout.vw !== v.videoWidth) { layout.vw = v.videoWidth; layout(); }
  const a = analyse(v, v.videoWidth, v.videoHeight, 128); prevL = a.L; const sT = sensorTilt(), raw = sT != null ? sT : a.conf > 1.4 ? a.tilt : null, tilt = raw == null ? null : -raw; live = {a, tilt};
  const V = verdict(a, tilt, 'live'); setM('cpMl', V.light[0]); setM('cpMh', V.lev[0]); setM('cpMs', V.sh[0]);
  const bad = [V.sh, V.light, V.lev].find(x => x[0] !== 'ok'), H = $('cpHint'); H.className = bad ? 'warn' : 'ok'; $('cpHintT').textContent = !bad ? 'Отлично — снимай' : bad === V.sh ? (a.motion > 9 ? 'Замри на секунду' : 'Нечётко — коснись объекта') : bad === V.lev ? `Горизонт ${Math.abs(tilt).toFixed(0)}° — поверни ${tilt > 0 ? '↺' : '↻'}` : a.hi > .045 ? 'Пересвет — отойди от яркого света' : a.mean < 52 || a.lo > .35 ? 'Темно — найди свет' : 'Слишком светло'; $('cpShut').classList.toggle('ok', !bad);
  const c = layout.c, L = $('cpLvL'); if (c) { const r = c[2], th = (tilt || 0) * Math.PI / 180, okL = tilt != null && Math.abs(tilt) <= 2.5; L.setAttribute('x1', c[0] - r * Math.cos(th)); L.setAttribute('y1', c[1] + r * Math.sin(th)); L.setAttribute('x2', c[0] + r * Math.cos(th)); L.setAttribute('y2', c[1] - r * Math.sin(th)); L.setAttribute('stroke', tilt == null ? 'rgba(255,255,255,.5)' : okL ? '#7ee2a0' : '#f0a43a'); }
  /* help the exposure where the phone lets the page do it (most Android phones) */
  if (expC && t - expT > 600) { let nv = expC.v; if (a.hi > .045) nv = Math.max(expC.min, expC.v - expC.step); else if (a.mean < 60) nv = Math.min(expC.max, expC.v + expC.step); if (nv !== expC.v) { expC.v = nv; expT = t; track.applyConstraints({advanced: [{exposureMode: 'continuous', exposureCompensation: nv}]}).catch(() => { expC = null; }); } } }
$('cpShut').onclick = async () => { const v = $('cpVid'); if (!v.videoWidth) return; const f = $('cpFlash'); f.style.transition = 'none'; f.style.opacity = '.85'; requestAnimationFrame(() => { f.style.transition = 'opacity .3s'; f.style.opacity = '0'; });
  try { navigator.vibrate && navigator.vibrate(18); } catch (e) {}
  let src = v, tiltLive = live.tilt; const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; const g = c.getContext('2d'); if (facing === 'user') { g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(v, 0, 0);
  try { if (window.ImageCapture && track && facing !== 'user') { const ic = new ImageCapture(track), b = await Promise.race([ic.takePhoto(), new Promise((_, r) => setTimeout(() => r(0), 2500))]); if (b && b.size > 50000) { const im = await loadImg(b); stopCam(); return review(im, tiltLive,b); } } } catch (e) {}
  stopCam(); review(c, tiltLive); };
/* ---------- the check after the shot ---------- */
let pending = null;
async function review(src, tiltLive,original) {
  const isVideo=!original
  if(!original)original=await new Promise(r=>src.toBlob(r,'image/png'))
  $('reviewName').value=$('cpName').value.trim()

  const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height, k = Math.min(1, 2048 / Math.max(sw, sh)), c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  prevL = null; const a = analyse(c, c.width, c.height, 320), tilt = tiltLive != null ? tiltLive : a.conf > 1.5 ? -a.tilt : null, V = verdict(a, tilt, 'shot');
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .86)); if (!blob) { alert('Не получилось сохранить кадр'); return; }
  const good = [V.light, V.lev, V.sh].filter(x => x[0] === 'ok').length; pending = {slot, original,source:isVideo?"video":"file", blob, ts: Date.now(), w: c.width, h: c.height, score: good, sent: false};
  const u = URL.createObjectURL(blob); const im = $('cpRevI'); if (im.dataset.u) URL.revokeObjectURL(im.dataset.u); im.dataset.u = u; im.src = u;
  $('cpRevH').textContent = `Кадр ${slot + 1} · ${TASKS[slot][0]}`; $('cpStars').textContent = '★'.repeat(good) + '☆'.repeat(3 - good);
  const C = $('cpChecks'); C.textContent = ''; for (const [st, txt] of [V.light, V.lev, V.sh]) { const d = document.createElement('div'); d.className = 'cpChk ' + (st === 'ok' ? 'ok' : 'w'); const i = document.createElement('i'); i.textContent = st === 'ok' ? '✓' : '!'; const s = document.createElement('span'); s.textContent = txt; d.append(i, s); C.appendChild(d); }
  $('cpKeep').textContent = 'В архив Joys'; show('cpRev'); }

$('cpRetake').onclick=()=>{$('cpFile').setAttribute('capture',TASKS[slot][3]||'environment');$('cpFile').click()}
$('cpName').oninput=()=>{$('cpRegGo').textContent='Запомнить';$('cpName').style.borderColor=''}
let syncing=false,syncError=''
const bytesHex=a=>Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('')
function syncLabel(){
 const all=[...SHOTS.values()],ok=all.filter(p=>p.remote).length,n=all.filter(p=>p.token&&!p.remote).length
 $('syncState').textContent=(syncing?'Идёт загрузка…':n?(syncError||'Ожидают отправки')+' · '+n:ok?'В архиве Joys · '+ok+' из '+N:'Фотографии для организатора')+(all.length>ok+n?' · Старые кадры только на устройстве':'')
 $('retry').hidden=syncing||!n
}
async function syncAll(){
 if(syncing)return
 syncing=true;syncError='';syncLabel()
 try{
  for(const p of SHOTS.values()){
   if(!p.token||p.remote)continue
   try{
    const data=new FormData()
    for(const [k,v] of Object.entries({agent:p.agent,slot:p.slot+1,task:TASKS[p.slot][0],source:p.source,token:p.token}))data.set(k,String(v))
    data.set('photo',p.original,'original')
    const im=await loadImg(p.blob),c=document.createElement('canvas'),scale=Math.min(1,960/Math.max(im.width,im.height))
    c.width=Math.round(im.width*scale);c.height=Math.round(im.height*scale);c.getContext('2d').drawImage(im,0,0,c.width,c.height)
    data.set('preview',await new Promise(r=>c.toBlob(r,'image/jpeg',.83)),'preview.jpg')
    const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),90000)
    let res
    try{res=await fetch('https://hge-joys-album.kvirkvelia.chatgpt.site/api/photos',{method:'POST',body:data,signal:ctrl.signal,credentials:'omit'})}finally{clearTimeout(timeout)}
    if(!res.ok){syncError=res.status===413?'Файл больше 25 МБ':res.status===415?'Формат не поддерживается':'Не отправлено';continue}
    const result=await res.json()
    if(!result.id||result.bytes!==p.original.size||result.digest!==bytesHex(await crypto.subtle.digest('SHA-256',await p.original.arrayBuffer())))throw Error()
    p.remote=result.id
    await dbPut(p)
   }catch{syncError='Не отправлено. Проверь интернет'}
  }
 }finally{syncing=false;syncLabel()}
}
$('retry').onclick=syncAll
window.addEventListener('online',syncAll)
$('cpKeep').onclick=async()=>{
 if(!pending)return
 const name=$('reviewName').value.trim().replace(/\s+/g,' ')
 if(name.length<2){$('reviewName').focus();$('reviewName').placeholder='Укажи имя агента';return}
 if(!pending.original||pending.original.size>25*1024*1024){alert('Для архива нужен снимок до 25 МБ. Выбери другой файл.');return}
 const p=pending;pending=null
 p.agent=name;p.token=bytesHex(crypto.getRandomValues(new Uint8Array(32)))
 LS.set('name',name);$('cpName').value=name
 SHOTS.set(p.slot,p);await dbPut(p)
 show('cpHome');render();$('cpHome').querySelector('.cpBody').scrollTop=0
 syncAll()
 if(SHOTS.size===N)window.__corpDone?.()
}

/* ---------- sending: the phone's own share sheet (Telegram is in it); if the page may not open it, save the photos instead ---------- */
const fname = o => `korporativ-${(LS.get('name', 'foto') || 'foto').toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-|-$/g, '')}-${String(o.slot + 1).padStart(2, '0')}.jpg`;
let DL = null, noShare = false; const DLP = (async () => { try { DL = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (e) { DL = null; } return DL; })();
let SEL = new Set();
$('cpSend').onclick = () => openAlbum();
function openAlbum() { SEL = new Set([...SHOTS.values()].filter(o => !o.sent).map(o => o.slot)); show('cpSave'); drawAlbum(); }
function drawAlbum() { const L = $('cpSaveList'); L.textContent = ''; const all = [...SHOTS.values()].sort((a, b) => a.slot - b.slot);
  for (const o of all) { const b = document.createElement('button'); b.className = 'cpPick' + (SEL.has(o.slot) ? ' on' : ''); const im = document.createElement('img'); im.src = thumb(o); im.alt = `Кадр ${o.slot + 1}`; const tk = document.createElement('span'); tk.className = 'tk'; tk.textContent = SEL.has(o.slot) ? '✓' : ''; const lb = document.createElement('span'); lb.className = 'lb'; lb.textContent = `${o.slot + 1} · ${TASKS[o.slot][0]}` + (o.sent ? ' · отправлен' : '');
    b.append(im, tk, lb); b.onclick = () => { SEL.has(o.slot) ? SEL.delete(o.slot) : SEL.add(o.slot); drawAlbum(); }; L.appendChild(b); }
  const k = SEL.size; $('cpShareSel').disabled = !k; $('cpMarkSent').disabled = !k; $('cpShareSel').textContent = k ? `Поделиться выбранными · ${k}` : 'Отметь кадры'; }
/* the share sheet opening is not a confirmed send: the player marks what really went to the chat */
$('cpShareSel').onclick = async () => { const list = [...SEL].sort((a, b) => a - b).map(i => SHOTS.get(i)).filter(Boolean); if (!list.length) return; const note = $('cpShareNote'); note.textContent = '';
  if (!noShare) { const files = list.map(o => new File([o.blob], fname(o), {type: 'image/jpeg'})); try { if (navigator.canShare && navigator.canShare({files})) { await navigator.share({files, text: `Корпоратив · ${LS.get('name', '')}`}); note.textContent = 'Если кадры ушли в чат, нажми «Отметить как отправленные».'; return; } noShare = true; } catch (e) { if (e && e.name === 'AbortError') { note.textContent = 'Отменено — ничего не засчитано.'; return; } noShare = true; } }
  const dl = DL || await DLP; if (!dl) { note.textContent = 'Здесь меню «Поделиться» недоступно. Нажми и удерживай фото → «Сохранить», потом отправь из галереи.'; return; }
  let n = 0; for (const o of list) { try { await dl.save({filename: fname(o), data: o.blob}); n++; } catch (e) { if (e && e.code === 'dismissed') break; } }
  note.textContent = n ? `Открыто кадров: ${n}. Когда они будут в чате, нажми «Отметить как отправленные».` : 'Отменено — ничего не засчитано.'; };
$('cpMarkSent').onclick = async () => { for (const i of SEL) { const o = SHOTS.get(i); if (o) { o.sent = true; await dbPut(o); } } SEL.clear(); show('cpHome'); render(); };
$('cpSaveX').onclick = () => { show('cpHome'); render(); };
/* ---------- entry points: the start screen, the game menu, a small chip in the game ---------- */

}
dialog.showModal()
dialog.enter()
}
})()
