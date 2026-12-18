const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8');
const ctx={document:{getElementById:()=>({getContext:()=>({})})},fetch:async file=>({ok:true,json:()=>JSON.parse(read(file.split('?')[0]))}),map:JSON.parse(read('data/map.json')),buildings:JSON.parse(read('data/buildings.json')),assert,console};
vm.runInNewContext(read('engine.js')+'\n'+read('lisi.js')+`
(async()=>{
await Lisi.extend(map,buildings);
buildWorld(map,buildings);
const [x,y]=Lisi.delisi,t=Lisi.target();
assert(!collide(x,y,1.25,false));
const path=astar(nearestNode(x,y,true),nearestNode(t.x,t.y,true),true);
assert(path&&path.length>4);
let distance=0,hits=[];
for(let i=2;i<path.length;i+=2){
 const a=path[i],b=path[i+1],dx=path[i-2]-a,dy=path[i-1]-b,d=hyp(dx,dy);distance+=d;
 for(let s=0;s<d;s+=1){const X=a+dx*s/d,Y=b+dy*s/d;if(collide(X,Y,1.15,false))hits.push([Math.round(X),Math.round(Y)]);}
}
assert.equal(hits.length,0);
console.log('Delisi → Lisi',Math.round(distance),'m',hits.length,'contacts',hits.slice(0,4));
for(const s of Lisi.segments)for(let d=0;d<s.end-s.start;d+=.25)assert(!collide(s.X+Math.cos(s.a)*d,s.Y+Math.sin(s.a)*d,1.35,false));
console.log('PASS drive past 111/1');
})()`,ctx).catch(e=>{console.error(e);process.exitCode=1});
