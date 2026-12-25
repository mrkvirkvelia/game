"""Rebuild with Shapely 2, from Overpass out geom extracts for Vake.
Usage: python3 scripts/vake-fronts.py roads.json poi.json buildings.json
For Saburtalo add a fourth extract with ways [highway], include relation 5469869 and railway nodes in roads.json.
For Vake roads includes relation 16355086; poi includes shop/amenity/highway/address.
Only publish street-facing names and house numbers. No contact data.
"""
import json,sys,math,subprocess,collections
from shapely import Polygon,Point,LineString,STRtree
from shapely.ops import polygonize,unary_union
load=lambda s:json.load(open(s))
roads,poi,blocks=map(load,sys.argv[1:4])
sab=len(sys.argv)>4
relation=5469869 if sab else 16355086
def xy(p):return (round((p['lon']-44.7815)*83101.54368,2),round((41.711-p['lat'])*110574,2))
def coords(e):return [xy(p) for p in e.get('geometry',[]) if p]
rel=next(e for e in roads['elements'] if e['id']==relation)
area=max(polygonize(unary_union([LineString(coords(m)) for m in rel['members'] if coords(m)])),key=lambda p:p.area)
def pairs(p):return list(zip(p[::2],p[1::2]))
B=load('data/buildings.json')
network=load('data/map.json')['roads']
more=[];names={}
if sab:
 west=load('data/lisi111.json')
 B+=west['buildings']
 network+=west['roads']
 # Compare rounded OSM segments against both maps; keep shared junctions.
 edges=set()
 for r in network:
  p=pairs(r[-1])
  for a,b in zip(p,p[1:]):edges.add(tuple(sorted((a,b))))
 classes={'motorway':0,'trunk':0,'primary':1,'secondary':2,'tertiary':3,'residential':4,'living_street':4,'unclassified':4,'service':5,'pedestrian':6,'footway':6,'steps':6,'path':6}
 for way in load(sys.argv[4])['elements']:
  t=way['tags'];name=t.get('name');ru=t.get('name:ru','');en=t.get('name:en','')
  if name and (ru or en):names[name]=ru or en
  cls=classes.get(t['highway'].removesuffix('_link'))
  if cls is None or t.get('access')=='private' or t.get('area')=='yes' or t.get('tunnel')=='yes':continue
  p=[(round(x),round(y)) for x,y in coords(way)]
  if t.get('oneway')=='-1':p.reverse()
  run=[]
  def emit():
   if len(run)<2:return
   lanes=t.get('lanes','')
   more.append([cls,ru,en,int(t.get('bridge')=='yes'),int(t.get('oneway') in ('-1','yes')),int(lanes) if lanes.isdigit() else 0,[z for pt in run for z in pt]])
  for a,b in zip(p,p[1:]):
   key=tuple(sorted((a,b)))
   if a==b:continue
   if key in edges or not area.covers(Point((a[0]+b[0])/2,(a[1]+b[1])/2)):
    emit();run=[];continue
   edges.add(key)
   if not run:run.append(a)
   run.append(b)
  emit()
 network+=more
polys=[];ids=[]
for i,(h,t,p) in enumerate(B):
 if len(p)<6:continue
 a=Polygon(pairs(p)).buffer(0)
 if a.area>12 and area.intersects(a):polys.append(a);ids.append(i)
tree=STRtree(polys)
# Fill gaps only where the game has no matching footprint.
extra=[]
for e in blocks['elements']:
 p=coords(e)
 if len(p)<4 or p[0]!=p[-1]:continue
 a=Polygon(p).buffer(0)
 if a.area<24 or not area.contains(a.centroid) or len(tree.query(a,predicate='intersects')):continue
 t=e.get('tags',{})
 try:h=max(3,min(120,float(t.get('building:levels',2))*3.2))
 except ValueError:h=6
 if a.geom_type!='Polygon' or a.interiors:continue
 extra.append([round(h),3,[round(q,1) for pt in p[:-1] for q in pt]])
 ids.append(len(B));B.append(extra[-1]);polys.append(a)
