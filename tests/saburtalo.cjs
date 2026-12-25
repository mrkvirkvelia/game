const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8');
const ctx={FP:{cy:0},MYCAR:{a:0,x:0,y:0},FlightWorld:{ground:()=>0},document:{getElementById:()=>({getContext:()=>({})})},fetch:async file=>({ok:true,json:()=>JSON.parse(read(file.split('?')[0]))}),map:JSON.parse(read('data/map.json')),buildings:JSON.parse(read('data/buildings.json')),assert,console};
const el={append(){},addEventListener(){},dataset:{}};
Object.assign(ctx,{data:JSON.parse(read('data/saburtalo.json')),addEventListener(){},PL:{x:-2318,y:-76,car:{x:-2318,y:-76,a:.19}},S:{}})
ctx.document.createElement=()=>el;
ctx.document.getElementById=()=>({...el,getContext:()=>({})});
const entrance=read('game.js').split('function entrance(')[1].split('\n}')[0];
const west=JSON.parse(read('data/lisi111.json'));ctx.map.roads.push(...ctx.data.roads,...west.roads);ctx.buildings.push(...ctx.data.extra,...west.buildings);ctx.map.meta.bounds[0]=-7500;
vm.runInNewContext([read('avenue.js'),read('engine.js'),'function entrance('+entrance+'\n}',read('vake.js'),`
buildWorld(map,buildings);Vake.init(data);
Object.assign(PL.car,{x:-3057,y:-1592,a:3.02});
assert.equal(Vake.name(),'Сабуртало');
assert.equal(Vake.entries.length,19);
assert.equal(new Set(Vake.entries.map(p=>p.n)).size,5);
assert(!collide(PL.car.x,PL.car.y,1.3,false));
const start=nearestNode(PL.car.x,PL.car.y,true);
let shifted=0;
for(const p of Vake.entries){
 const d=hyp(p.x-p.ex,p.y-p.ey);
 if(d>.01)shifted++;assert(d<5);
 assert(!collide(p.ex,p.ey,.45,false));
 for(const car of [true,false])assert(astar(start,nearestNode(p.ex,p.ey,car),car),p.n);
}
assert(Vake.points.filter(p=>p.front&&p.k!=='home').length>1500);
assert(Vake.points.filter(p=>p.k==='bus').length>220);
console.log('Adjusted entrances',shifted);console.log('PASS Saburtalo, 5 stations / 19 accessible entrances, car and foot routes');
`].join('\n'),ctx)
