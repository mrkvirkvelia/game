// Chavchavadze. World +Y points south. From west to east the left
// median lane therefore has negative lateral displacement.
const Avenue=(()=>{
 const axis=[[-2480,-111],[-2410,-112],[-2361,-95],[-2275,-75],[-2085,-33],[-1863,15],[-1669,55],[-1612,65],[-1558,76],[-1376,101],[-1161,133],[-1113,145],[-940,183],[-796,217],[-716,235],[-682,238],[-650,235],[-620,228],[-540,202],[-458,186],[-388,174],[-355,169],[-327,170],[-306,174],[-207,202],[-185,206]];
 const stops=[-2451,-2085,-1612,-1049,-580,-235],min=axis[0][0],max=axis.at(-1)[0];
 function center(x){
   let i=1;while(i<axis.length-1&&axis[i][0]<x)i++;
   const [a,b]=axis[i-1],[c,d]=axis[i];return b+(x-a)*(d-b)/(c-a);
 }
 function pos(x,offset=0){
   const slope=(center(x+9)-center(x-9))/18;
   return {x,y:(center(x-6)+2*center(x)+center(x+6))/4+offset*Math.hypot(1,slope),a:Math.atan(slope)};
 }
 function width(x){
   let t=0;
   for(const s of stops)t=Math.max(t,Math.min(1,(48-Math.abs(s-x))/31));
   return 1.55*t*t*(3-2*t);
 }
 const near=(x,y,r=16)=>x>=min&&x<=max&&Math.abs(center(x)-y)<r;
 // The bicycle lane runs on the right of the cars; at bus stops it climbs onto the pavement (OpenStreetMap, 2026).
 const lanes={1:[[-2169,-2137],[-2022,-1636],[-1558,-1113],[-1010,-613],[-540,-263]],[-1]:[[-2045,-1742],[-1669,-1127],[-997,-640],[-542,-388]]};
 function bikeOffset(x,dir){
   let t=0;for(const [a,b] of lanes[dir])t=Math.max(t,Math.min(1,Math.min(x-a,b-x)/14+.5));
   t=Math.max(0,t);t=t*t*(3-2*t);return dir*(14.3+(8.15+width(x)-14.3)*t);
 }
 const bike=(x,dir)=>pos(x,bikeOffset(x,dir));
 function lane(x,dir,bus){
   return pos(x,(bus?-dir:dir)*((bus?1.83:5.6)+width(x)));
 }
 function place(c){
   const {dir,s}=c.ai,p=lane(s,dir,true),q=lane(s+dir*3,dir,true);
   c.x=p.x;c.y=p.y;c.a=Math.atan2(q.y-p.y,q.x-p.x);
   c.vx=c.v*Math.cos(c.a);c.vy=c.v*Math.sin(c.a);
 }
 function spawn(x,y){
   if(!near(x,y,190))return;
   for(const dir of [1,-1]){
     if(ent.cars.some(c=>c.ai?.median&&c.ai.dir===dir&&Math.abs(c.x-x)<230))continue;
     const s=x+(dir===1?28:46);
     const start=s>max-4?x-75:s;
     if(start<min||start>max)continue;
     const c=mkCar(0,0,0,'bus',dir===1?'#2587d9':'#79cb32');
     c.ai={median:true,dir,s:start};c.v=7;place(c);
     c.l=11.6;c.w=2.55;if(!ent.cars.some(o=>hyp(o.x-c.x,o.y-c.y)<(o.l+c.l)/2+4))ent.cars.push(c);
   }
 }
 function drive(c,dt){
   const ai=c.ai,{dir,s}=ai;
   let v=Vake.speed(c,9);
   for(const stop of stops){
     const d=(stop-s)*dir;
     if(ai.served===stop||d<0||d>24)continue;
     v=Math.min(v,Math.sqrt(5*d));
     if(d<.35){ai.served=stop;c.stop=4}
   }
   if(c.stop>0){c.stop-=dt;v=0}
   const list=around(c,45),g={x:c.x,y:c.y,a:c.a,s};
   const f=freeAhead(c,30,list,g,ds=>{g.s+=Math.cos(g.a)*ds;const p=lane(g.s,dir,true),q=lane(g.s+dir*3,dir,true);g.x=p.x;g.y=p.y;g.a=Math.atan2(q.y-p.y,q.x-p.x);return g.s>min&&g.s<max});
   if(f.o)v=Math.min(v,brakeTo(f.gap,f.flow,f.o===PL.car?3.5:2.2,3));
   c.brake=+(c.v>v);c.v=Math.max(0,c.v+clamp(v-c.v,-8*dt,1.6*dt));
   const n=s+Math.cos(c.a)*c.v*dt,p=lane(n,dir,true),q=lane(n+dir*3,dir,true);
   if(mayMove(c,p.x,p.y,Math.atan2(q.y-p.y,q.x-p.x),list)){c.v=c.vx=c.vy=0;c.brake=1;return}
   ai.s=n;
   if(ai.s<min||ai.s>max){ai.dead=true;c.v=0;ai.s=clamp(ai.s,min,max)}
   place(c);
 }
 // Wide stone pavement from the kerb to the houses.
 function pave(g,x0,y0,x1,y1,style){
   if(x1<min-30||x0>max+30||y1< -150||y0>280)return;
   g.save();g.lineCap='butt';g.lineJoin='round';g.beginPath();
   for(let x=min;x<=max;x+=6)g.lineTo(x,pos(x).y);
   g.strokeStyle=style;g.lineWidth=39;g.stroke();g.restore();
 }
 function paint(g,x0,y0,x1,y1){
   if(x1<min-20||x0>max+20||y1< -140||y0>270)return;
   g.save();g.lineJoin='round';g.setLineDash([]);
   const line=(offset,w,col)=>{
     g.beginPath();
     for(let x=min;x<=max;x+=3){
       const p=pos(x,offset(x));g.lineTo(x,p.y);
     }
     g.strokeStyle=col;g.lineWidth=w;g.stroke();
   };
   line(()=>0,15,'#4d535b');
   for(const side of [-1,1]){
     line(x=>side*(6+width(x)),7.4,'#4d535b');line(x=>side*(9.85+width(x)),.3,'#ddd6c5');
   }
   g.restore();
 }
 return {pave,zebras:[],bike,bikeOffset,spawn,drive,lane,paint,near,pos,center,width,stops,min,max};
})();
