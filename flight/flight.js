const $=s=>document.querySelector(s),canvas=$('#overlay'),g=canvas.getContext('2d'),card=$('article'),bar=$('input')
card.style.display='none'
prepare().then(result=>{
if(!result)return
let [A,L,S,B]=result,total=A.length*11
bar.max=total-.01
const updateTerrain=terrain(A,L,S,B,()=>dirty=true)
let w,h,d,t=0,last=0,run=true,index=-1,dirty=true
addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='hge-flight-data')return
 const next=route(e.data.items,A[index]?.id||e.data.start)
 if(!next.length){location.reload();return}
 if(JSON.stringify(raw)===JSON.stringify(e.data.items))return
 raw=e.data.items;window.flightData=e.data
 if(gallery.open)gallery.close()
 A.splice(0,A.length,...next);total=A.length*11;bar.max=total-.01
 statusEl.textContent=A.length+' '+e.data.labels.objects
 index=-1;t=0;dirty=true
})
let started=false,air=null,sat=true,bad=false,flat=false
makeAir(A,B,()=>dirty=true).then(f=>{air=f;dirty=true}).catch(()=>{flat=true;air=simpleAir(()=>dirty=true);dirty=true})
$('#mode').onclick=()=>{sat=!sat;dirty=true}
function resize(){w=innerWidth;h=innerHeight;d=Math.min(devicePixelRatio,1.65);canvas.width=w*d;canvas.height=h*d;g.setTransform(d,0,0,d,0,0);dirty=true}
resize();addEventListener('resize',resize)
function toggle(){run=!run;$('#play').innerHTML='<svg viewBox="0 0 24 24"><path d="'+(run?'M6 4h4v16H6zM14 4h4v16h-4z':'M6 3l15 9L6 21Z')+'"/></svg>';$('#play').ariaLabel=window.flightData.labels[run?'pause':'play']}
run=false;toggle();$('#play').onclick=toggle
let gallery=$('dialog'),pic=0,resume=false,startX
function show(n){let a=A[index],N=a.photos.length;pic=(n+N)%N;$('dialog img').src=a.photos[pic];$('dialog span').textContent=(pic+1)+' / '+N}
function openPhoto(n){resume=run;if(run)toggle();show(n);gallery.showModal()}
$('#close').onclick=()=>gallery.close()
gallery.onclose=()=>{if(resume&&!run)toggle()}
$('#back').onclick=()=>show(pic-1);$('#forward').onclick=()=>show(pic+1)
gallery.ontouchstart=e=>startX=e.touches[0].clientX
gallery.ontouchend=e=>{let dx=e.changedTouches[0].clientX-startX;if(Math.abs(dx)>45)show(pic-Math.sign(dx))}
function jump(n){t=(n+total)%total;dirty=true}
$('#next').onclick=()=>jump((index+1)*11+.8);$('#prev').onclick=()=>jump((index-1)*11+.8)
bar.oninput=()=>{if(run)toggle();jump(+bar.value)}

