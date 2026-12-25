// Public map data is independent of scripted cases and their saved lead IDs.
const Live = (() => {
  const key='city-properties-v1', url='https://raw.githubusercontent.com/mrkvirkvelia/game/refs/heads/codex/live-data/listings.json';
  let rows=[], mapped=[], checked=0, offline=true, inflight, last=0;
  const areas={"Ваке": "Vake", "Сабуртало": "Saburtalo", "Делиси": "Delisi", "Tbilisi": "Tbilisi", "Вера": "Vera", "Мтацминда": "Mtatsminda", "Чугурети": "Chugureti", "Сололаки": "Sololaki", "Дидубе": "Didube", "Надзаладеви": "Nadzaladevi", "Авлабари": "Avlabari", "Лиси": "Lisi", "Авто Варази": "Avto Varazi", "Пермцерта": "Permtserta", "Чавчавадзе": "Chavchavadze", "Старый Tbilisi": "Old Tbilisi", "Руставели": "Rustaveli", "Воронцово": "Vorontsov", "Вашлиджвари": "Vashlijvari", "Цкнети": "Tskneti", "Цхнети": "Tskneti", "Нуцубидзе": "Nutsubidze", "Исани": "Isani", "Диди Дигоми": "Didi Dighomi", "Сагурамо": "Saguramo", "Самгори": "Samgori", "За городом": "Outside Tbilisi", "Без района": "Other", "Багеби": "Bagebi", "Дигомский массив": "Dighomi Massive", "Крцаниси": "Krtsanisi", "Абанотубани": "Abanotubani", "Дигоми": "Dighomi", "Глдани": "Gldani", "Ортачала": "Ortachala", "проспект Ильи Чавчавадзе": "Ilia Chavchavadze Avenue", "проспект Чавчавадзе": "Ilia Chavchavadze Avenue"};
  const types={rent:'Rent',sale:'Sale',commercial:'Commercial',daily:'Daily',new:'New build'};
  function apply(data,remote){
    if(data.version!==1||!Array.isArray(data.rows)||!Number.isFinite(Date.parse(data.checked)))throw Error('Invalid feed');
    if(Date.parse(data.checked)<checked)return;
    const next=data.rows.map(p=>{
      if(!/^o\d+$/.test(p.id)||!Object.hasOwn(types,p.svc)||typeof p.addr!=='string'||typeof p.dist!=='string')throw Error('Invalid property');
      const geo=Number.isFinite(p.lon)&&Number.isFinite(p.lat)&&p.lon>=39&&p.lon<=47&&p.lat>=40&&p.lat<=44;
      return {...p,dist:areas[p.dist]||(/[\u0400-\u052f]/.test(p.dist)?'Other':p.dist),addr:/[\u0400-\u052f]/.test(p.addr)?(areas[p.dist]||'Property')+' · '+p.id:p.addr,geo,x:geo?(p.lon-44.7815)*83101.54368:null,y:geo?(41.711-p.lat)*110574:null,
        priceLabel:p.price>0?'$'+Number(p.price).toLocaleString('en-US')+({rent:' / month',daily:' / day'}[p.svc]||''):'Price on request',
        facts:[types[p.svc],p.area>0?Number(p.area)+' m²':'',p.approx&&geo?'Approximate location':''].filter(Boolean).join(' · ')};
    });
    const changed=checked!==Date.parse(data.checked);
    if(changed){rows=next;mapped=rows.filter(p=>p.geo);checked=Date.parse(data.checked)}
    if(remote){offline=false;try{localStorage.setItem(key,JSON.stringify(data))}catch{}}
    dispatchEvent(new CustomEvent('cityfeed',{detail:changed}));
  }
  async function read(src,remote){
    const c=new AbortController(), timer=setTimeout(()=>c.abort(),10000);
    try{
      const r=await fetch(src,{signal:c.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
      if(!r.ok)throw Error('Feed unavailable');
      apply(await r.json(),remote);
    }finally{clearTimeout(timer)}
  }
  function refresh(){
    if(inflight||Date.now()-last<30000)return inflight;
    last=Date.now();
    return inflight=read(url+'?v='+Math.floor(last/120000),true).catch(()=>{
      offline=true;dispatchEvent(new CustomEvent('cityfeed',{detail:false}));
    }).finally(()=>{inflight=null});
  }
  try{apply(JSON.parse(localStorage.getItem(key)),false)}catch{}
  const ready=read('data/live-listings.json',false).catch(()=>{}).then(()=>{const pending=refresh();if(!checked)return pending});
  setInterval(()=>{if(!document.hidden)refresh()},120000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  function flight(){
    return mapped.map(p=>({id:p.id,x:p.lon,y:p.lat,t:p.addr,d:p.dist,location:p.dist,approx:p.approx,
      priceLabel:p.priceLabel,facts:p.facts,photos:Array.from({length:Math.min(12,p.ph)},(_,i)=>'https://hge.ge/api/public/site/photos/'+p.id+'/'+i)}));
  }
  // Ignore disconnected service lanes and respect one-way streets from Delisi.
  let roads;
  function accessNode(x,y){
    if(!roads){
      const start=nearestNode(...Lisi.delisi.slice(0,2),true);
      roads=new Set();
      if(start>=0)roads.add(start);
      for(const n of roads)for(const e of G.adj[n])if(carOK(e))roads.add(e.to);
    }
    let best=-1,dist=130**2;
    const gx=Math.floor(x/60),gy=Math.floor(y/60);
    for(let i=gx-3;i<=gx+3;i++)for(let j=gy-3;j<=gy+3;j++){
      for(const n of G.gx.get(gk(i,j))||[]){
        if(!roads.has(n))continue;
        const d=(G.x[n]-x)**2+(G.y[n]-y)**2;
        if(d<dist){dist=d;best=n}
      }
    }
    return best;
  }
  function destination(p){
    if(!p?.geo)return null;
    const [l,t,r,b]=W_.bounds;
    if(p.x<l||p.y<t||p.x>r||p.y>b||!nearestRoad(p.x,p.y,120))return null;
    const [x,y]=entrance(p.x,p.y);
    if(accessNode(x,y)<0)return null;
    return {x,y,label:p.addr,liveId:p.id};
  }
  function status(){
    if(!checked)return 'Listings unavailable';
    return (offline||Date.now()-checked>3600000?'Snapshot · ':'CRM · ')+new Date(checked).toLocaleString('en-US',{timeZone:'Asia/Tbilisi',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' Tbilisi';
  }
  return {get rows(){return rows},get mapped(){return mapped},ready,flight,destination,accessNode,refresh,status};
})();
