const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8');
const ctx={FP:{cy:0},MYCAR:{a:0,x:0,y:0},FlightWorld:{ground:()=>0},document:{getElementById:()=>({getContext:()=>({})})},fetch:async file=>({ok:true,json:()=>JSON.parse(read(file.split('?')[0]))}),map:JSON.parse(read('data/map.json')),buildings:JSON.parse(read('data/buildings.json')),assert,console};
const el={append(){},addEventListener(){},dataset:{}};
Object.assign(ctx,{data:JSON.parse(read('data/vake.json')),addEventListener(){},PL:{x:-2318,y:-76,car:{x:-2318,y:-76,a:.19}},S:{}})
ctx.document.createElement=()=>el;
ctx.document.getElementById=()=>({...el,getContext:()=>({})});
const entrance=read('game.js').split('function entrance(')[1].split('\n}')[0];
vm.runInNewContext([read('avenue.js'),read('engine.js'),'function entrance('+entrance+'\n}',read('vake.js'),`
buildWorld(map,buildings);
Vake.init(data);
const s=Vake.around(-2275,-69,8).find(p=>p.k==='light');
assert(s);
const car={x:s.rx-s.ux*4,y:s.ry-s.uy*4,a:Math.atan2(s.uy,s.ux),l:4};
assert.equal(Vake.speed(car,10),10);
Vake.tick(8.5);
assert.equal(Vake.phase(s),'amber');
Vake.tick(2);
assert.equal(Vake.phase(s),'red');
assert.equal(Vake.speed(car,10),0);
Vake.tick(10);
assert.equal(Vake.speed(car,10),10);
const home=Vake.points.find(p=>p.n==='Ilia Chavchavadze Avenue, 39');
assert(home&&!collide(home.ex,home.ey,.35,false));
assert(astar(nearestNode(PL.x,PL.y,true),nearestNode(home.ex,home.ey,false),false));
const bus=Vake.points.filter(p=>p.k==='bus'&&!collide(p.ex,p.ey,.45,false));
assert(bus.length>20);
assert.equal(new Set(bus.filter(b=>b.island).map(b=>b.island)).size,6);
console.log('islands',bus.filter(b=>b.island).map(b=>b.x),Vake.points.filter(a=>a.front&&a.k!=='home').length);
for(let x=Avenue.min;x<Avenue.max;x+=2){
 const left=Avenue.lane(x,1,true),right=Avenue.lane(x,-1,true);
 assert(left.y<right.y&&right.y-left.y>=3.6);
 assert(Avenue.lane(x,1,false).y-right.y>3.6);
 assert(left.y-Avenue.lane(x,-1,false).y>3.6);
}
Avenue.spawn(-981,180);
const buses=ent.cars.filter(c=>c.ai?.median&&Math.abs(c.x+981)<100);
assert.equal(buses.length,2);
for(const c of buses){
 const x=c.x;
 for(let j=0;j<40;j++)updateAICar(c,.025);
 assert((c.x-x)*c.ai.dir>0);
}
const c=buses[0];c.ai.s=-1057;c.v=5;
for(let j=0;j<120;j++)Avenue.drive(c,.025);
assert(c.stop>0&&Math.abs(c.x+1049)<.5);

console.log('PASS lights, AI braking, Chavchavadze 39, stops',bus.length,Vake.points.reduce((a,p)=>(a[p.k]=(a[p.k]||0)+1,a),{}));
`].join('\n'),ctx)
// Run the same placement guard used by the park, avenue and Pixel trees.
const guard=read('fp.js').split('function clearOfRoads(')[1].split('\n}')[0];
vm.runInNewContext('function clearOfRoads('+guard+'\n}\n'+`
for(let x=Avenue.min;x<Avenue.max;x++){
 for(const d of [-1,1]){
   assert(!clearOfRoads(x,Avenue.lane(x,d,true).y));
   assert(!clearOfRoads(x,Avenue.lane(x,d,false).y));
 }
 assert(!clearOfRoads(x,Avenue.center(x)));
}
console.log('PASS no trees on median, bus and car lanes');
`,ctx);