addEventListener('keydown',e=>{if(gallery.open){if(e.key==='ArrowRight')show(pic+1);if(e.key==='ArrowLeft')show(pic-1);return}if(e.target===area||e.target===bar||e.target.closest('button'))return;if(e.code==='Space'){e.preventDefault();toggle()}if(e.key==='ArrowRight')$('#next').click();if(e.key==='ArrowLeft')$('#prev').click()})
const mix=(a,b,f)=>a+(b-a)*f
function draw(){
let i=Math.floor(t/11),a=A[i],b=A[(i+1)%A.length],s=t%11,u=Math.max(0,(s-6.6)/4.4),v=u*u*u*(10-15*u+6*u*u),fly=Math.sin(v*Math.PI),mobile=w<=740&&w<h
if(A.length===1){u=0;v=0;fly=0}
let long=Math.hypot(a.x-b.x,a.y-b.y)>4800
if(long){let jump=v<.5?0:1;v=jump+(v-jump)*.035}
if(index!==i){
index=i;card.hidden=false;card.style.display='';listing(card,a,openPhoto,()=>{if(run)toggle()});parent.postMessage({type:'hge-flight-selected',id:a.id},location.origin);$('output').textContent=(i+1)+' / '+A.length
}
bar.value=t;bar.style.setProperty("--p",t/total*100+"%")
let fade=Math.max(0,Math.min(1,1-u*5,t<.4&&i===0?1:s*1.7+.1));card.style.opacity=fade;card.style.translate="0 "+(1-fade)*14+"px";card.style.visibility=fade>0?"visible":"hidden"
let arc=(long?0:.075)*Math.sin(v*Math.PI),cx=mix(a.x,b.x,v)-(b.y-a.y)*arc,cy=mix(a.y,b.y,v)+(b.x-a.x)*arc,angle=.38*Math.sin(t*Math.PI/16.5)-.25,C=Math.cos(angle),D=Math.sin(angle),scale=Math.min(w/(mobile?555:1060),h/Math.max(610,a.h*3.8))*(.94-.10*Math.cos(s*Math.PI/5.5))/(1+fly*(Math.min(1.55,Math.hypot(a.x-b.x,a.y-b.y)/2000))),ox=w*mix(mobile?.5:.63,.5,fly),oy=h*mix(mobile?.58:.57,.52,fly),F=h*1.38,tilt=.62+.13*fly,vert=Math.sqrt(1-tilt*tilt)
updateTerrain(cx,cy);let shot=null
if(air&&sat&&!bad){try{tilt=.79+.09*fly;scale*=.96;shot=air(w,h,cx,cy,angle,scale,ox,oy,tilt,a,fly);bad=shot.failed}catch(e){if(!flat){flat=true;air=simpleAir(()=>dirty=true);dirty=true}else bad=true;console.error(e)}}
let active=shot&&shot.loaded&&!bad
if(active)started=true;$('#mode').textContent=window.flightData.labels[bad?'noImagery':!sat?'satellite':active?'scheme':'loading']
$('#mode').disabled=bad;$('#credit').hidden=!active
if(active){g.clearRect(0,0,w,h);let fog=g.createLinearGradient(0,0,0,h);fog.addColorStop(0,'#bfd9ed33');fog.addColorStop(.4,'#d9eaf400');fog.addColorStop(1,'#06183344');g.fillStyle=fog;g.fillRect(0,0,w,h)}
function xy(x,y,z=0){x-=cx;y-=cy;let l=x*C-y*D,r=y*C+x*D,k=scale*F/Math.max(1,F-scale*(r*vert+z*tilt));return [ox+l*k,oy+(r*tilt-z*vert)*k]}
function trace(p,z=0,dx=0,dy=0){g.beginPath();for(let j=0;j<p.length;j+=2){let q=xy(p[j]+dx,p[j+1]+dy,z);g.lineTo(q[0],q[1])}}
let radius=1.65*Math.max(w,h)/scale
function near(p){let [l,r,m,n]=p.bounds;return l<cx+radius&&r>cx-radius&&m<cy+radius&&n>cy-radius}
if(!active){g.fillStyle='#d6e0e6';g.fillRect(0,0,w,h)
for(let [k,p] of L)if(near(p)){trace(p);g.fillStyle=k?'#71bbd6':'#99c7b3';g.fill()}
g.lineJoin='round';g.lineCap='round'
for(let [k,p] of S)if(near(p)){trace(p);g.lineWidth=Math.max(1,k*scale*.84);g.strokeStyle=k>20?'#fff7dd':'#f9fbfc';g.stroke()}
let visible=[]
for(let obj of B){let [x,y,z,j,p]=obj;if(Math.abs(x-cx)>radius||Math.abs(y-cy)>radius)continue
let r=(x-cx)*D+(y-cy)*C;if(r*scale>h*1.15)continue
let [px,py]=xy(x,y);if(px< -130||px>w+130||py< -110||py>h+260)continue
visible.push([r,obj]);trace(p,0,z*.34,z*.26);g.fillStyle='rgba(40,71,104,.15)';g.fill()}
visible.sort((a,b)=>a[0]-b[0])
function house([x,y,z,j,p]){
let hot=i===j&&fade>.1,pts=[],tops=[]
for(let n=0;n<p.length;n+=2){pts.push(xy(p[n],p[n+1]));tops.push(xy(p[n],p[n+1],z))}
for(let n=1;n<pts.length;n++){let [l,m]=pts[n-1],[r,f]=pts[n],[o,q]=tops[n-1],[e,k]=tops[n];if((r-l)*(q-m)-(f-m)*(o-l)<0)continue
g.beginPath();g.moveTo(l,m);g.lineTo(r,f);g.lineTo(e,k);g.lineTo(o,q);g.closePath();g.fillStyle=hot?(f>m?'#b61938':'#e52242'):(f>m?'#90a7be':'#b2c4d4');g.fill()}
trace(p,z);g.fillStyle=hot?'#ff5061':z>48?'#fff':'#f3f7fb';g.fill();g.lineWidth=hot?1.8:.5;g.strokeStyle=hot?'white':'#b8c9d8';g.stroke()}
for(let [,obj] of visible)house(obj);let focus=visible.find(el=>el[1][3]===i);if(focus&&fade>.1){g.globalAlpha=.78;house(focus[1]);g.globalAlpha=1}
let haze=g.createLinearGradient(0,0,0,h);haze.addColorStop(0,'#e7f3fcf5');haze.addColorStop(.37,'#edf6ff20');haze.addColorStop(.72,'#ffffff00');haze.addColorStop(1,'#d6e6f285');g.fillStyle=haze;g.fillRect(0,0,w,h)
}
if(long&&fly>.35){g.fillStyle='rgba(5,26,48,'+Math.min(1,(fly-.35)*1.8)+')';g.fillRect(0,0,w,h)}
if(!active&&!B.length){g.fillStyle='#163756';g.textAlign='center';g.font='16px system-ui';g.fillText('Загрузка карты…',w/2,h*.7)}
if(fade>0){
let [px,py]=active?shot.point:xy(a.x,a.y,a.h),r=card.getBoundingClientRect(),sx=mobile?w/2:r.right-8,sy=mobile?r.bottom-12:r.top+r.height*.68
g.globalAlpha=fade;g.beginPath();g.moveTo(sx,sy);if(!mobile)g.lineTo((sx+px)/2,sy);g.lineTo(px,py)
g.strokeStyle='#05182d70';g.lineWidth=4;g.stroke();g.strokeStyle='white';g.lineWidth=2;g.stroke()
for(let [radius,color] of [[23+6*Math.sin(t*3),'#ff274b59'],[14,'#eb143a'],[9,'white'],[5,'#eb143a']]){g.beginPath();g.arc(px,py,radius,0,7);g.fillStyle=color;g.fill()}g.globalAlpha=1}
}
function frame(now){requestAnimationFrame(frame);if(!dirty&&(!run||now-last<30)){if(!run)last=now;return}if(run&&last&&(!sat||bad||started||now>6500))t=(t+Math.min(.15,(now-last)/1000))%total;last=now;dirty=false;draw()}
requestAnimationFrame(frame)
}).catch(e=>{parent.postMessage({type:'hge-flight-error'},location.origin);document.querySelector('output').textContent=window.flightData?.labels.error||'3D';console.error(e)})
