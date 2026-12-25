/* The same local DEM, Mercator projection and imagery source as Homes in Georgia Flight. */
const FlightWorld={dem:null,size:1536,datum:480,satellite:localStorage.getItem('zazhgi-satellite')!=='off',bridges:new Map(),bridgeCell:100,
 async load(){const r=await fetch('flight/tbilisi.bin');if(!r.ok)throw Error('Не загрузился рельеф Flight');let bytes;if(r.body?.getReader){const reader=r.body.getReader(),chunks=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);size+=value.length;const status=document.getElementById('lmsg'),bar=document.getElementById('lpb');if(status)status.textContent='Flight · Tbilisi terrain: '+(size/1048576).toFixed(1)+' MB';if(bar)bar.style.width=(90+8*Math.min(1,size/4718592))+'%';}const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length;}bytes=all.buffer;}else bytes=await r.arrayBuffer();if(bytes.byteLength!==1536*1536*2)throw Error('Неверный формат высот Flight');this.dem=new Int16Array(bytes);},
 toLatLon(x,y){const m=W_.meta;return {lat:m.origin[0]-y/m.ky,lon:m.origin[1]+x/m.kx};},
 mercator(lat,lon,z=16){const n=2**z;return {x:(lon+180)/360*n,y:(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n};},
 toFlight(lat,lon){const p=this.mercator(lat,lon,14);return {x:(p.x-10229)*4096,y:(p.y-6099)*4096};},
 fromTile(tx,ty,z=16){const n=2**z,lon=tx/n*360-180,lat=Math.atan(Math.sinh(Math.PI*(1-2*ty/n)))*180/Math.PI,m=W_.meta;return [(lon-m.origin[1])*m.kx,(m.origin[0]-lat)*m.ky];},
 rawHeight(x,y){if(!this.dem)return 0;const ll=this.toLatLon(x,y),p=this.toFlight(ll.lat,ll.lon),u=clamp(p.x/64+575.5,0,1534.999),v=clamp(p.y/64+703.5,0,1534.999),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*1536+i,d=this.dem;return ((d[k]*(1-a)+d[k+1]*a)*(1-b)+(d[k+1536]*(1-a)+d[k+1537]*a)*b)-this.datum;},
 // One nested Mercator lattice for both detail levels. Interpolate the exact
 // diagonal used by the renderer, including when a new tile is still loading.
 ground(x,y){
   if(!this.dem)return 0;
   const ll=this.toLatLon(x,y),p=this.mercator(ll.lat,ll.lon,22);
   const i=Math.floor(p.x),j=Math.floor(p.y),u=p.x-i,v=p.y-j;
   const a=this.node(i,j),d=this.node(i+1,j+1);
   return u>v?a*(1-u)+this.node(i+1,j)*(u-v)+d*v:a*(1-v)+this.node(i,j+1)*(v-u)+d*u;
 },
 nodes:new Map(),
 node(i,j){
   const key=i*4194304+j,old=this.nodes.get(key);
   if(old!==undefined)return old;
   // Cubic B-spline filter removes steps in the integer DEM on slopes.
   const x=clamp((i/256-10229)*64+575.5,1,1533.999),
         y=clamp((j/256-6099)*64+703.5,1,1533.999);
   const ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy,d=this.dem;
   const a=(1-u)**3,b=4-6*u*u+3*u**3,c=1+3*u+3*u*u-3*u**3,e=u**3;
   const row=k=>a*d[k-1]+b*d[k]+c*d[k+1]+e*d[k+2],k=iy*1536+ix;
   const h=((1-v)**3*row(k-1536)+(4-6*v*v+3*v**3)*row(k)
     +(1+3*v+3*v*v-3*v**3)*row(k+1536)+v**3*row(k+3072))/36-this.datum;
   if(this.nodes.size>360000)this.nodes.clear();
   // The elevation raster includes buildings. Give both carriageways one
   // crossfall-free street profile, shared by visual terrain and tyre contacts.
   let level=h;
   const wx=((i/4194304)*360-180-W_.meta.origin[1])*W_.meta.kx;
   if(typeof Avenue!=='undefined'&&wx>Avenue.min-60&&wx<Avenue.max+60){
     const wy=(W_.meta.origin[0]-Math.atan(Math.sinh(Math.PI*(1-2*j/4194304)))*180/Math.PI)*W_.meta.ky;
     const across=wy-Avenue.center(wx);
     if(Math.abs(across)<65){
       const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
       const weight=smooth((65-Math.abs(across))/44)*smooth((wx-Avenue.min+60)/60)*smooth((Avenue.max+60-wx)/60);
       const angle=Avenue.pos(wx).a,along=wx+Math.sin(angle)*Math.cos(angle)*across;
       let profile=0;
       for(let k=-4;k<=4;k++){
         const u=along+k*22;
         profile+=this.rawHeight(u,Avenue.center(u))*(5-Math.abs(k))/25;
       }
       level+=(profile-h)*weight;
     }
   }else if(wx> -2560&&wx< -2010){
     const wy=(W_.meta.origin[0]-Math.atan(Math.sinh(Math.PI*(1-2*j/4194304)))*180/Math.PI)*W_.meta.ky;
     const along=(wx+2280)*.9815+(wy+76)*.1914;
     const across=Math.abs((wy+76)*.9815-(wx+2280)*.1914);
     if(across<65){
       const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
       const weight=smooth((65-across)/44)*smooth((wx+2560)/70)*smooth((-2010-wx)/70);
       let profile=0;
       for(let k=-4;k<=4;k++){
         const d=along+k*22;
         profile+=this.rawHeight(-2280+.9815*d,-76+.1914*d)*(5-Math.abs(k))/25;
       }
       level+=(profile-h)*weight;
     }
   }
   this.nodes.set(key,level);return level;
 },
 prepare(){
   this.nodes.clear();this.bridges.clear();this.spans=[];
   for(const r of W_.roads){
     if(!r.br||r.p.length<4)continue;
     const p=r.p,points=[],half=r.c===6?2.3:r.w/2;
     let length=0;
     for(let i=0;i+3<p.length;i+=2){
       const dx=p[i+2]-p[i],dy=p[i+3]-p[i+1],L=hyp(dx,dy),n=Math.ceil(L/3);
       for(let k=0;k<n;k++)points.push({x:p[i]+dx*k/n,y:p[i+1]+dy*k/n,s:length+L*k/n});
       length+=L;
     }
     if(!length)continue;
     points.push({x:p.at(-2),y:p.at(-1),s:length});
     const a=this.ground(p[0],p[1]),b=this.ground(p.at(-2),p.at(-1));
     const span={r,points,length,half};this.spans.push(span);
     points.forEach((q,i)=>{
       const prev=points[i-1]||q,next=points[i+1]||q,dx=next.x-prev.x,dy=next.y-prev.y,L=hyp(dx,dy)||1;
       q.nx=-dy/L;q.ny=dx/L;
       const t=q.s/length,arch=Math.min(1.9,length*.017)*4*t*(1-t);
       const blend=clamp(Math.min(q.s,length-q.s)/13,0,1);
       const edge=side=>{
         const x=q.x+q.nx*half*side,y=q.y+q.ny*half*side,h=this.ground(x,y);
         return {x,y,h:Math.max(h,lerp(h,lerp(a,b,t)+arch,blend))+.045};
       };
       q.l=edge(-1);q.r=edge(1);
       if(!i)return;
       const seg={span,prev,q,dx:q.x-prev.x,dy:q.y-prev.y,len:q.s-prev.s};
       for(let x=Math.floor((q.x-half-4)/100);x<=Math.floor((q.x+half+4)/100);x++)
       for(let y=Math.floor((q.y-half-4)/100);y<=Math.floor((q.y+half+4)/100);y++){
         const key=x+','+y;
         if(!this.bridges.has(key))this.bridges.set(key,[]);
         this.bridges.get(key).push(seg);
       }
     });
   }
 },
 triangle(x,y,a,b,c){
   const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y,det=bx*cy-cx*by;
   if(Math.abs(det)<1e-8)return null;
   const u=((x-a.x)*cy-(y-a.y)*cx)/det,v=((y-a.y)*bx-(x-a.x)*by)/det;
   if(u< -1e-6||v< -1e-6||u+v>1.000001)return null;
   return a.h+(b.h-a.h)*u+(c.h-a.h)*v;
 },
 deck(x,y){
   const list=this.bridges.get(Math.floor(x/100)+','+Math.floor(y/100));
   if(!list)return null;
   let best=null;
   for(const seg of list){
     const {prev,q,dx,dy,len,span}=seg;
     // Interpolate the two actual deck triangles, also at bends.
     const side=((y-prev.y)*dx-(x-prev.x)*dy)/len;
     if(Math.abs(side)>span.half+.5)continue;
     const h1=this.triangle(x,y,prev.l,prev.r,q.l);
     const h=h1??this.triangle(x,y,q.l,prev.r,q.r);
     if(h==null)continue;
     const u=clamp(((x-prev.x)*dx+(y-prev.y)*dy)/(len*len),0,1);
     if(!best||best.h<h)best={h,side,s:prev.s+u*len,seg};
   }
   return best;
 },
 height(x,y){const g=this.ground(x,y),d=this.deck(x,y);return d?Math.max(g,d.h):g;},
 // Keep the layer selected at entry, including when turning on the deck.
 layers:new WeakMap(),
 underpass(c){
   const hit=this.deck(c.x,c.y),last=this.layers.get(c);
   if(!hit){this.layers.delete(c);return false;}
   if(last?.span===hit.seg.span)return last.below;
   const {dx,dy,len,span}=hit.seg;
   const transverse=Math.abs(Math.cos(c.a)*dx+Math.sin(c.a)*dy)<.65*len;
   const below=transverse&&hit.s>3&&span.length-hit.s>3&&hit.h-this.ground(c.x,c.y)>.75;
   this.layers.set(c,{span,below});return below;
 },
 // Fit to four tyre patches, then lift by the residual on uneven ground.
 vehiclePose(c,suv){
   const a=suv?1.335:Math.max(.4,c.l*.31),b=suv?.833:c.w*.42;
   const co=Math.cos(c.a),si=Math.sin(c.a);
   const below=this.underpass(c);
   const at=(f,s)=>{
     const x=c.x+co*f-si*s,y=c.y+si*f+co*s;
     if(below)return this.ground(x,y);
     const hit=this.deck(x,y);
     if(hit&&Math.abs(co*hit.seg.dx+si*hit.seg.dy)<.65*hit.seg.len&&!this.deck(c.x,c.y))return this.ground(x,y);
     return hit?Math.max(this.ground(x,y),hit.h):this.ground(x,y);
   };
   const fl=at(a,-b),fr=at(a,b),rl=at(-a,-b),rr=at(-a,b);
   const pitch=Math.atan2(fl+fr-rl-rr,4*a),roll=-Math.atan2(fr+rr-fl-rl,4*b);
   const h=Math.max((fl+rr)/2,(fr+rl)/2,at(0,0));
   return {h,pitch,roll};
 },
 rail(x,y,radius,car){
   const hit=this.deck(x,y);if(!hit)return null;
   const {side,s,seg:{span,dx,dy,len}}=hit;
   if(span.length<24||s<3||s>span.length-3)return null;
   if(car&&!this.layers.has(car)&&Math.abs(dx*Math.cos(car.a)+dy*Math.sin(car.a))<len*.65)return null;
   const depth=Math.abs(side)+radius+.22-span.half;if(depth<=0)return null;
   const nx=Math.sign(side)*dy/len,ny=-Math.sign(side)*dx/len;
   return [depth*nx,depth*ny,nx,ny];
 },
 tileURL(x,y,z){return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;},
 toggle(){this.satellite=!this.satellite;localStorage.setItem('zazhgi-satellite',this.satellite?'on':'off');if(window.FP?.setSatellite)FP.setSatellite(this.satellite);toast(this.satellite?'Карта Flight · спутник':'Карта Flight · схема','Рельеф и географические координаты сохраняются в обоих режимах.');}
};
window.FlightWorld=FlightWorld;
const worldHeight=(x,y)=>FlightWorld.height(x,y);
function openFlightMap(onPick){
 const home=typeof onPick==='function';
 if($('flightPanel')||(!home&&(modal||dlgState.on||INT||PARTY_ROOM||!PL)))return;
 if(!home)campaignSave();
 modal++;
 const current=home?null:PL.car||PL;
 const ll=current&&FlightWorld.toLatLon(current.x,current.y);
 const labels={title:'Карта Flight',empty:'Нет объектов с координатами',objects:'объектов',satellite:'Satellite',scheme:'Схема 3D',loading:'Загрузка…',noImagery:'Нет снимков',error:'Не удалось загрузить 3D',pause:'Пауза',play:'Продолжить',prev:'Предыдущий объект',next:'Следующий объект',close:'Закрыть',back:'Предыдущее фото',forward:'Следующее фото',progress:'Положение в полёте',photo:'Увеличить фото'};
 const player=ll?[{id:'player',x:ll.lon,y:ll.lat,t:'Вы здесь · Зажги город',d:'',photos:[],approx:false,priceLabel:'Ваше положение',facts:'Карта Flight',location:'Тбилиси'}]:[];
 const data={type:'hge-flight-data',variant:'compact',lang:'ru',labels,start:home?'o16175':S.target?.liveId||(Lisi.active?(West.flat?.id||'o16175'):'player'),items:[...player,...Live.flight()]};
 Live.refresh();
 const panel=document.createElement('section');panel.id='flightPanel';
 panel.innerHTML='<iframe id="flightMapFrame" title="Карта Тбилиси Flight"></iframe><button id="flightClose">‹ Назад</button>';
 document.body.append(panel);
 const frame=$('flightMapFrame');
 let closed=false;
 const escape=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();close()}};
 const close=()=>{
   if(closed)return;
   closed=true;removeEventListener('cityfeed',update);removeEventListener('message',receive);removeEventListener('keydown',escape,true);
   panel.remove();modal--;lastT=performance.now();touchMode();
 };
 const send=()=>frame.contentWindow?.postMessage(data,location.origin);
 const update=e=>{if(e.detail){data.items=[...player,...Live.flight()];send()}};
 addEventListener('cityfeed',update);
 const receive=e=>{
   if(e.origin!==location.origin||e.source!==frame.contentWindow)return;
   if(e.data?.type==='hge-flight-ready')send();
   if(e.data?.type==='zazhgi-flight-close')close();
   if(e.data?.type==='zazhgi-flight-route'){
     const p=Live.mapped.find(l=>l.id===e.data.id);
     if(!p)return;
     if(home){close();onPick(p.id);return}
     const dest=Live.destination(p);
     if(!dest){window.open('https://hge.ge/listing/'+p.id,'_blank','noopener');return}
     close();if(Lisi.auto)Lisi.stop();S.target=dest;routeFor='';routeT=0;toast('Маршрут на карте',p.addr);
   }
 };
 addEventListener('message',receive);addEventListener('keydown',escape,true);
 $('flightClose').onclick=close;frame.onload=send;frame.src='flight/flight.html?v=mobile3';
}
