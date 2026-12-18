// Independent geometry based on the appearance of the neighbourhood.
// Coordinates are in metres in the same local projection as the OSM roads.
export function westDetail(T,scene,world){
 const zones=[];
 const cube=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.72});
 const sand='#eee5d6',slate='#334554',glass='#63849b',iron='#28363b',wood='#a77856';
 const ground=(x,z)=>world.ground(x,z);
 function zone(x,z){
   const group=new T.Group(),pieces=[];
   zones.push({x,z,group});scene.add(group);
   function box(x,y,z,w,h,d,c,yaw=0){
     const m=new T.Matrix4().makeRotationY(-yaw);
     m.scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
     pieces.push([m,c]);
   }
   function sign(x,z,y,angle,text,bg='#103853',width=5){
     const canvas=document.createElement('canvas');canvas.width=768;canvas.height=144;
     const g=canvas.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,768,144);
     g.strokeStyle='#ffffff99';g.lineWidth=4;g.strokeRect(7,7,754,130);
     g.fillStyle='white';g.font='bold 64px system-ui';g.textAlign='center';g.fillText(text,384,94,712);
     const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
     const panel=new T.Mesh(new T.BoxGeometry(width,width*.1875,.08),[mat,mat,mat,mat,...[1,2].map(()=>new T.MeshBasicMaterial({map:tex}))]);
     panel.position.set(x,y,z);panel.rotation.y=-angle;group.add(panel);
   }
   function finish(){
     const m=new T.InstancedMesh(cube,mat,pieces.length);
     pieces.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,new T.Color(c));});
     m.castShadow=m.receiveShadow=true;group.add(m);
   }
   return {box,sign,finish};
 }
 // Parking podium, recessed loggias and narrow vertical railings at 28a.
 {
   const {box,sign,finish}=zone(-5271,-2805);
   const a=Math.atan2(5,55),base=ground(-5270,-2805),co=Math.cos(a),si=Math.sin(a);
   const at=(u,d)=>[-5298+u*co-d*si,-2808+u*si+d*co];
   const block=(u,y,d,w,h,D,c)=>{const [x,z]=at(u,d);box(x,base+y,z,w,h,D,c,a);};
   block(27.6,13,.15,55.4,34,.41,sand);
   for(let k=0;k<11;k++){
     const u=k*5+2.5;
     block(u,1.5,.41,4.55,2.7,.15,iron);
     for(let j=-8;j<=8;j++)block(u+j*.25,1.55,.51,.04,2.7,.06,'#8b918e');
     for(const d of [-1,1])block(u+d,4.6,.45,1.06,1.45,.14,glass);
     for(let f=0;f<7;f++){
       const y=6+3.36*f,c=k<4||k===10?sand:wood;
       block(u,y+.03,.96,5.05,.2,1.94,sand);
       block(u-2.34,y+1.68,1.1,.34,3.35,1.6,c);
       block(u,y+1.39,.49,3.72,2.73,.16,iron);
       for(let i=-1;i<=1;i++)block(u+i*1.18,y+1.39,.59,1.1,2.57,.075,hash(i+f*73+k*5)>.6?'#8d9b9f':'#405c72');
       block(u,y+1.13,1.86,4.85,.075,.095,slate);
       for(let i=-7;i<=7;i++)block(u+i*.3,y+.56,1.86,.042,1.05,.052,slate);
       if((k+f)%4===1)block(u+1.84,y+.41,.99,.74,.62,.48,'#e1dcd2');
     }
   }
   block(27.5,29.7,1.12,56,.27,2.6,sand);
   block(25,3,1.49,5.7,.26,2.6,slate);
   sign(-5273,-2803,base+3.56,a,'AVTO VARAZI   28A');
   for(let i=0;i<13;i++){
     const [x,z]=at(i*3.95+2,3.5),h=ground(x,z);
     box(x,h+.035,z,.1,.035,2.25,'#fffcdf',a);
     if(i%3===0)box(x+.4,h+.37,z+.95,.13,.75,.13,'#328abc');
   }
   // Fenced outdoor court on the opposite side of the lane.
   for(let i=0;i<42;i++){
     const x=-5299+i,z=-2794.8+i*.053,h=ground(x,z);
     box(x,h+1.55,z,.043,3.1,.04,'#296451');
     if(i%3===0)box(x,h+1.6,z,.09,3.2,.09,'#235749');
     for(let k=0;k<8;k++)box(x+.5,h+.35+k*.38,z,1.03,.03,.04,'#326750',.053);
     box(x+.5,h+.09,z,1.05,.38,.23,sand,.053);
   }
   finish();
 }
 // Repeated projecting balconies along the mapped frontage of Chavchavadze 39.
 {
   const {box,sign,finish}=zone(-2265,-120),a=Math.atan2(26,117);
   const base=ground(-2275,-122);
   const place=(u,d)=>[-2334+Math.cos(a)*u-Math.sin(a)*d,-127+Math.sin(a)*u+Math.cos(a)*d];
   const part=(u,y,d,w,h,D,c)=>{const [x,z]=place(u,d);box(x,y,z,w,h,D,c,a);};
   const shops=['CAFÉ','BOOKS','VAKE   39','FLOWERS','MARKET','GALLERY'];
   for(let k=0;k<20;k++){
     const u=k*6+3,[x,z]=place(u,.5),h=ground(x,z);
     part(u,h+1.96,.27,5.95,4.35,.64,slate);
     for(let i=-1;i<=1;i++)part(u+i*1.78,h+1.6,.63,1.65,3.1,.1,'#527487');
     part(u,h+3.3,1.03,5.95,.17,1.45,k%2?'#883f3b':'#215c53');
     if(k%3===1){const [X,Z]=place(u,1.06);sign(X,Z,h+3.79,a,shops[Math.floor(k/3)]||'VAKE',iron,4.25);}
     for(let f=0;f<10;f++){
       const y=base+5+3.08*f;
       if(k%4===0){part(u,y+1.4,.55,1.05,3.1,1.3,sand);continue;}
       part(u,y,.74,6,.17,1.6,sand);
       part(u,y+.61,1.46,5.92,1,.08,'#607588');
       part(u,y+1.14,1.5,6,.072,.1,iron);
       for(const v of [-2.95,0,2.95])part(u+v,y+.61,1.52,.065,1.15,.07,iron);
     }
   }
   finish();
 }
 return (x,z)=>{for(const a of zones)a.group.visible=Math.hypot(x-a.x,z-a.z)<460;};
}