tree=STRtree(polys)
elements=[]
for e in poi['elements']:
 if 'tags' not in e:continue
 p=coords(e)
 if 'lon' in e:q=Point(xy(e))
 elif len(p)>3:q=Polygon(p).buffer(0).representative_point()
 else:continue
 if not area.covers(q):continue
 street=e['tags'].get('addr:street')
 if street in names:e['tags']['addr:street']=names[street]
 elements.append(dict(tags=e['tags'],lon=44.7815+q.x/83101.54368,lat=41.711-q.y/110574))
poi['elements']=elements
code=open('scripts/vake.py').read().replace('-2800<=x<=-630 and -535<=y<=850','True')
data=json.loads(subprocess.check_output([sys.executable,'-c',code],input=json.dumps(poi).encode()))
R=STRtree([LineString(pairs(p)) for c,_,_,_,_,_,p in network if c<6 and len(p)>=4])
groups=collections.defaultdict(list)
for i,(k,x,y,n) in enumerate(data['points']):
 if k in ('light','cross','bus') or not n:continue
 q=Point(x,y);j=tree.nearest(q);a=polys[j]
 if a.distance(q)>.75:continue
 h,t,p=B[ids[j]]
 if 0<h<3 or t in (5,6) or p[:2]==[-971,252]:continue
 v=pairs(p);edges=[]
 for u,w in zip(v,v[1:]+v[:1]):
  line=LineString([u,w]);l=line.length
  if l<3:continue
  dx,dy=(w[0]-u[0])/l,(w[1]-u[1])/l
  m=line.centroid
  if a.contains(Point(m.x-dy*.3,m.y+dx*.3)):dx,dy=-dx,-dy
  out=Point(m.x-dy*1.5,m.y+dx*1.5)
  if len(tree.query(out,predicate='intersects')):continue
  d=R.geometries[R.nearest(out)].distance(out)
  edges.append((line.distance(q)+d*.8-min(l,16)*.33,m.x,m.y,dx,dy,l))
 if edges:
  key=min(edges)[1:];groups[key].append((k=='home',i))
fronts=[]
for (x,y,dx,dy,l),items in groups.items():
 items=sorted(items)[:max(1,int(l/3))]
 step=l/len(items)
 for j,(home,i) in enumerate(items):
  u=step*(j+.5)-l*.5
  fronts.append([i,*[round(t,3) for t in (x+dx*u,y+dy*u,dx,dy,min(step-.35,1.3 if home else 6))]])
data.update(fronts=fronts,extra=extra,relation=relation)
if sab:
 data['roads']=more
 data['outline']=[round(v) for pt in area.simplify(4).exterior.coords for v in pt]
 stations={'Technical University':'Технический университет','Medical University':'Медицинский университет','Delisi':'Делиси','Vazha-Pshavela':'Важа-Пшавела','State University':'Государственный университет'}
 nodes=[e for e in roads['elements'] if e['type']=='node']
 centers={e['tags']['name:en']:Point(xy(e)) for e in nodes if e.get('tags',{}).get('railway')=='station' and e['tags'].get('name:en') in stations}
 entrances=[]
 for e in nodes:
  if e.get('tags',{}).get('railway')!='subway_entrance':continue
  q=Point(xy(e));k=min(centers,key=lambda k:centers[k].distance(q))
  if centers[k].distance(q)<235:entrances.append([stations[k],q.x,q.y,k])
 data['metro']=entrances
 print(len(more),collections.Counter(e[0] for e in entrances))
print(area.bounds,len(polys),len(extra),collections.Counter(p[0] for p in data['points']),collections.Counter(data['points'][f[0]][0] for f in fronts))
json.dump(data,open('data/saburtalo.json' if sab else 'data/vake.json','w'),ensure_ascii=False,separators=(',',':'))
