// Only surveyed interiors belong here. A tour uses its own temporary
// interior, never a synthetic CRM appointment or a campaign lead.
const FlatTours=(()=>{
 const models=[
   {id:'o15181',slug:'ateni',file:'models/ateni-18g.glb',layout:aptAteni}
 ];
 const entry=$('tourEnter'),exit=$('tourExit'),title=$('tourTitle');
 const rooms={living:'Living room',hall:'Entrance hall',kitchen:'Kitchen',bath:'Bathroom',bed:'Bedroom',balcony:'Balcony',store:'Storage'};
 let active=[];
 function init(){
   active=[];
   for(const model of models){
     const l=LB(model.id);if(!l)continue;
     active.push({...model,n:l.addr,x:l.ex,y:l.ey});
   }
   Vake.init({points:active.map(m=>['tour',m.x,m.y,m.n,m.id])});
 }
 function near(){
   if(!PL||modal||INT||phoneOn||dlgState.on||PARTY_ROOM||Lisi.auto)return;
   const p=PL.car||PL;
   return active.filter(m=>hyp(p.x-m.x,p.y-m.y)<=(PL.car?20:12))
     .sort((a,b)=>hyp(p.x-a.x,p.y-a.y)-hyp(p.x-b.x,p.y-b.y))[0];
 }
 function route(m){
   S.target={x:m.x,y:m.y,label:m.n,vake:true,tour:m.id};
   routeFor='';routeT=0;updRoute(0);
 }
 function preview(slug){
   const m=active.find(a=>a.slug===slug);if(!m)return false;
   const r=nearestRoad(m.x,m.y,50,5);if(!r)return false;
   Vake.previewAt([r.qx,r.qy,Math.atan2(r.dy,r.dx)]);
   route(m);return true;
 }
 function update(){
   const m=near();
   entry.hidden=!m;
   if(!m)return;
   const fast=PL.car&&Math.abs(PL.car.v)>.65;
   entry.disabled=!!fast;
   const label=(fast?'Stop to enter':'Enter 3D')+' · '+m.n;
   if(entry.textContent!==label)entry.textContent=label;
 }
 function resetInput(){
   for(const k in keys)keys[k]=false;
   for(const k in pressed)delete pressed[k];
   touch.gas=touch.brk=touch.x=touch.y=0;FP.wantShot=false;
 }
 function enter(id){
   const m=near();if(!m||id&&m.id!==id)return;
   if(PL.car&&Math.abs(PL.car.v)>.65)return toast('Stop to enter',m.n);
   if(!window.FP?.intOn)return toast('3D is loading','Try again in a moment');
   if(PL.car)PL.car.v=PL.car.vx=PL.car.vy=0;
   const apartment=m.layout({id:m.id,shots:[],owner:{fem:true}});
   apartment.tour=m;apartment.savedFov=FP.ifov;FP.ifov=73;
   INT=apartment;resetInput();hint('');entry.hidden=true;
   document.body.classList.add('walkthrough');touchMode();
   $('toast').style.opacity=0;title.textContent=m.n+' · Loading…';
 }
 function leave(){
   if(!INT?.tour)return;
   const m=INT.tour;
   FP.ifov=INT.savedFov;INT=null;resetInput();hint('');
   document.body.classList.remove('walkthrough');touchMode();
   if(S.target?.tour===m.id||S.target?.liveId===m.id){S.target=null;routeFor='';routePath=null}
   toast('Back outside',m.n);
 }
 function room(r){
   const I=INT;
   const text=I.tour.n+' · '+(I.loadFailed?'Model unavailable':I.custom==='ateni-reference'&&!FP.flatReady?'Loading…':rooms[r?.k]||'Apartment');
   if(title.textContent!==text)title.textContent=text;
 }
 entry.onclick=()=>enter();exit.onclick=leave;
 for(const b of [entry,exit])for(const event of ['pointerdown','touchstart','touchend'])b.addEventListener(event,e=>e.stopPropagation(),{passive:true});
 return {init,preview,update,enter,leave,room,has:id=>active.some(m=>m.id===id)};
})();
