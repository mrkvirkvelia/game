// People stay on pavements and cross carriageways only on zebras.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8');
const el={append(){},addEventListener(){},dataset:{},getContext:()=>({})};
const ctx={FP:{cy:0},MYCAR:{},FlightWorld:{ground:()=>0},document:{getElementById:()=>({...el}),createElement:()=>el},addEventListener(){},PL:{x:-2318,y:-76},S:{},map:JSON.parse(read('data/map.json')),buildings:JSON.parse(read('data/buildings.json')),data:JSON.parse(read('data/vake.json')),assert,console};
const entrance=read('game.js').split('function entrance(')[1].split('\n}')[0];
vm.runInNewContext([read('avenue.js'),read('engine.js'),'function entrance('+entrance+'\n}',read('vake.js'),read('walkers.js'),`
buildWorld(map,buildings);Vake.init(data);Walkers.init();
let on=0,total=0,crossed=0,bad={},still=0,blocked=0;
for(const [X,Y] of [[-981,170],[-2100,-30],[-400,174],[-1300,400],[-1500,-300],[-3500,-900]]){
 PL.x=X;PL.y=Y;ent.peds=[];ent.cars=[];
 for(let i=0;i<60;i++)spawnTraffic(X,Y);
 ent.cars=[];
 const were=new Set(),from=new Map(ent.peds.map(p=>[p,[p.x,p.y]]));
 for(let t=0;t<240;t+=.1){Vake.tick(.1);for(const p of ent.peds){
  if(p.commuter!==undefined)continue;
  const wasX=p.x,wasY=p.y;updatePed(p,.1);
  if(!p.cross)were.delete(p);else if(!were.has(p)){were.add(p);crossed++}
  total++;if(collide(p.x,p.y,.2,false))blocked++;
  if(!p.cross&&Walkers.onRoad(p.x,p.y,.4)){on++;const n=nearestRoad(p.x,p.y,14,5),k=n.r.en+'/'+n.r.c;bad[k]=(bad[k]||0)+1}
 }}
 console.log(X,Y,'people',ent.peds.length,'zebras used',crossed,'on road %',(on/total*100).toFixed(2),'in walls %',(blocked/total*100).toFixed(2));
}
console.log(Object.entries(bad).sort((a,b)=>b[1]-a[1]).slice(0,8));
let hit=[];for(const d of [1,-1])for(let x=Avenue.min+3;x<Avenue.max-3;x+=2){const p=Avenue.bike(x,d);if(collide(x,p.y,.5,false))hit.push([d,x])}
console.log('bike path in walls',hit.length,hit.slice(0,12).join(' '),'zebras',Avenue.zebras.length);
assert(crossed>30);assert(on/total<.03);
`].join('\n'),ctx);
