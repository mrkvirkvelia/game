// Separate drive preview. It never replaces a campaign or a free-play save.
const Lisi={
  active:false,auto:false,
  async extend(map,bld){
    const response=await fetch('data/lisi111.json?v=names1');
    if(!response.ok)throw Error('Lisi unavailable');
    const data=await response.json();
    this.origin=data.origin;
    map.roads.push(...data.roads);map.areas.push(...data.areas);
    bld.push(...data.buildings,[16.5,2,data.house]);
    map.meta.bounds[0]=-7050;map.meta.bounds[1]=-3660;
    this.path=[[56,-76],[41,-62],[18,-41],[-36,9],[-58,28],[-88,47]].map(([x,y])=>[x+this.origin[0]-1.26,y+this.origin[1]-1.42]);
    this.setPath(this.path);
  },
  setPath(path){
    this.path=path;
    this.length=0;
    this.segments=this.path.slice(1).map(([x,y],i)=>{
      const [X,Y]=this.path[i],a=Math.atan2(y-Y,x-X),start=this.length;
      this.length+=hyp(x-X,y-Y);return {X,Y,a,start,end:this.length};
    });
  },
  delisi:[-3062,-1592.7,Math.atan2(2,-23)],
  target(){return {x:this.origin[0]-36,y:this.origin[1]+9,label:'Lisi · Permtserta 111/1'};},
  navigate(){
    if(!this.origin)return;
    if(this.auto)this.stop();
    S.target=this.target();routeFor='';routeT=0;
    if(!this.active)toast('Lisi · Permtserta 111/1','Follow the red line');
  },
  fromDelisi(){
    this.start(false);
    const [x,y,a]=this.delisi;
    Object.assign(MYCAR,{x,y,a});Object.assign(PL,{x,y,a});cam.x=x;cam.y=y;
    if(window.FP)FP.cy=a;
    this.navigate();
  },
  district(){
    modal++;
    overlay(`<section id="lisiPlan"><div style="display:flex;align-items:center;justify-content:space-between"><b>Saburtalo → Lisi</b><button id="lisiHome">Missions and training</button></div>
    <canvas id="lisiPlanMap" width="1140" height="550" style="display:block;width:100%;height:auto;max-height:48dvh;object-fit:contain;background:#26313b;border-radius:12px;margin:7px auto"></canvas>
    <div style="display:flex;gap:6px"><button id="lisiPass" style="background:#cf1734">Drive past the house</button><button id="lisiGo">Start at Delisi</button></div>
    <small>Permtserta 111/1 · 3,78 km from Delisi · © OpenStreetMap</small></section>`);
    for(const b of $('lisiPlan').querySelectorAll('button'))b.style.cssText+=';border:none;border-radius:12px;padding:9px 13px;min-height:44px;color:white;font:700 14px system-ui;'+(b.id==='lisiPass'?'flex:1':'background:#032d6a');
    const c=$('lisiPlanMap'),g=c.getContext('2d'),[x,y]=this.delisi,t=this.target();
    const path=astar(nearestNode(x,y,true),nearestNode(t.x,t.y,true),true)||[];
    const xx=path.filter((_,i)=>i%2===0),yy=path.filter((_,i)=>i%2);
    const xmin=Math.min(x,t.x,...xx),xmax=Math.max(x,t.x,...xx),ymin=Math.min(y,t.y,...yy),ymax=Math.max(y,t.y,...yy);
    const scale=Math.min(940/(xmax-xmin),380/(ymax-ymin)),X=v=>570+(v-(xmax+xmin)/2)*scale,Y=v=>275+(v-(ymax+ymin)/2)*scale;
    g.drawImage(MINI,X(W_.bounds[0]),Y(W_.bounds[1]),MINI.width*scale/MS,MINI.height*scale/MS);
    g.fillStyle='#09182c66';g.fillRect(0,0,c.width,c.height);
    g.beginPath();g.lineJoin='round';
    for(let i=0;i<path.length;i+=2)g.lineTo(X(path[i]),Y(path[i+1]));
    g.lineWidth=14;g.strokeStyle='white';g.stroke();g.lineWidth=8;g.strokeStyle='#ee2749';g.stroke();
    function pin(a,b,s,right){
      const x=X(a),y=Y(b);g.fillStyle=right?'#0759aa':'#ce1438';
      g.beginPath();g.arc(x,y,15,0,TAU);g.fill();g.lineWidth=5;g.strokeStyle='white';g.stroke();
      g.font='bold 32px system-ui';const w=g.measureText(s).width+36,l=right?x-w-28:x+28;
      g.beginPath();g.roundRect(l,y-32,w,64,15);g.fill();g.fillStyle='white';g.fillText(s,l+18,y+11);
    }
    pin(x,y,'Saburtalo · m. Delisi',true);pin(t.x,t.y,'Lisi · Permtserta 111/1',false);
    const close=()=>{closeOverlay();modal--;};
    $('lisiHome').onclick=()=>{close();startScreen();};
    $('lisiPass').onclick=()=>{audioInit();close();this.start(true);};
    $('lisiGo').onclick=()=>{audioInit();close();this.fromDelisi();};
    c.onclick=e=>{const b=c.getBoundingClientRect();if(e.clientY<b.top+b.height/2)$('lisiPass').click();else $('lisiGo').click();};
  },
  start(auto){
    if(!this.path)return;
    if(!this.active){
      this.active=true;newState('Agent');S.leads=[];S.nextLead=Infinity;S.t=960;
      spawnWorld(this.path[0],[...this.path[0],this.segments[0].a,100]);
      const bar=document.createElement('div');bar.id='lisiBar';
      bar.style.cssText='position:fixed;z-index:22;bottom:calc(20px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;gap:6px';
      bar.innerHTML='<button id="westTrips">Missions</button><button id="lisiRide"></button><button id="lisiFlat">Apartment</button>';
      for(const b of bar.children)b.style.cssText='border-radius:24px;background:#032d6aeb;border:1px solid #ffffff70;color:white;min-height:44px;padding:0 9px;font:600 13px system-ui;white-space:nowrap';
      const missions=bar.firstElementChild;
      document.body.append(missions,bar);
      missions.style.cssText+=';position:fixed;left:calc(12px + env(safe-area-inset-left));top:calc(137px + env(safe-area-inset-top));z-index:22;background:#bc1431';
      $('westTrips').onclick=()=>{location.href='./?v=david1';};
      $('lisiFlat').onclick=()=>this.gallery();
      $('lisiRide').onclick=()=>{if(this.auto)this.stop();else this.start(true);};
    }
    S.target=null;routePath=null;this.auto=auto;
    if(auto){$('toast').style.opacity=0;hint('');}this.distance=0;this.delay=.7;
    ent.cars=[MYCAR];ent.peds=[];enterCar(MYCAR);
    this.place(0);this.label();
    if(window.FP){FP.on=true;FP.cabin=false;FP.cy=MYCAR.a;FP.look=FP.pitch=0;FP.camD=null;}
    touchMode();
  },
  label(){$('lisiRide').textContent=this.auto?'Drive':'Auto drive';},
  place(speed){
    const index=this.segments.findIndex(v=>v.end>=this.distance);
    const s=this.segments[index]||this.segments.at(-1);
    const t=this.distance-s.start,c=MYCAR;
    PL.x=c.x=s.X+Math.cos(s.a)*t;PL.y=c.y=s.Y+Math.sin(s.a)*t;
    let angle=s.a;
    const before=this.segments[index-1],after=this.segments[index+1];
    const blend=Math.min(4,(s.end-s.start)/2);
    if(before&&t<blend)angle+=angDiff(s.a,before.a)*.5*(1-t/blend);
    if(after&&s.end-this.distance<blend)angle+=angDiff(s.a,after.a)*.5*(1-(s.end-this.distance)/blend);
    PL.a=c.a=angle;c.v=speed;c.vx=Math.cos(angle)*speed;c.vy=Math.sin(angle)*speed;
  },
  stop(){
    this.auto=false;this.label();
    if(window.FP){FP.look=0;FP.pitch=0;FP.camD=null;}
  },
  tick(dt){
    if(this.active&&West.key)West.refresh();
    if(!this.auto)return false;
    if(keys.w||keys.s||keys.a||keys.d||keys.arrowup||keys.arrowdown||keys.arrowleft||keys.arrowright||keys[' ']||touch.gas||touch.brk||touch.on||pressed.e||PL.car!==MYCAR){
      this.stop();return false;
    }
    if(window.FP&&!FP.ready)FP.on=true;
    if(this.delay>0){this.delay-=dt;return true;}
    const remaining=this.length-this.distance;
    const limit=West.key==='varazi'?5:West.key==='west'||West.key==='vake'?(remaining<170?9:16):12;
    const speed=Math.min(limit,Math.sqrt(10*(this.length-this.distance)));
    this.distance=Math.min(this.length,this.distance+speed*dt);this.place(speed);
    if(this.distance>=this.length){this.place(0);this.stop();}
    return true;
  },
  camera(cam,h){
    if(West.key&&West.key!=='111')return West.camera(cam,h);
    const d=this.distance,c=MYCAR,pan=Math.min(1,Math.max(0,(d-33)/48),Math.max(0,(this.length-d)/43));
    const a=c.a-pan*1.28,back=9+1.6*pan;
    cam.position.set(c.x-back*Math.cos(a),h+3.2+pan*2.5,c.y-back*Math.sin(a));
    cam.lookAt(c.x+Math.cos(a)*6,h+1.4+pan*1.6,c.y+Math.sin(a)*6);
  },
  gallery(selected){
    if(modal||phoneOn)return;
    const flat=selected||West.flat||West.entries[5];modal++;let i=0;
    overlay('<div style="display:flex;align-items:center;justify-content:space-between"><b>Tbilisi · '+flat.dist+' · '+flat.addr+' · '+flat.area+' m² · floor '+flat.floor+(flat.floors?'/'+flat.floors:'')+'</b><button id="lisiClose">Close ✕</button></div><img id="lisiImg" style="width:100%;height:49dvh;object-fit:contain"><div style="display:flex;align-items:center;justify-content:space-between"><button id="lisiList">Addresses</button><button id="lisiPrev">←</button><span id="lisiCount"></span><button id="lisiNext">→</button><a style="color:inherit" href="https://hge.ge/listing/'+flat.id+'" target="_blank" rel="noopener">Listing ↗</a></div>');
    for(const b of $('ovbox').querySelectorAll('button'))b.style.cssText='min-height:44px;min-width:48px;border:0;border-radius:10px;background:#032d6a;color:white;font:600 16px system-ui';
    const show=n=>{i=(n+9)%9;$('lisiImg').src='photos/'+flat.id+'_'+i+'.jpg';$('lisiCount').textContent=(i+1)+' / 9';};
    $('lisiList').onclick=()=>{closeOverlay();modal--;West.addresses();};
    $('lisiPrev').onclick=()=>show(i-1);$('lisiNext').onclick=()=>show(i+1);$('lisiImg').onclick=()=>show(i+1);
    $('lisiClose').onclick=()=>{closeOverlay();modal--;touchMode();};show(0);touchMode();
  }
};
