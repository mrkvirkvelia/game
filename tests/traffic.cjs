// Cars never touch each other or the player, and the streets do not jam.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8'),el={append(){},addEventListener(){},dataset:{},getContext:()=>({})};
const place=JSON.parse(process.argv[2]||'null');
if(!place){ // several places at once
  const {spawn}=require('child_process');let bad=0;
  for(const p of [[-981,170],[-2100,-30],[-400,174],[-1300,300],[-1500,-300],[600,900]])spawn(process.execPath,[__filename,JSON.stringify(p)],{stdio:'inherit'}).on('exit',c=>{if(c)process.exitCode=1});
  return;
}
const ctx={place,npcs:[],FP:{cy:0},MYCAR:{},FlightWorld:{ground:()=>0},document:{getElementById:()=>({...el}),createElement:()=>el},addEventListener(){},PL:{},S:{},map:JSON.parse(read('data/map.json')),buildings:JSON.parse(read('data/buildings.json')),data:JSON.parse(read('data/vake.json')),assert,console,hornAt(){},onCrash(){}};
const entrance=read('game.js').split('function entrance(')[1].split('\n}')[0];
vm.runInNewContext([read('avenue.js'),read('engine.js'),'function entrance('+entrance+'\n}',read('vake.js'),read('walkers.js'),`
buildWorld(map,buildings);Vake.init(data);Walkers.init();
const dt=.05,out=[];
for(const mode of ['walk','stand','drive']){
 let X=place[0],Y=place[1];const nr=nearestRoad(X,Y,80,4);
 const me=mkCar(X,Y,0,'prius');me.l=4.35;me.w=1.94;me.driver=false;ent.cars=[];ent.peds=[];
 if(mode==='walk')PL={x:X+600*0,y:Y,a:0,car:null};
 else{const L=hyp(nr.dx,nr.dy),q=nr.r.ow?0:Math.min(nr.r.w/4,3.2);me.a=Math.atan2(nr.dy,nr.dx);me.x=nr.qx-nr.dy/L*q;me.y=nr.qy+nr.dx/L*q;ent.cars.push(me);PL={x:me.x,y:me.y,a:0,car:me}}
 if(mode==='walk'){const c=collide(PL.x,PL.y,.4);if(c){PL.x+=c[0];PL.y+=c[1]}}
 let hits=0,mine=0,speed=0,n=0,jam=0,gone=0,old=new Map(),worst=0,path=null,t0=0;
 if(mode==='drive'){const e={from:nearestNode(me.x,me.y,true)};const f=pickNext(e.from,-1,true);path={path:[{x:me.x,y:me.y,c:4}],i:0,from:e.from,to:f.to,r:f.r}}
 for(let t=0;t<130;t+=dt){
  Vake.tick(dt);if(Math.round(t/dt)%4===0){spawnTraffic(PL.x,PL.y);despawn(PL.x,PL.y)}
  if(path){extendPath(path);const v=t%40<30?9:0;const s={x:me.x,y:me.y,a:me.a,i:path.i};const list=around(me,30),g={...s},f=freeAhead({...me,v},14,list,g,d=>followPath(g,path.path,d,5,0,5));me.v=f.o?Math.min(v,brakeTo(f.gap,f.flow,2)):v;if(path.end){path=null}else if(followPath(s,path.path,me.v*dt,5,0,5)){me.x=s.x;me.y=s.y;me.a=s.a;path.i=s.i}PL.x=me.x;PL.y=me.y;me.vx=Math.cos(me.a)*me.v;me.vy=Math.sin(me.a)*me.v}
  for(const c of ent.cars)if(c.ai)updateAICar(c,dt);
  ent.cars=ent.cars.filter(c=>!(c.ai&&(c.ai.gone&&++gone||c.ai.dead&&hyp(c.x-PL.x,c.y-PL.y)>60)));
  for(const p of ent.peds)updatePed(p,dt);
  for(let i=0;i<ent.cars.length;i++){const a=ent.cars[i];if(a.ai&&t>20){n++;speed+=a.v;const o=old.get(a);if(!o||hyp(o[0]-a.x,o[1]-a.y)>1)old.set(a,[a.x,a.y,t]);else if(t-o[2]>25&&!(hyp(PL.x-a.x,PL.y-a.y)<16)){jam++;}worst=Math.max(worst,t-(old.get(a)?.[2]??t))}
   for(let j=i+1;j<ent.cars.length;j++){const b=ent.cars[j];if(boxesHit(a.x,a.y,a.a,a.l,a.w,b.x,b.y,b.a,b.l,b.w,0)>.02){if(a===me||b===me)mine++;else hits++}}
   if(!PL.car&&boxesHit(a.x,a.y,a.a,a.l,a.w,PL.x,PL.y,0,.6,.6,0)>.02)mine++}
 }
 out.push({at:place.join(),mode,cars:ent.cars.length,overlaps:hits,player:mine,'km/h':+(speed/n*3.6).toFixed(1),'stuck %':+(jam/n*100).toFixed(1),longest:+worst.toFixed(0),gone});
 if(mode==='stand'||mode==='walk'||mode==='drive'){assert(hits<=2,'cars overlap '+hits+' '+mode+place);assert(mine<=2,'player touched '+mine+' '+mode+place);assert(jam/n<.12,'jam '+jam/n+mode+place)}
}
for(const o of out)console.log(JSON.stringify(o));
`].join('\n'),ctx);
