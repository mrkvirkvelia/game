// Embedded Flight receives the exact filtered CRM rows from its host; never a separate feed or backup.
window.flightReady=new Promise(resolve=>{
 addEventListener('message',function receive(e){
  if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='hge-flight-data')return
  window.flightData=e.data
  document.documentElement.lang=e.data.lang
  document.documentElement.dataset.variant=e.data.variant
  for(const id of ['play','prev','next','close','back','forward'])document.getElementById(id).ariaLabel=e.data.labels[id]
  document.querySelector('input').ariaLabel=e.data.labels.progress
  removeEventListener('message',receive);resolve()
 })
 parent.postMessage({type:'hge-flight-ready'},location.origin)
})
function listing(el,a,open,stop){
 const labels=window.flightData.labels
 el.classList.add('listing');el.replaceChildren()
 const media=document.createElement('div');media.className='media'
 const cover=document.createElement('button');cover.className='cover';cover.ariaLabel=labels.photo
 if(a.photos.length){const img=document.createElement('img');img.src=a.photos[0];img.alt=a.t;cover.append(img);cover.onclick=()=>{stop();open(0)}}
 media.append(cover)
 const info=document.createElement('div');info.className='info'
 const link=document.createElement('a');link.className='bodyLink';link.href='#';link.title='Построить маршрут в игре'
 const price=document.createElement('div');price.className='price';const bold=document.createElement('b');bold.textContent=a.priceLabel;price.append(bold)
 const title=document.createElement('h3');title.textContent=a.t
 const facts=document.createElement('div');facts.className='facts';facts.textContent=a.facts
 const loc=document.createElement('div');loc.className='loc';loc.textContent=a.location
 link.append(price,title,facts,loc);link.onclick=e=>{e.preventDefault();stop();parent.postMessage({type:'zazhgi-flight-route',id:a.id},location.origin)};info.append(link);el.append(media,info)
}

document.getElementById('mapLink').onclick=e=>{e.preventDefault();parent.postMessage({type:'zazhgi-flight-close'},location.origin)};
document.getElementById('mapLink').textContent='В город';
