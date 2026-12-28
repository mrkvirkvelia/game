import {propLook,foliage,leafBall,U,groundLook} from './look.mjs?v=g1798499222';
/* Walkable Flight ground. Imagery stays online; the shared DEM is local and always available. */
export function makeFlightTerrain(T,scene,world,lite){
 const atlasCanvas=document.createElement('canvas');atlasCanvas.width=atlasCanvas.height=1280;const atlasCtx=atlasCanvas.getContext('2d'),atlasTex=new T.CanvasTexture(atlasCanvas);atlasTex.colorSpace=T.SRGBColorSpace;atlasTex.anisotropy=4;const atlasBounds=new T.Vector4(),atlasEnabled={value:world.satellite?1:0};let atlasX=null,atlasY=null,atlasDirty=false;
 const drawAtlas=(image,x,y,z)=>{if(atlasX===null)return;const f=2**(z-16),dx=(x/f-atlasX)*256,dy=(y/f-atlasY)*256,size=256/f;if(dx+size<=0||dy+size<=0||dx>=1280||dy>=1280)return;atlasCtx.drawImage(image,dx,dy,size,size);atlasDirty=true;};
 const tiles=new Map(),queue=[],queued=new Set();let active=0,stamp=0,loaded=0,failed=0,generation=0;
 const enqueue=task=>{if(!queued.has(task.key)){queued.add(task.key);queue.push(task);}};
 const coarse=new T.PlaneGeometry(26000,26000,lite?80:180,lite?80:180);coarse.rotateX(-Math.PI/2);const p=coarse.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,world.rawHeight(p.getX(i),p.getZ(i))-35);coarse.computeVertexNormals();
 const floor=new T.Mesh(coarse,new T.MeshStandardMaterial({color:'#7e8b70',roughness:1}));floor.receiveShadow=true;scene.add(floor);
 // Paint street outlines, lane markings and banks directly onto the same
 // surface used by the wheels. No overlapping ribbons on steep hills.
 function paint(tile,image){
   const {x,y,z,mesh}=tile,mat=mesh.material;
   const canvas=mat.map?.image||document.createElement('canvas');
   const size=z===17?(lite?640:1536):384;
   canvas.width=canvas.height=size;
   const g=canvas.getContext('2d');
   g.fillStyle='#a39f91';g.fillRect(0,0,size,size);
   if(image)g.drawImage(image,0,0,size,size);
   const [x0,y0]=world.fromTile(x,y,z),[x1,y1]=world.fromTile(x+1,y+1,z);
   const sx=size/(x1-x0),sy=size/(y1-y0);
   g.setTransform(sx,0,0,sy,-sx*x0,-sy*y0);
   const intersects=r=>r.x1>=x0-20&&r.x0<=x1+20&&r.y1>=y0-20&&r.y0<=y1+20;
   const path=p=>{g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);};
   for(const a of W_.areas){
     if(!intersects(a))continue;
     path(a.p);g.closePath();
     g.fillStyle=a.k==='w'?'#367681':image?'#517a464d':'#799366';g.fill();
     if(a.k==='w'){g.lineWidth=1.5;g.strokeStyle='#a8a398';g.stroke();}
   }
   // Pavement joints are aligned to world space across tile seams.
   const paving=document.createElement('canvas');paving.width=paving.height=32;
   const pg=paving.getContext('2d');
   pg.fillStyle='#bfb8aa';pg.fillRect(0,0,32,32);
   pg.fillStyle='#968e81';pg.fillRect(0,0,32,2);pg.fillRect(0,0,2,32);
   const slabs=g.createPattern(paving,'repeat');
   slabs.setTransform(new DOMMatrix().scale(.042,.042));
   const roads=W_.roads.filter(r=>intersects(r)&&!r.br).sort((a,b)=>b.c-a.c);
   g.lineCap=g.lineJoin='round';
   Avenue.pave(g,x0,y0,x1,y1,z===17?slabs:'#b7b2a6');
   for(const r of roads){
     path(r.p);g.lineWidth=r.c===6?2.8:r.w+(r.c<5?5.4:3);
     g.strokeStyle=r.c===6?'#b4aa98':z===17?slabs:'#b7b2a6';g.stroke();
     if(r.c!==6){g.lineWidth=r.w+.85;g.strokeStyle='#ddd6c5';g.stroke();g.lineWidth=r.w+.38;g.strokeStyle='#77736d';g.stroke();}
   }
   for(const r of roads){
     if(r.c===6)continue;
     path(r.p);g.lineWidth=r.w;g.strokeStyle=r.c<3?'#494d53':'#585b5e';g.stroke();
   }
   // Pave both approaches, including the wedge between unequal lane widths.
   for(const {r,points,length} of world.spans){
     if(!intersects(r))continue;
     g.lineWidth=r.c===6?4.6:r.w;g.strokeStyle='#51545a';
     for(const q of [points[0],points.at(-1)]){
       g.beginPath();g.moveTo(q.x,q.y);g.lineTo(q.x+.01,q.y);g.stroke();
     }
   }
   g.lineCap='butt';
   for(const r of roads){
     if(r.c>3)continue;
     const p=r.p,lanes=r.lanes||Math.max(r.ow?1:2,Math.round(r.w/3.7));
     for(let k=0;k<=lanes;k++){
       const edge=k===0||k===lanes,offset=(r.w-.85)*(k/lanes-.5);
       g.setLineDash(edge?[]:[3.2,5]);g.lineWidth=edge?.18:.22;
       g.strokeStyle=edge?'#d6d3c4':'#f1efe4';g.beginPath();
       for(let i=0;i<p.length;i+=2){
         const j=Math.max(0,i-2),l=Math.min(p.length-2,i+2);
         const dx=p[l]-p[j],dy=p[l+1]-p[j+1],d=offset/(Math.hypot(dx,dy)||1);
         const X=p[i]-dy*d,Y=p[i+1]+dx*d;
         if(i)g.lineTo(X,Y);else g.moveTo(X,Y);
       }
       g.stroke();
     }
   }
   Avenue.paint(g,x0,y0,x1,y1);
   // Fine aggregate keep the close-up surface legible.
   if(z===17){
     g.resetTransform();
     const tex=document.createElement('canvas');tex.width=tex.height=128;
     const ctx=tex.getContext('2d'),pix=ctx.createImageData(128,128);
     for(let k=0;k<pix.data.length;k+=4){
       const n=Math.floor(hash(k)*256);
       pix.data[k]=pix.data[k+1]=pix.data[k+2]=n;
       pix.data[k+3]=11;
     }
     ctx.putImageData(pix,0,0);
     g.fillStyle=g.createPattern(tex,'repeat');g.fillRect(0,0,size,size);
   }
   if(!mat.map){
     mat.map=new T.CanvasTexture(canvas);mat.map.colorSpace=T.SRGBColorSpace;
     mat.map.anisotropy=lite?2:8;mat.color.set('#ffffff');mat.needsUpdate=true;
   }
   mat.map.needsUpdate=true;
 }
 function pump(){while(active<(lite?2:4)&&queue.length){const task=queue.shift(),tile=tiles.get(task.key);queued.delete(task.key);if(!tile||tile.requested)continue;tile.requested=true;active++;const requestGen=generation;const img=new Image();img.crossOrigin='anonymous';
   const done=()=>{active--;pump();};img.onload=()=>{if(world.satellite&&requestGen===generation&&tiles.get(task.key)===tile){tile.photo=img;drawAtlas(img,task.x,task.y,task.z);paint(tile,img);loaded++;}done();};img.onerror=()=>{tile.error=true;failed++;done();};img.src=world.tileURL(task.x,task.y,task.z);
 }}
 function create(x,y,z){const key=z+'/'+x+'/'+y,segments=2**(22-z),pos=[],uv=[],indices=[];for(let j=0;j<=segments;j++)for(let i=0;i<=segments;i++){const q=world.fromTile(x+i/segments,y+j/segments,z);pos.push(q[0],world.node(x*segments+i,y*segments+j),q[1]);uv.push(i/segments,1-j/segments);if(i&&j){const k=j*(segments+1)+i;indices.push(k-segments-2,k,k-segments-1,k-segments-2,k-1,k);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();const mat=groundLook(new T.MeshStandardMaterial({color:'#879379',roughness:1,polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:z===17?-2:0}));const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;scene.add(mesh);const tile={mesh,x,y,z,touched:stamp,requested:false};tiles.set(key,tile);paint(tile,null);if(world.satellite)enqueue({key,x,y,z});return tile;
 }
 function update(x,y){stamp++;const ll=world.toLatLon(x,y),want=new Set(),c=world.mercator(ll.lat,ll.lon,16),radius=lite?1:3,needs=[];
  const ax=Math.floor(c.x)-2,ay=Math.floor(c.y)-2;if(ax!==atlasX||ay!==atlasY){atlasX=ax;atlasY=ay;atlasCtx.clearRect(0,0,1280,1280);const a=world.fromTile(ax,ay,16),b=world.fromTile(ax+5,ay+5,16);atlasBounds.set(a[0],a[1],b[0]-a[0],b[1]-a[1]);for(const tile of [...tiles.values()].sort((a,b)=>a.z-b.z))if(tile.photo)drawAtlas(tile.photo,tile.x,tile.y,tile.z);atlasDirty=true;}
  for(let i=Math.floor(c.x)-radius;i<=Math.floor(c.x)+radius;i++)for(let j=Math.floor(c.y)-radius;j<=Math.floor(c.y)+radius;j++)needs.push({x:i,y:j,z:16,d:Math.hypot(i+.5-c.x,j+.5-c.y)});
  const close=world.mercator(ll.lat,ll.lon,17);for(let i=Math.floor(close.x)-1;i<=Math.floor(close.x)+1;i++)for(let j=Math.floor(close.y)-1;j<=Math.floor(close.y)+1;j++)needs.push({x:i,y:j,z:17,d:Math.hypot(i+.5-close.x,j+.5-close.y)/2-.25});
  needs.sort((a,b)=>a.d-b.d);let budget=lite?1:3;for(const n of needs){const key=n.z+'/'+n.x+'/'+n.y;want.add(key);let tile=tiles.get(key);if(!tile&&budget-->0)tile=create(n.x,n.y,n.z);if(tile){tile.touched=stamp;tile.mesh.visible=true;if(world.satellite&&!tile.requested)enqueue({key,x:n.x,y:n.y,z:n.z});}}
  for(const [key,tile]of tiles){tile.mesh.visible=want.has(key);if(!want.has(key)&&stamp-tile.touched>12){scene.remove(tile.mesh);tile.mesh.geometry.dispose();tile.mesh.material.map?.dispose();tile.mesh.material.dispose();tiles.delete(key);}}
  // A queued tile may have become irrelevant while the player was driving.
  for(let i=queue.length-1;i>=0;i--)if(!want.has(queue[i].key)){queued.delete(queue[i].key);queue.splice(i,1);}if(atlasDirty){atlasTex.needsUpdate=true;atlasDirty=false;}pump();
 }
 return {update,decorateRoofs(material){material.onBeforeCompile=shader=>{shader.uniforms.flightAtlas={value:atlasTex};shader.uniforms.flightBounds={value:atlasBounds};shader.uniforms.flightOn=atlasEnabled;shader.vertexShader='varying vec2 flightUV;varying float flightRoof;uniform vec4 flightBounds;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 flightWorld=modelMatrix*vec4(transformed,1.0);flightUV=vec2((flightWorld.x-flightBounds.x)/flightBounds.z,1.0-(flightWorld.z-flightBounds.y)/flightBounds.w);flightRoof=abs(normal.y);');shader.fragmentShader='varying vec2 flightUV;varying float flightRoof;uniform sampler2D flightAtlas;uniform float flightOn;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nvec4 roofPhoto=texture2D(flightAtlas,clamp(flightUV,0.0,1.0));float inAtlas=step(0.0,flightUV.x)*step(flightUV.x,1.0)*step(0.0,flightUV.y)*step(flightUV.y,1.0);diffuseColor.rgb=mix(diffuseColor.rgb,roofPhoto.rgb,roofPhoto.a*step(.75,flightRoof)*inAtlas*flightOn);');};material.customProgramCacheKey=()=>"flight-roofs-v1";material.needsUpdate=true;},setSatellite(on){generation++;atlasEnabled.value=on?1:0;atlasCtx.clearRect(0,0,1280,1280);atlasDirty=true;for(const tile of tiles.values()){tile.mesh.material.map?.dispose();tile.mesh.material.map=null;tile.photo=null;paint(tile,null);tile.mesh.material.needsUpdate=true;tile.requested=false;tile.error=false;}loaded=0;if(!on){queue.length=0;queued.clear();}},get stats(){return {tiles:tiles.size,loaded,failed,pending:active+queue.length};}};
}
