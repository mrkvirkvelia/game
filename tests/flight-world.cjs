const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');const map=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/map.json'))),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));const ctx={window:{},localStorage:{getItem:()=>null},W_:{meta:map.meta,roads:[]},Math,Int16Array,clamp,hyp:Math.hypot,lerp:(a,b,t)=>a+(b-a)*t};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'../flight-world.js'),'utf8'),ctx);const world=ctx.window.FlightWorld,buffer=fs.readFileSync(path.join(__dirname,'../flight/tbilisi.bin'));world.dem=new Int16Array(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength));assert.equal(world.dem.length,1536*1536);const points=[[41.7085906,44.7775842],[41.69045,44.80763],[41.69525,44.78505],[41.708503,44.783016]];const heights=[];
for(const [lat,lon]of points){const x=(lon-map.meta.origin[1])*map.meta.kx,y=(map.meta.origin[0]-lat)*map.meta.ky,p=world.toLatLon(x,y),merc=world.mercator(lat,lon,17),back=world.fromTile(merc.x,merc.y,17);assert(Math.abs(p.lat-lat)<1e-9);assert(Math.abs(p.lon-lon)<1e-9);assert(Math.hypot(back[0]-x,back[1]-y)<1e-5);const h=world.height(x,y);assert(Number.isFinite(h)&&h>-480&&h<3000);assert(Math.abs(h-world.height(x+.1,y+.1))<1);heights.push(Math.round(h+480));}assert(Math.max(...heights)-Math.min(...heights)>80);console.log('PASS Flight DEM, Mercator/world round-trips, continuous terrain; elevations metres:',heights);
ctx.W_.roads=map.roads.filter(r=>r[3]===1).map(([c,ru,en,f,ow,lanes,p])=>{
 const width=[22,15,12.5,10,7.5,6,5][c];
 return {br:true,c,ru,en,p,w:lanes&&c<6?clamp(lanes*3.3+1,width*.7,26):width};
});
world.prepare();
assert.equal(world.spans.length,48);
let samples=0,maxStep=0;
for(const span of world.spans){
 const {points,r}=span;
 for(const q of points)assert(world.deck(q.x,q.y),r.ru);
 if(!/Galaktion|Baratashvili|Metekhi|Tamar Mepe|Vakhushti/.test(r.en)||span.length<80)continue;
 for(const lane of [-.45,0,.45]){
   const car={l:4.5,w:1.9};let last;
   for(let i=1;i<points.length;i++){
     const p=points[i-1],q=points[i];
     for(let j=0;j<12;j++){
       const t=j/12;
       car.a=Math.atan2(q.y-p.y,q.x-p.x);
       car.x=p.x+t*(q.x-p.x)+lane*span.half*q.nx;
       car.y=p.y+t*(q.y-p.y)+lane*span.half*q.ny;
       const pose=world.vehiclePose(car,true);
       assert(pose.h>=world.height(car.x,car.y)-.001);
       if(last!=null)maxStep=Math.max(maxStep,Math.abs(pose.h-last));
       last=pose.h;samples++;
     }
   }
 }
}
assert(samples>3000);
console.log('Bridge samples',samples,'max step (m)',maxStep);
assert(maxStep<.2);
const span=world.spans.find(s=>s.r.en.includes('Galaktion')&&s.length>100);
const q=span.points[Math.floor(span.points.length/2)];
assert(world.rail(q.x+q.nx*(span.half-.5),q.y+q.ny*(span.half-.5),1));
assert(!world.rail(q.x,q.y,1));
const cross={a:Math.atan2(q.ny,q.nx),w:1.85,l:4.5};
for(let i=-15;i<=15;i+=.25){
 cross.x=q.x+q.nx*i;cross.y=q.y+q.ny*i;
 assert(Math.abs(world.vehiclePose(cross,true).h-world.ground(cross.x,cross.y))<.15);
}
console.log('PASS bridge decks, rails and transverse layer');
