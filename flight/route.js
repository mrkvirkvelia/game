const params=new URLSearchParams(location.search),area=document.querySelector('#district'),statusEl=document.querySelector('#status')
let settings={},saved={},raw=[],stale=false
try{saved=JSON.parse(sessionStorage.getItem('mapState'))||{};settings=JSON.parse(params.get('filters')||'{}')}catch{}
function matches(a,f){return (!area.value||a.d===area.value)&&(!f.query||[a.t,a.metro,a.d,a.id].join(' ').toLowerCase().includes(f.query.toLowerCase()))&&(!f.min||a.p&&a.p>=+f.min)&&(!f.max||a.p&&a.p<=+f.max)&&(!f.rooms||(+f.rooms===4?a.r>=4:a.r===+f.rooms))&&(!f.size||a.m>=+f.size)&&(!f.pets||a.pet==='allowed')&&(!f.parking||a.parking)}
function route(rows,start){
let pool=rows.filter(a=>a.x&&a.y&&matches(a,settings)).map(a=>({...a,x:((a.x+180)/360*16384-10229)*4096,y:((1-Math.asinh(Math.tan(a.y*Math.PI/180))/Math.PI)*8192-6099)*4096,h:0}))
let result=[],id=Math.max(0,pool.findIndex(a=>a.id===start))
while(pool.length){
let a=pool.splice(id,1)[0];result.push(a);let best=Infinity
pool.forEach((b,j)=>{let r=(a.x-b.x)**2+(a.y-b.y)**2;if(r<best){best=r;id=j}})
}
return result
}
async function source(){return window.flightData.items}
async function prepare(){
 await window.flightReady
 raw=await source()
 area.value=''
 let A=route(raw,window.flightData.start)
 if(!A.length){statusEl.textContent=window.flightData.labels.empty;document.querySelector('nav').style.display='none';document.querySelector('#mode').style.display='none';return}
 statusEl.textContent=A.length+' '+window.flightData.labels.objects
 let B=[];B.rev=0;return [A,[],[],B]
}
function inside(a,p){
let yes=false
for(let j=0,k=p.length-2;j<p.length;k=j,j+=2)if((p[j+1]>a.y)!==(p[k+1]>a.y)&&a.x<(p[k]-p[j])*(a.y-p[j+1])/(p[k+1]-p[j+1])+p[j])yes=!yes
return yes
}
function terrain(A,L,S,B,notify){
let loaded=new Map(),pending=new Set(),last='',center=[0,0],url=fetch('https://tiles.openfreemap.org/planet').then(r=>r.json()).then(d=>d.tiles[0]).catch(()=>null)
function rebuild(){
L.length=S.length=B.length=0
for(let [k,d] of loaded){let [i,j]=k.split(',').map(Number);if(Math.abs(i-center[0])>2||Math.abs(j-center[1])>2){loaded.delete(k);continue}
if(Math.abs(i-center[0])>1||Math.abs(j-center[1])>1)continue
for(let n=0;n<3;n++)for(let row of d[n])[L,S,B][n].push(row)}
B.rev++;notify()
}
async function load(i,j){
let k=i+','+j
if(pending.has(k)||loaded.has(k))return
pending.add(k)
try{
let pattern=await url;if(!pattern)throw Error()
let res=await fetch(pattern.replace('{z}',14).replace('{x}',i+10229).replace('{y}',j+6099),{signal:AbortSignal.timeout(15000)})
if(!res.ok)throw Error()
let d=unpack(new Uint8Array(await res.arrayBuffer()),i*4096,j*4096)
let here=A.filter(a=>Math.floor(a.x/4096)===i&&Math.floor(a.y/4096)===j&&!a.approx)
for(let b of d[2]){let [l,r,t,u]=b[4].bounds;for(let a of here)if(a.x>=l&&a.x<=r&&a.y>=t&&a.y<=u&&inside(a,b[4])){a.h=b[2];b[3]=A.indexOf(a)}}
loaded.set(k,d);rebuild()
}catch{if(!B.length)statusEl.textContent='Здания не загрузились'}finally{pending.delete(k)}
}
return (x,y)=>{let i=Math.floor(x/4096),j=Math.floor(y/4096),key=i+','+j
if(last===key)return;last=key;center=[i,j];rebuild();load(i,j)
for(let m=-1;m<=1;m++)for(let n=-1;n<=1;n++)if(m||n)load(i+m,j+n)}
}
