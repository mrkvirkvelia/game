// A lightweight HUD for the public feed. It never modifies active leads or their routes.
const StreetListings=(()=>{
  const root=document.createElement('div');
  root.id='streetHomes';
  root.innerHTML=`<button type="button" id="homesSwitch" aria-pressed="false">Listings <i></i></button>
    <svg id="homeWire" aria-hidden="true"><path fill="none" stroke="#fff" stroke-width="3"/><path fill="none" stroke="#1d3853" stroke-width="1"/></svg>
    <div id="homeDots"></div>
    <button id="nearHome" hidden type="button"><img referrerpolicy="no-referrer" alt=""><span><strong></strong><b></b><small></small></span></button>
    <div id="homeEmpty" hidden>No listings ahead</div>`;
  document.body.append(root);
  const toggle=$('homesSwitch'),card=$('nearHome'),wire=$('homeWire'),dots=$('homeDots'),empty=$('homeEmpty');
  let on=false,spots=[],source,px=Infinity,py=Infinity,selected='',focus='',shown=null,last=0,cardBox,shownDistance;
  try{on=localStorage.getItem('city-offers')==='on'}catch{}
  if(new URLSearchParams(location.search).get('offers')==='1')on=true;
  const pool=[];
  const invalidate=()=>{last=0;cardBox=null};
  function reset(){
    shown=null;selected=focus='';card.hidden=true;empty.hidden=true;dots.hidden=true;wire.style.display='none';
    window.FP?.highlightHome?.(null);
    invalidate();
  }
  function switchMode(){
    toggle.setAttribute('aria-pressed',String(on));
    toggle.title=on?'Hide listings CRM':'Show listings CRM';
    if(!on)reset();
  }
  switchMode();
  toggle.onclick=()=>{
    on=!on;switchMode();
    try{localStorage.setItem('city-offers',on?'on':'off')}catch{}
    if(on)Live.refresh();
  };
  root.addEventListener('touchend',e=>e.stopPropagation(),{passive:true});
  addEventListener('resize',invalidate);
  const place=()=>{
    const r=$('mission').getBoundingClientRect();
    root.style.setProperty('--homesTop',Math.round(r.bottom+5)+'px');invalidate();
  };
  new ResizeObserver(place).observe($('mission'));addEventListener('resize',place);
  function locate(p){
    const candidates=GRID_B.get(gk(Math.floor(p.x/BC),Math.floor(p.y/BC)))||[];
    const house=p.approx?null:candidates.map(i=>W_.blds[i]).find(b=>b.solid&&inPoly(b.p,p.x,p.y));
    return {p,house,h:worldHeight(p.x,p.y)+(house?Math.min(11,house.h*.65):4)};
  }
  function update(now,three){
    if(!on||modal||phoneOn||dlgState.on||INT||PARTY_ROOM||now-last<42)return;
    last=now;
    const me=PL.car||PL;
    if(source!==Live.mapped||Math.hypot(px-me.x,py-me.y)>24){
      source=Live.mapped;px=me.x;py=me.y;
      spots=source.filter(p=>Math.hypot(p.x-px,p.y-py)<330).map(locate);
    }
    const visible=[];
    for(const a of spots){
      const {p,h}=a,d=Math.hypot(me.x-p.x,me.y-p.y);
      if(d>300)continue;
      const point=three?FP.homePoint(p.x,h,p.y):w2s(p.x,p.y);
      if(!point)continue;
      const [x,y]=point;
      if(x<8||x>W-8||y<4||y>H-16)continue;
      visible.push({...a,x,y,d});
    }
    visible.sort((a,b)=>a.d-b.d);
    if(!visible.length){if(shown)reset();empty.hidden=false;return}
    dots.hidden=false;empty.hidden=true;
    const picked=visible.find(a=>a.p.id===selected);
    if(!picked)selected='';
    const current=visible.find(a=>a.p.id===focus);
    const target=picked||(current&&current.d<visible[0].d+9?current:visible[0]);
    focus=target.p.id;
    if(three)FP.highlightHome(target.house);
    const groups=[];
    for(const a of [target,...visible]){
      if(a===target&&groups.length)continue;
      const group=groups.find(b=>Math.abs(b.x-a.x)<32&&Math.abs(b.y-a.y)<28);
      if(group)group.list.push(a);else groups.push({x:a.x,y:a.y,list:[a]});
    }
    function cycle(list){
      const idx=list.findIndex(a=>a.p.id===focus);
      selected=list[(idx+1)%list.length].p.id;invalidate();
    }
    groups.forEach(({x,y,list},i)=>{
      let el=pool[i];
      if(!el){
        el=document.createElement('button');el.type='button';el.className='homeDot';
        el.onclick=()=>cycle(el.list);dots.append(el);pool.push(el);
      }
      el.list=list;el.hidden=false;
      el.style.transform='translate3d('+Math.round(x-16)+'px,'+Math.round(y-16)+'px,0)';
      const label=list.length>1?String(list.length):'';
      if(el.textContent!==label)el.textContent=label;
      el.setAttribute('aria-label',list[0].p.addr);
    });
    for(let i=groups.length;i<pool.length;i++)pool[i].hidden=true;
    const p=target.p;
    if(shown!==p){
      shown=p;card.hidden=false;cardBox=null;shownDistance=null;
      const img=card.querySelector('img');img.hidden=!p.ph;
      img.onerror=()=>{img.hidden=true;cardBox=null};
      if(p.ph)img.src='https://hge.ge/api/public/site/photos/'+p.id+'/0';
      card.querySelector('strong').textContent=p.priceLabel;
      card.querySelector('b').textContent=(FlatTours.has(p.id)?'3D · ':'')+p.addr;
    }
    card.onclick=()=>cycle(visible);
    const dist=Math.round(target.d);
    if(shownDistance!==dist||card.dataset.total!==String(visible.length)){
      shownDistance=dist;card.dataset.total=visible.length;
      card.querySelector('small').textContent=dist+' m · '+p.facts+(visible.length>1?' · more '+(visible.length-1)+' ›':'');
    }
    // Leave the highlighted address visible as the camera passes it.
    if(W>660){
      const right=card.classList.contains('fromRight');
      if((!right&&target.x<W*.46)||(right&&target.x>W*.56)){
        card.classList.toggle('fromRight',!right);cardBox=null;
      }
    }else if(card.classList.contains('fromRight')){card.classList.remove('fromRight');cardBox=null}
    cardBox??=card.getBoundingClientRect();
    const sx=target.x<cardBox.left?cardBox.left:cardBox.right,sy=cardBox.top+cardBox.height*.5;
    const d='M'+sx+' '+sy+' L'+target.x.toFixed(1)+' '+target.y.toFixed(1);
    wire.style.display='block';for(const path of wire.children)path.setAttribute('d',d);
  }
  return {update,get enabled(){return on}};
})();
