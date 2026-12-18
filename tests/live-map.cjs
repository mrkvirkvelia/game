const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8');
const ctx={document:{getElementById:()=>({getContext:()=>({})})},fetch:async file=>({ok:true,json:()=>JSON.parse(read(file.split('?')[0]))}),map:JSON.parse(read('data/map.json')),buildings:JSON.parse(read('data/buildings.json')),assert,console};
Object.assign(ctx,{AbortController,setTimeout,clearTimeout,setInterval(){},dispatchEvent(){},CustomEvent:class{}});
ctx.document.addEventListener=()=>{};
const load=ctx.fetch;
ctx.fetch=url=>url.startsWith('https:')?Promise.reject(Error('offline')):load(url);
vm.runInNewContext([read('engine.js'),read('lisi.js'),read('live-listings.js'),read('game.js').split('function entrance(')[1].split('\n}')[0].replace(/^/,'function entrance(')+'\n}',`
(async()=>{
 await Lisi.extend(map,buildings);buildWorld(map,buildings);await Live.ready;
 const [x,y]=Lisi.delisi,start=nearestNode(x,y,true);
 let routes=0;
 for(const p of Live.rows){
   assert(!('agent' in p||'phone' in p));
   const target=Live.destination(p);
   if(!p.geo)assert(!target);
   if(!target)continue;
   const node=Live.accessNode(target.x,target.y);
   assert(astar(start,node,true),p.id);
   routes++;
 }
 assert.equal(Live.flight().length,Live.mapped.length);
 console.log({total:Live.rows.length,points:Live.mapped.length,routes});
})()`].join('\n'),ctx);
