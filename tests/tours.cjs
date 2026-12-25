const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8');
const ctx={FP:{cy:0},MYCAR:{a:0,x:0,y:0},FlightWorld:{ground:()=>0},document:{getElementById:()=>({getContext:()=>({})})},fetch:async file=>({ok:true,json:()=>JSON.parse(read(file.split('?')[0]))}),map:JSON.parse(read('data/map.json')),buildings:JSON.parse(read('data/buildings.json')),assert,console};
const el={append(){},addEventListener(){},dataset:{}};
Object.assign(ctx,{data:JSON.parse(read('data/vake.json')),addEventListener(){},PL:{x:-2318,y:-76,car:{x:-2318,y:-76,a:.19}},S:{}})
ctx.document.createElement=()=>el;
ctx.document.getElementById=()=>({...el,getContext:()=>({})});
const entrance=read('game.js').split('function entrance(')[1].split('\n}')[0];
const game=read('game.js');
const apartment=game.slice(game.indexOf('function genAteniReference'),game.indexOf('function genInterior'));
ctx.ATENI_BOUNDS=JSON.parse(read('data/ateni-bounds.json'));
ctx.listing=JSON.parse(read('data/listings.json')).listings.find(p=>p.id==='o15181');
ctx.window=ctx;
ctx.document.body={classList:{add(){},remove(){}}};
ctx.document.getElementById=()=>({...el,style:{},getContext:()=>({})});
vm.runInNewContext([read('avenue.js'),read('engine.js'),'function entrance('+entrance+'\n}',read('vake.js'),apartment,`
let INT=null,modal=0,phoneOn=false,dlgState={on:false},PARTY_ROOM=null,Lisi={auto:false};
const keys={},pressed={},touch={},LB=id=>id===listing.id?listing:null;
function toast(){} function touchMode(){} function hint(){}
FP.intOn=true;FP.ifov=81;
buildWorld(map,buildings);
[listing.ex,listing.ey]=entrance(listing.x,listing.y);
`,read('flat-tours.js'),`
FlatTours.init();
assert(FlatTours.has('o15181')&&!FlatTours.has('unknown'));
const t=Vake.points.find(p=>p.k==='tour');
assert.equal(t.n,'18g Ateni Street');
assert(!collide(t.ex,t.ey,.4,false));
assert(astar(nearestNode(PL.car.x,PL.car.y,true),nearestNode(t.ex,t.ey,true),true));
FlatTours.enter();assert.equal(INT,null);
const r=nearestRoad(t.ex,t.ey,50,5);
Object.assign(PL.car,{x:r.qx,y:r.qy,v:5});
FlatTours.enter();assert.equal(INT,null);
PL.car.v=0;
S.leads=[{id:listing.id,st:'agreed',fixed:false}];S.target={x:2,y:3,label:'Assignment'};
const snapshot=JSON.stringify(S),car=PL.car;
for(const onFoot of [false,true]){
 if(onFoot){PL.car=null;PL.x=t.ex;PL.y=t.ey}
 FlatTours.enter('o15181');
 assert.equal(INT.custom,'ateni-reference');
 assert(ateniReferenceAllowed(INT.px,INT.py));
 for(let y=12.35;y>7.4;y-=.05)assert(ateniReferenceAllowed(2.82,y));
 FlatTours.leave();
 assert.equal(INT,null);assert.equal(PL.car,onFoot?null:car);
 assert.equal(JSON.stringify(S),snapshot);
 assert.equal(FP.ifov,81);
}
console.log('PASS route, distance, parking, walking, re-entry, mission preserved');
`].join('\n'),ctx);
