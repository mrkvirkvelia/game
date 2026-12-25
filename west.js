// Public HGE catalogue points. Positions denote the complex, not a private entrance.
const West={
 entries:[
  ['o15372','Avto Varazi, 64',-6441,-3187,41,5,5],
  ['o5293','Avto Varazi, 99d',-6147,-3295,65,4,5],
  ['o10188','Avto Varazi, 97',-5874,-3104,160,2,null],
  ['o15049','Avto Varazi, 28a',-5277,-2813,70,2,9],
  ['o6048','Ilia Chavchavadze, 39',-2265,-120,150,11,14],
  ['o16175','Permtserta, 111/1',-5117,-3111,51,3,5]
 ].map(([id,addr,x,y,area,floor,floors])=>({id,addr,x,y,area,floor,floors,dist:id==='o6048'?'Vake':'Lisi'})),
 options:[
  ['west','Avto Varazi → Vake','Full drive · from No. 64 to Chavchavadze'],
  ['varazi','Avto Varazi, 28a','Drive past the building'],
  ['vake','Vake · Chavchavadze, 39','Start on the avenue'],
  ['111','Permtserta, 111/1','Drive past Archtour Lisi']
 ],
 menu(){
   modal++;
   overlay('<div style="display:flex;align-items:center;justify-content:space-between"><b>Lisi · Saburtalo · Vake</b><button id="westBack" style="min-height:44px">Missions</button></div><div class="mpick">'+this.options.map(([k,a,b])=>'<button class="big" data-trip="'+k+'" style="background:#032d6a;color:white"><b>'+a+'</b><small>'+b+'</small></button>').join('')+'</div><button id="westPlan" class="big">Map · from Delisi to Permtserta</button>');
   const close=()=>{closeOverlay();modal--;};
   $('westBack').onclick=()=>{close();if(PL)location.href='./?v=david1';else startScreen();};
   $('westPlan').onclick=()=>{close();if(PL)location.href='./?district=lisi';else Lisi.district();};
   for(const b of $('ovbox').querySelectorAll('[data-trip]'))b.onclick=()=>{audioInit();close();this.launch(b.dataset.trip);};
 },
 route(){
   const points=[[-6449,-3200],[-4871,-2388],[-2361,-100]],out=[];
   for(let i=1;i<points.length;i++){
     const p=astar(nearestNode(...points[i-1],true),nearestNode(...points[i],true),true);
     if(!p)throw Error('No route to Vake');
     for(let j=p.length-2;j>=0;j-=2)if(!out.length||out.at(-1)[0]!==p[j]||out.at(-1)[1]!==p[j+1])out.push([p[j],p[j+1]]);
   }
   return out;
 },
 launch(key){
   this.key=key;this.cursor=0;
   if(!Lisi.original)Lisi.original=Lisi.path;
   let path=Lisi.original;
   if(key==='west'||key==='vake'){
     path=this.route();
     if(key==='vake'){
       let d=0,i=path.length-1;
       while(i>0&&d<390){d+=hyp(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);i--;}
       path=path.slice(i);
     }
   }
   if(key==='varazi')path=[[-5306,-2800],[-5249,-2797],[-5220,-2805]];
   Lisi.setPath(path);Lisi.start(true);
   if(key!=='111')S.t=650;
   this.refresh();
 },
 refresh(){
   const c=PL.car||PL;
   const dist=l=>hyp(l.x-c.x,l.y-c.y);
   this.flat=this.key==='varazi'?this.entries[3]:this.key==='vake'?this.entries[4]:this.key==='west'?this.entries.reduce((a,b)=>dist(a)<dist(b)?a:b):this.entries[5];
   const label='Apartment · '+this.flat.addr.split(', ')[1];
   if($('lisiFlat').textContent!==label)$('lisiFlat').textContent=label;
 },
 task(){
   const l=this.flat;
   if(!Lisi.auto&&S.target)return S.target.label+' · '+Math.round(hyp(PL.x-S.target.x,PL.y-S.target.y))+' m away';
   if(!Lisi.auto)return l.dist+' · '+l.addr+' · Driving';
   if(this.key==='west'){
     const c=MYCAR,r=nearestRoad(c.x,c.y,24);
     return (r?.r.en||r?.r.ru||'Avto Varazi → Vake')+' · to Vake '+((Lisi.length-Lisi.distance)/1000).toFixed(1)+' km';
   }
   return l.dist+' · '+l.addr+' · Auto drive';
 },
 camera(cam,h){
   const c=MYCAR,side=this.key==='varazi';
   const vake=(this.key==='vake'||this.key==='west')?Math.max(0,1-Math.abs(Lisi.length-Lisi.distance-83)/87):0;
   const towardFacade=Math.atan2(-120-c.y,-2265-c.x);
   const yaw=side?-.99:FP.cy+vake*angDiff(FP.cy,towardFacade);
   const d=side?8.8:9;
   const x=c.x-d*Math.cos(yaw),z=c.y-d*Math.sin(yaw);
   cam.position.set(x,Math.max(h+(side?4.8:3.8)+vake*2,FlightWorld.ground(x,z)+1.1),z);
   cam.lookAt(c.x+Math.cos(yaw)*7,h+(side?2.3:1.4)+vake*1.3,c.y+Math.sin(yaw)*7);
 },
 addresses(){
   if(modal||phoneOn)return;
   modal++;
   overlay('<div style="display:flex;justify-content:space-between;align-items:center"><b>Tbilisi · Apartments Homes in Georgia</b><button id="westClose" style="min-height:44px">Close ×</button></div><div class="mpick">'+this.entries.map((l,i)=>'<button class="big" data-flat="'+i+'" style="background:#032d6a;color:white"><b>'+l.addr+'</b><small>'+l.dist+' · '+l.area+' m² · floor '+l.floor+'</small></button>').join('')+'</div>');
   const close=()=>{closeOverlay();modal--;touchMode();};
   $('westClose').onclick=close;
   for(const b of $('ovbox').querySelectorAll('[data-flat]'))b.onclick=()=>{close();Lisi.gallery(this.entries[+b.dataset.flat]);};
 },
 flight(){
   return this.entries.slice(0,5).map(l=>{
     const ll=FlightWorld.toLatLon(l.x,l.y);
     return {id:l.id,x:ll.lon,y:ll.lat,t:l.addr,d:l.dist,photos:Array.from({length:9},(_,i)=>new URL('photos/'+l.id+'_'+i+'.jpg',location.href).href),approx:true,priceLabel:l.dist,facts:l.area+' m² · floor '+l.floor,location:'Tbilisi, Georgia'};
   });
 }
};
