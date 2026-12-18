const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8');
const ctx={FP:{cy:0},MYCAR:{a:0,x:0,y:0},FlightWorld:{ground:()=>0},document:{getElementById:()=>({getContext:()=>({})})},fetch:async file=>({ok:true,json:()=>JSON.parse(read(file.split('?')[0]))}),map:JSON.parse(read('data/map.json')),buildings:JSON.parse(read('data/buildings.json')),assert,console};
vm.runInNewContext(read('engine.js')+'\n'+read('lisi.js')+'\n'+read('west.js')+`
(async()=>{
await Lisi.extend(map,buildings);
buildWorld(map,buildings);
for(const points of [West.route(),[[-5306,-2800],[-5249,-2797],[-5220,-2805]]]){
 Lisi.setPath(points);
 for(const s of Lisi.segments){
   const dx=Math.cos(s.a),dy=Math.sin(s.a);
   for(let d=0;d<s.end-s.start;d+=.5){
     const x=s.X+dx*d,y=s.Y+dy*d;
     assert(!collide(x,y,1.15,false),'blocked route '+x+','+y);
   }
 }
 console.log('PASS clear road centre, metres',Math.round(Lisi.length));
}
assert(West.route().length>100);
const check=(...xyz)=>assert(xyz.every(Number.isFinite));
for(const key of ['west','varazi','vake']){
 West.key=key;
 for(const d of [0,42,Lisi.length]){
   Lisi.distance=d;
   West.camera({position:{set:check},lookAt:check},123);
 }
}
console.log('PASS camera switching');
})()`,ctx).catch(e=>{console.error(e);process.exitCode=1});
