async function makeAir(A,B,update){
const T=THREE, renderer=new T.WebGLRenderer({antialias:!matchMedia('(pointer:coarse)').matches,canvas:document.querySelector('#view'),alpha:false})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(40,1,4,16500)
scene.background=new T.Color(0xbad0df);scene.fog=new T.FogExp2(0xd2deed,.00016)
const dem=new Int16Array(await (await fetch('tbilisi.bin')).arrayBuffer())
function height(x,y){
let u=Math.max(0,Math.min(1534,x/64+575.5)),v=Math.max(0,Math.min(1534,y/64+703.5)),i=Math.floor(u),j=Math.floor(v),k=j*1536+i
u-=i;v-=j;return ((dem[k]*(1-u)+dem[k+1]*u)*(1-v)+(dem[k+1536]*(1-u)+dem[k+1537]*u)*v-480)*2.245
}
const groups=new Map(),tiles=new Map(),all=new Map(),key=(x,y)=>x+','+y
let revision=-1;function regroup(){groups.clear();for(let b of B){let k=key(Math.floor(b[0]/1024),Math.floor(b[1]/1024));if(!groups.has(k))groups.set(k,[]);groups.get(k).push(b)}}
function geometry(pos,uv,indices,colors){
let geo=new T.BufferGeometry()
geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices)
if(colors)geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));return geo}
let facade=document.createElement('canvas');facade.width=256;facade.height=256
let ctx=facade.getContext('2d');ctx.fillStyle='#cebfa5';ctx.fillRect(0,0,256,256)
for(let m=0;m<4;m++)for(let n=0;n<4;n++){
let x=m*64,y=n*64;ctx.fillStyle='#998e7f';ctx.fillRect(x,y,64,6);ctx.fillStyle=['#37454b','#535e63','#43494a','#797b78'][(m+n*n)%4];ctx.fillRect(x+11,y+10,42,42);ctx.fillStyle='#242a2a';ctx.fillRect(x+11,y+10,42,8);ctx.fillStyle='#ccc5b9';ctx.fillRect(x+30,y+10,3,42);ctx.fillRect(x,y+56,64,5);ctx.fillStyle='#555453';ctx.fillRect(x,y+61,64,3)}
let windows=new T.CanvasTexture(facade);windows.wrapS=windows.wrapT=T.RepeatWrapping;windows.colorSpace=T.SRGBColorSpace
let wall=new T.MeshBasicMaterial({map:windows,vertexColors:true,side:T.DoubleSide})
function create(i,j){
let X=i*1024,Y=j*1024,pos=[],uv=[],idx=[],walls=[],wu=[],wi=[],wc=[]
function pt(x,y,z){pos.push(x,z,y);uv.push((x-X)/1024,1-(y-Y)/1024)}
for(let y=0;y<=16;y++)for(let x=0;x<=16;x++){let k=y*17+x;pt(X+x*64,Y+y*64,height(X+x*64,Y+y*64));if(x*y)idx.push(k-18,k-17,k,k,k-1,k-18)}
for(let [x,y,h,id,p] of groups.get(key(i,j))||[]){
if(h<9||p.length<8)continue
let z=height(x,y)+h,poly=[],start=pos.length/3
if(id>=0&&A[id])A[id].roof=z
for(let n=0;n<p.length-2;n+=2){
let a=p[n],b=p[n+1],c=p[n+2],e=p[n+3];poly.push(new T.Vector2(a,b));pt(a,b,z)
let len=Math.hypot(c-a,e-b)||1,l=walls.length/3,r=Math.max(1,Math.round(len/7))/4,f=Math.max(1,Math.round(h/7))/4,tone=.42+.36*((e-b)/len*.65+(a-c)/len*.35)+.09*Math.cos(x)
walls.push(a,z,b,c,z,e,c,z-h-14,e,a,z-h-14,b);wu.push(0,0,r,0,r,f+.5,0,f+.5);wi.push(l,l+1,l+2,l,l+2,l+3)
for(let k of [tone,tone,tone*.49,tone*.49])wc.push(k*.93,k,k*1.08)}
for(let tri of T.ShapeUtils.triangulateShape(poly,[]))idx.push(...tri.map(n=>n+start))
}
let c=document.createElement('canvas');c.width=c.height=256;let ctx=c.getContext('2d');ctx.fillStyle='#83907b';ctx.fillRect(0,0,256,256)
let texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
let material=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide})
let group=new T.Group();group.add(new T.Mesh(geometry(pos,uv,idx),material),new T.Mesh(geometry(walls,wu,wi,wc),wall));scene.add(group)
let tile={count:groups.get(key(i,j))?.length||0,i,j,c,ctx,texture,group,loaded:[],requested:new Set()};tiles.set(key(i,j),tile);return tile}
let failures=0,ready=0
function request(tile,level,x,y){
let code=level+':'+x+':'+y
if(tile.requested.has(code))return
tile.requested.add(code)
let img=new Image;img.crossOrigin='anonymous';let factor=2**(level-16)
img.onload=()=>{
if(tiles.get(key(tile.i,tile.j))!==tile)return
let {c,ctx,texture}=tile
if(c.width<factor*256){let temp=document.createElement('canvas');temp.width=temp.height=c.width;temp.getContext('2d').drawImage(c,0,0);c.width=c.height=factor*256;ctx.drawImage(temp,0,0,c.width,c.height);texture.dispose()}
let step=c.width/4
for(let r=x*4/factor;r<(x+1)*4/factor;r++)for(let s=y*4/factor;s<(y+1)*4/factor;s++){
let k=r+s*4;if((tile.loaded[k]||0)>level)continue
ctx.drawImage(img,r*64*factor-x*256,s*64*factor-y*256,64*factor,64*factor,r*step,s*step,step,step);tile.loaded[k]=level}
texture.needsUpdate=true;ready++;update()}
img.onerror=()=>{failures++;update()}
img.src='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+level+'/'+((24396+tile.j)*factor+y)+'/'+((40916+tile.i)*factor+x)
}
let oldW,oldH
return function(w,h,cx,cy,angle,scale,ox,oy,tilt,a,fly){
if(revision!==B.rev){revision=B.rev;regroup()
for(let [k,t] of [...tiles]){
if(t.count===(groups.get(k)?.length||0))continue
let newer=create(t.i,t.j)
scene.remove(t.group);t.group.children.forEach(m=>m.geometry.dispose());t.group.children[0].material.dispose()
newer.ctx.drawImage(t.c,0,0,256,256);newer.texture.needsUpdate=true;t.texture.dispose();t.c.width=1
}}
if(oldW!==w||oldH!==h){renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1:1.6));renderer.setSize(w,h,false);oldW=w;oldH=h}
let F=h*1.38,dist=F/scale,vert=Math.sqrt(1-tilt*tilt),x0=Math.floor(cx/1024),y0=Math.floor(cy/1024),z=height(cx,cy)
cam.aspect=w/h;cam.fov=2*Math.atan(.5/1.38)*180/Math.PI;cam.setViewOffset(w,h,w/2-ox,h/2-oy,w,h)
cam.position.set(cx+Math.sin(angle)*vert*dist,z+dist*tilt,cy+Math.cos(angle)*vert*dist);cam.lookAt(cx,z,cy);cam.updateMatrixWorld()
let near=[]
for(let [tk,tile] of tiles){tile.group.visible=false;if(Math.hypot(tile.i-x0,tile.j-y0)>5){scene.remove(tile.group);tile.group.children.forEach(m=>m.geometry.dispose());tile.group.children[0].material.dispose();tile.texture.dispose();tile.c.width=1;tiles.delete(tk)}}
for(let i=x0-4;i<=x0+4;i++)for(let j=y0-4;j<=y0+3;j++){
let dx=(i+.5)*1024-cx,dy=(j+.5)*1024-cy,r=Math.hypot(dx,dy)
if(r>Math.min(4400,900+1.45*Math.max(w,h)/scale))continue
near.push([r,i,j])}
near.sort((a,b)=>a[0]-b[0])
for(let [r,i,j] of near){
let tile=tiles.get(key(i,j))||create(i,j);tile.group.visible=true
request(tile,16,0,0)
if(r<1300&&fly<.6)for(let x=0;x<2;x++)for(let y=0;y<2;y++)request(tile,17,x,y)
if(r<1150&&fly<.3)for(let x=0;x<4;x++)for(let y=0;y<4;y++)if(Math.hypot((i+.125+x/4)*1024-cx,(j+.125+y/4)*1024-cy)<650)request(tile,18,x,y)
}
scene.fog.density=.00017/(1+fly*.75);renderer.render(scene,cam)
let p=new T.Vector3(a.x,a.roof??height(a.x,a.y)+a.h,a.y).project(cam)
return {point:[(p.x+1)*w/2,(1-p.y)*h/2],loaded:tiles.get(key(x0,y0)).loaded.some(Boolean),failed:failures>4&&!ready}}
}
function simpleAir(update){
const plane=document.createElement('div'),imgs=new Map()
plane.style.cssText='position:absolute;left:0;top:0;transform-origin:0 0;filter:saturate(1.12) contrast(1.06);pointer-events:none'
document.querySelector('#view').after(plane)
let count=0,failed=0
function add(i,j,z){
let key=i+'/'+j+'/'+z
if(imgs.has(key))return imgs.get(key)
let size=256*2**(18-z),img=new Image()
img.style.cssText='position:absolute;width:'+(size+1)+'px;height:'+(size+1)+'px;left:'+i*size+'px;top:'+j*size+'px;z-index:'+z
img.onload=()=>{count++;plane.append(img);update()}
img.onerror=()=>{failed++;update()}
img.src='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+z+'/'+(24396*2**(z-16)+j)+'/'+(40916*2**(z-16)+i)
imgs.set(key,img);return img
}
return (w,h,x,y,angle,scale,ox,oy,tilt,a,fly)=>{
let dx=Math.floor(x/1024),dy=Math.floor(y/1024),F=h*1.38
plane.style.transform='translate('+ox+'px,'+oy+'px) perspective('+F+'px) rotateX('+Math.acos(tilt)+'rad) scale('+scale+') rotate('+angle+'rad) translate('+(-x)+'px,'+(-y)+'px)'
if(imgs.size>310)for(let [k,img] of imgs){if(Math.abs(parseFloat(img.style.left)-x)>3700||Math.abs(parseFloat(img.style.top)-y)>3700){img.onload=null;img.remove();imgs.delete(k)}}
let central=add(dx,dy,16)
for(let range=1;range<=3;range++)for(let i=-range;i<=range;i++)for(let j=-range;j<=range;j++)if(Math.max(Math.abs(i),Math.abs(j))===range&&Math.hypot(i,j)<Math.min(3.7,1.4+Math.max(w,h)/scale/1024))add(dx+i,dy+j,16)
if(fly<.42)for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)if(Math.hypot(i,j)<3.6)add(Math.floor(x/256)+i,Math.floor(y/256)+j,18)
if(fly<.12&&central.naturalWidth)for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)add(Math.floor(x/128)+i,Math.floor(y/128)+j,19)
let l=(a.x-x)*Math.cos(angle)-(a.y-y)*Math.sin(angle),r=(a.y-y)*Math.cos(angle)+(a.x-x)*Math.sin(angle),k=scale*F/(F-r*scale*Math.sqrt(1-tilt*tilt))
return {point:[ox+l*k,oy+r*tilt*k],loaded:central.naturalWidth>0,failed:failed>6&&!count}
}}
