const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8');
const ctx={FP:{cy:0},MYCAR:{a:0,x:0,y:0},FlightWorld:{ground:()=>0},document:{getElementById:()=>({getContext:()=>({})})},fetch:async file=>({ok:true,json:()=>JSON.parse(read(file.split('?')[0]))}),map:JSON.parse(read('data/map.json')),buildings:JSON.parse(read('data/buildings.json')),assert,console};
const el={append(){},addEventListener(){},dataset:{}};
Object.assign(ctx,{data:JSON.parse(read('data/vake.json')),addEventListener(){},PL:{x:-2318,y:-76,car:{x:-2318,y:-76,a:.19}},S:{}})
ctx.document.createElement=()=>el;
ctx.document.getElementById=()=>({...el,getContext:()=>({})});
const entrance=read('game.js').split('function entrance(')[1].split('\n}')[0];
vm.runInNewContext([read('engine.js'),'function entrance('+entrance+'\n}',read('vake.js'),`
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
const home=Vake.points.find(p=>p.n==='проспект Ильи Чавчавадзе, 39');
assert(home&&!collide(home.ex,home.ey,.35,false));
assert(astar(nearestNode(PL.x,PL.y,true),nearestNode(home.ex,home.ey,false),false));
const bus=Vake.points.filter(p=>p.k==='bus'&&!collide(p.ex,p.ey,.45,false));
assert(bus.length>20);
console.log('PASS lights, AI braking, Chavchavadze 39, stops',bus.length,Vake.points.reduce((a,p)=>(a[p.k]=(a[p.k]||0)+1,a),{}));
`].join('\n'),ctx)
