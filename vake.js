// Neighbourhood simulation. OSM gives locations; schedules and prices are game rules.
const Vake=(()=>{
 const names={tour:'3D tour',metro:'Metro',food:'Food & cafés',market:'Groceries',shop:'Shop',pharmacy:'Pharmacy',bus:'Bus stop',home:'Building',light:'Traffic signal',cross:'Crossing'};
 const points=[],signals=[],grid=new Map(),cell=(x,y)=>Math.floor(x/80)+','+Math.floor(y/80);
 let nearCrossing=false,elapsed=0,preview=false,last=0,near=[],filter='',open=false;
 const entries=[];
 let outline=null;
 const name=()=>outline&&inPoly(outline,me().x,me().y)?'Saburtalo':'Vake';
 function previewAt(pos){
   newState('Agent');preview=true;S.t=660;S.nextLead=Infinity;S.leads=[];
   spawnWorld(pos.slice(0,2),[...pos,100]);enterCar(MYCAR);if(window.FP)FP.on=true;
 }
 function saburtalo(){
   newState('Agent');preview=true;S.t=660;S.energy=75;S.nextLead=Infinity;S.leads=[];
   const pos=[-3057,-1592];
   spawnWorld(pos,[...pos,3.02,100]);enterCar(MYCAR);
   if(window.FP)FP.on=true;
   MYCAR.pixelView='delisi';
   toast('Saburtalo · Delisi','Nearby → Metro, shops and addresses');
 }
 function init(data){
   const sab=!!data.outline;
   if(sab)outline=data.outline;
   if(data.trees)extra=data;
   const all=data.points.concat((data.metro||[]).map(([n,x,y,en])=>['metro',x,y,n,en]));
   const fronts=new Map((data.fronts||[]).map(([id,...p])=>[id,p]));
   for(const [id,[k,x,y,label,en]] of all.entries()){
     const r=nearestRoad(x,y,85,k==='bus'||k==='metro'?4:5)||nearestRoad(x,y,85);
     const street=r?.r.en||r?.r.ru||(sab?'Saburtalo':'Vake');
     const n=label||names[k]+' · '+street;
     const a={k,x,y,n,en,sab,key:[k,x,y].join('/'),front:fronts.get(id),street,id:points.length,ex:x,ey:y};
     if(r){
       const len=Math.hypot(r.dx,r.dy)||1;
       Object.assign(a,{ux:r.dx/len,uy:r.dy/len,width:r.r.w,rx:r.qx,ry:r.qy});
       if(k==='light'||k==='cross'){
         if(r.r.c>=6||r.d>12)continue;
         a.axis=Math.abs(a.ux)>Math.abs(a.uy)?0:1;
         if(k==='light')signals.push(a);
       }else{
         [a.ex,a.ey]=entrance(x,y);
         if(a.front){
           const [X,Y,dx,dy]=a.front;
           if(!collide(X-dy*1.9,Y+dx*1.9,.4,false)){a.ex=X-dy*1.9;a.ey=Y+dx*1.9}
         }
         if(k==='bus'&&typeof Avenue!=='undefined'&&Avenue.near(x,y,8)){
           const stop=Avenue.stops.find(s=>Math.abs(s-x)<19);
           if(stop){a.island=stop; a.ex=stop+Math.sign(x-stop)*10;a.ey=Avenue.pos(a.ex).y}
         }
         if(collide(a.ex,a.ey,.4,false)){a.ex=r.qx;a.ey=r.qy}
       }
     }else if(a.front){
       const [X,Y,dx,dy]=a.front;
       a.ex=X-dy*1.9;a.ey=Y+dx*1.9;
     }else continue;
     if(k==='metro'){
       const number=1+entries.filter(b=>b.n===n).length;
       a.exit=number;
       // Prefer a pedestrian landing, clear of the station walls and traffic.
       let best=Infinity;
       for(let d=0;d<=24;d+=1.5)for(let i=0;i<16;i++){
         const u=x+d*Math.cos(i*Math.PI/8),v=y+d*Math.sin(i*Math.PI/8);
         if(collide(u,v,1.75,false))continue;
         const road=nearestRoad(u,v,32,5);
         const cost=d+Math.max(0,road?road.r.w/2+2.3-road.d:0)*8;
         if(cost<best){a.ex=u;a.ey=v;best=cost}
       }
       entries.push(a);
     }
     if(k==='tour'){a.ex=x;a.ey=y}
     const key=cell(a.ex,a.ey);if(!grid.has(key))grid.set(key,[]);
     grid.get(key).push(a);points.push(a);
   }
 }
 let extra={};
 function around(x,y,r){
   const list=[],radius=Math.ceil(r/80);
   for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++)
     for(const p of grid.get(cell(x+i*80,y+j*80))||[])if(hyp(x-p.ex,y-p.ey)<=r)list.push(p);
   return list;
 }
 function phase(s){const t=(elapsed+10*s.axis)%20;return t<8?'green':t<10?'amber':'red'}
 function ahead(c){
   if(!c||c.x< -7500||c.x>730||c.y< -3300||c.y>1270)return;
   const dx=Math.cos(c.a),dy=Math.sin(c.a);let best;
   for(const s of signals){
     const x=s.rx-c.x,y=s.ry-c.y,d=x*dx+y*dy;
     if(d<0||d>55||Math.abs(x*dy-y*dx)>s.width*.65||Math.abs(s.ux*dx+s.uy*dy)<.79)continue;
     if(!best||d<best.d)best={d,color:phase(s)};
   }
   return best;
 }
 function speed(c,v){
   if(!PL.car&&hyp(c.x-PL.x,c.y-PL.y)<32){
     const dx=PL.x-c.x,dy=PL.y-c.y,d=dx*Math.cos(c.a)+dy*Math.sin(c.a);
     if(d>0&&Math.abs(dx*Math.sin(c.a)-dy*Math.cos(c.a))<2.8&&nearCrossing)
       v=Math.min(v,Math.max(0,(d-c.l/2-2)*1.3));
   }
   if(typeof Walkers!=='undefined')v=Walkers.yieldTo(c,v);
   const light=ahead(c);
   if(!light||light.color==='green'||light.d<2)return v;
   return Math.min(v,Math.max(0,(light.d-c.l/2-3)*1.35));
 }
 const me=()=>PL.car||PL,dist=p=>hyp(p.ex-me().x,p.ey-me().y);
 function start(pixel=false,stop=false){
   newState('Agent');preview=true;S.t=630;S.energy=65;S.nextLead=Infinity;S.leads=[];
   const p=Avenue.lane(stop?-1063:pixel?-981:-2318,1,false);
   spawnWorld([p.x,p.y],[p.x,p.y,p.a,100]);enterCar(MYCAR);Avenue.spawn(p.x,p.y);
   if(stop||pixel){MYCAR.pixelView=stop?'bus':'pixel';if(window.FP)FP.on=true}
   toast('Vake · Ilia Chavchavadze Avenue','Tap Nearby to choose a destination');
 }
 function tick(dt){
   elapsed+=dt;
   if(elapsed-last<.2)return;
   if(typeof Avenue!=='undefined')Avenue.spawn(me().x,me().y);
   last=elapsed;
   const local=around(me().x,me().y,35);
   if(entries.length){
     for(const gate of entries){
       if(hyp(me().x-gate.ex,me().y-gate.ey)>62)continue;
       for(const side of [-1,1]){
         const key=gate.id*3+side;
         if(ent.peds.some(p=>p.commuter===key))continue;
         const x=gate.ex+gate.ux*side*5,y=gate.ey+gate.uy*side*5;
         const road=nearestRoad(x,y,24,5);
         if(collide(x,y,.6,false)||road&&road.d<road.r.w/2+.9)continue;
         const p=mkPed(x,y);
         p.commuter=key;p.a=Math.atan2(gate.ey-y,gate.ex-x);
         const n=nearestNode(x,y,false),edge=G.adj[n]?.find(e=>W_.roads[e.r].c===6);
         if(edge&&hyp(G.x[n]-x,G.y[n]-y)<5)p.e={from:n,to:edge.to,r:edge.r};
         ent.peds.push(p);
       }
     }
   }
   nearCrossing=!PL.car&&local.some(a=>a.k==='cross'&&dist(a)<a.width/2+2);
   near=local.filter(a=>!['cross','light'].includes(a.k)).sort((a,b)=>dist(a)-dist(b));
   const buttonTitle=S.target?.vake&&hyp(S.target.x-me().x,S.target.y-me().y)<10&&!PL.car?'Open':'Nearby';
   if($('vNearby').textContent!==buttonTitle)$('vNearby').textContent=buttonTitle;
   const inside=(me().x>=-3590&&me().x<=40&&me().y>=-640&&me().y<=1240)||(outline&&inPoly(outline,me().x,me().y))||local.length>0;
   $('vNearby').hidden=!inside;
   const l=ahead(PL.car),el=$('vSignal');
   el.hidden=!l;
   if(l){el.dataset.color=l.color;el.textContent=({green:'Go',amber:'Amber',red:'Stop'})[l.color]+' · '+Math.round(l.d)+' m'}
 }
 function action(){
   if(S.target?.vake){const a=near.find(p=>p.n===S.target.label&&dist(p)<10);if(a)return [.1,'Open · '+a.n,()=>show(a)]}
   const a=near.find(p=>dist(p)<7);
   if(a)return [1.8,'Open · '+a.n,()=>show(a)];
 }
 function close(){
   if(!open)return;
   open=false;closeOverlay();modal--;touchMode();lastT=performance.now();
 }
 function route(a){
   close();if(Lisi.auto)Lisi.stop();
   S.target={x:a.ex,y:a.ey,label:a.n,vake:true,tour:a.k==='tour'?a.en:undefined};routeT=0;routeFor='';updRoute(0);toast('Route · '+(a.sab?'Saburtalo':'Vake'),a.n);
 }
 const btn=(key,label)=>'<button data-v="'+key+'">'+esc(label)+'</button>';
 function migrateNotes(){
   if(!S.vNotes)return;
   for(const [key,name] of Object.entries(S.vNotes)){
     if(!/^\d+$/.test(key))continue;
     const matches=points.filter(p=>p.n===name);
     if(matches.length===1){S.vNotes[matches[0].key]=name;delete S.vNotes[key]}
   }
 }
 function show(p=null,initialFilter=''){
   migrateNotes();
   if(!open){
     if(modal||phoneOn||dlgState.on||INT||PARTY_ROOM)return;
     if(Lisi.auto)Lisi.stop();
     open=true;modal++;touchMode();filter=initialFilter;
   }

   overlay('<section id="vPanel"><header><b>'+(p?(p.sab?'Saburtalo':'Vake'):name())+' · '+(p?names[p.k]:'Nearby')+'</b>'+btn('close','Close ×')+'</header><div id="vBody"></div></section>');
   const box=$('vBody');
   if(!p){
     box.innerHTML='<input type="search" placeholder="Street, house number or name" aria-label="Search Vake and Saburtalo"><div class="vFilters">'+[['','All'],['tour','3D tours'],['metro','Metro'],['home','Buildings'],['food','Food'],['store','Shops'],['bus','Bus stops'],['saved','Saved']].map(([k,t])=>btn('f'+k,t)).join('')+'</div><div id="vRows"></div><small>© OpenStreetMap contributors · In-game prices, routes and entrance numbers</small>';
     const input=box.querySelector('input');
     function list(){
       const q=input.value.toLowerCase().split(/[\s,]+/).filter(Boolean);
       const num=q.find(w=>/^\d+$/.test(w));
       const rank=a=>num&&a.n.split(', ').at(-1)===num?0:1;
       const rows=points.filter(a=>a.k!=='light'&&a.k!=='cross'&&(!filter||(filter==='saved'?S.vNotes?.[a.key]:(filter==='store'?['market','shop','pharmacy'].includes(a.k):a.k===filter)))&&q.every(w=>(a.n+' '+a.street+' '+(a.en||'')+' '+(a.sab?'Saburtalo':'Vake')).toLowerCase().includes(w))).sort((a,b)=>rank(a)-rank(b)||dist(a)-dist(b));
       $('vRows').innerHTML=rows.slice(0,40).map(a=>'<button data-v="p'+a.id+'"><strong>'+Math.round(dist(a))+' m</strong>'+esc(a.n)+'<small>'+names[a.k]+(a.exit?' · Entrance '+a.exit:'')+(a.k==='home'?'':' · '+esc(a.street))+'</small></button>').join('')||'Try another address';
       for(const el of box.querySelectorAll('.vFilters button'))el.classList.toggle('active',el.dataset.v==='f'+filter);
     }
     input.oninput=list;input.onkeydown=e=>e.stopPropagation();list();
     box.onclick=e=>{const k=e.target.closest('button')?.dataset.v;if(k?.startsWith('f')){filter=k.slice(1);list()}};
   }else{
     let html=btn('back','‹ Nearby')+'<h2>'+esc(p.n)+(p.exit?' · Entrance '+p.exit:'')+'</h2><p>'+esc(p.street)+' · '+Math.round(dist(p))+' m away</p>';
     if(p.k==='tour'&&dist(p)<=(PL.car?20:12)){
       html+=btn('enter','Enter 3D · '+p.n);
     }else if(PL.car||dist(p)>10){
       html+=btn('route','Get directions');
       if(PL.car&&dist(p)<=10)html+=Math.abs(PL.car.v)<4?btn('exit','Exit car'):'<p>Stop and exit the car</p>';
     }else if(p.k==='metro'){
       html+=btn('ride','Take the metro · $0.30');
     }else if(p.k==='bus'){
       html+='<p>City bus · Fare $0.40</p>';
       const stops=new Set([p.n]);
       for(const a of points.filter(t=>t.k==='bus'&&!collide(t.ex,t.ey,.45,false)).sort((a,b)=>dist(a)-dist(b))){
         if(stops.has(a.n)||dist(a)<100)continue;
         stops.add(a.n);html+=btn('b'+a.id,a.n+' · '+minutes(a)+' min');
       }
     }else if(p.k==='home'){
       const flats=Live.mapped.filter(l=>hyp(l.x-p.x,l.y-p.y)<85).sort((a,b)=>hyp(a.x-p.x,a.y-p.y)-hyp(b.x-p.x,b.y-p.y));
       html+='<p>Listings within 85 m · '+flats.length+'</p>'+flats.slice(0,8).map(l=>btn('l'+l.id,l.addr+' · '+l.priceLabel)).join('')+btn('note',S.vNotes?.[p.key]?'Remove from saved':'Save address');
     }else{
       if(p.k==='shop')html+='<p>Local business · leave your business card.</p>'+btn('contact',S.vCards?.[p.id]?'Card already left':'Leave a card · 5 min');
       for(const [i,[label,cost,energy]] of goods(p).entries())html+=btn('g'+i,label+' · $'+cost+' · +'+energy+' energy');
       html+=btn('note',S.vNotes?.[p.key]?'Remove from saved':'Save place');
     }
     box.innerHTML=html;
   }
   $('vPanel').onclick=e=>{
     const k=e.target.closest('button')?.dataset.v;if(!k)return;
     if(k==='close')return close();
     if(k==='back')return show();
     if(/^p\d+$/.test(k))return show(points[+k.slice(1)]);
     if(k==='enter'){close();FlatTours.enter(p.en);return}
     if(k==='route')return route(p);
     if(k==='exit'){exitCar();return show(p)}
     if(!p||PL.car||dist(p)>10)return;
     if(k==='ride'){close();metro(p);return}
     if(k==='contact'){
       S.vCards??={};
       if(!S.vCards[p.id]){S.vCards[p.id]=true;S.t+=5;S.rep=Math.min(100,S.rep+1);close();toast('Card left','Reputation +1')}
       return;
     }
     if(k==='note'){
       S.vNotes??={};
       if(S.vNotes[p.key]){delete S.vNotes[p.key];close();toast('Place removed',p.n);return}
       S.vNotes[p.key]=p.n;close();toast('Nearby → Saved',p.n);return;
     }
     if(k[0]==='l'){
       const a=Live.mapped.find(l=>l.id===k.slice(1));if(!a)return show(p);
       close();window.open('https://hge.ge/listing/'+a.id,'_blank','noopener');return;
     }
     if(k[0]==='b'){
       const a=points[+k.slice(1)];if(!pay(.4))return;
       S.t+=minutes(a);PL.x=cam.x=a.ex;PL.y=cam.y=a.ey;near=[];if(S.target?.vake)S.target=null;close();routeT=0;toast('Bus stop',a.n);return;
     }
     if(k[0]==='g'){
       const [label,cost,energy]=goods(p)[+k.slice(1)];if(!pay(cost))return;
       const old=S.energy;S.energy=Math.min(100,old+energy);S.t+=4;close();toast(label,'Balance '+usd(S.money)+' · energy '+Math.round(S.energy));return;
     }
   };
 }
 function goods(p){
   return p.k==='food'?[['Coffee',3,25],['Lunch',9,65]]:p.k==='market'?[['Water',1,10],['Fruit',3,25]]:p.k==='pharmacy'?[['Mineral water',1,10]]:[];
 }
 function pay(sum){if(S.money<sum){close();toast('Insufficient funds');return false}S.money=Math.round((S.money-sum)*100)/100;return true}
 function minutes(a){return Math.ceil(dist(a)/250)+2}
 const bar=document.createElement('div');
 bar.innerHTML='<button hidden id="vNearby">Nearby</button><div id="vSignal" hidden></div>';
 $('streetHomes').append(bar);
 $('vNearby').onclick=()=>show(!PL.car&&S.target?.vake?near.find(p=>p.n===S.target.label&&dist(p)<10):null);
 addEventListener('keydown',e=>{if(open&&e.key==='Escape'){e.stopImmediatePropagation();close()}},true);
 return {get extra(){return extra},init,previewAt,points,entries,saburtalo,name,around,phase,speed,tick,action,start,show,get preview(){return preview}};
})();
