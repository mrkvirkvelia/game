"""Rebuild with Shapely 2, from Overpass out geom extracts for Vake.
Usage: python3 scripts/vake-fronts.py roads.json poi.json buildings.json
roads includes relation 16355086; poi includes shop/amenity/highway/address.
Only publish street-facing names and house numbers. No contact data.
"""
import json,sys,math,subprocess,collections
from shapely import Polygon,Point,LineString,STRtree
from shapely.ops import polygonize,unary_union
load=lambda s:json.load(open(s))
roads,poi,blocks=map(load,sys.argv[1:])
def xy(p):return (round((p['lon']-44.7815)*83101.54368,2),round((41.711-p['lat'])*110574,2))
def coords(e):return [xy(p) for p in e.get('geometry',[]) if p]
rel=next(e for e in roads['elements'] if e['id']==16355086)
area=max(polygonize(unary_union([LineString(coords(m)) for m in rel['members'] if coords(m)])),key=lambda p:p.area)
def pairs(p):return list(zip(p[::2],p[1::2]))
B=load('data/buildings.json')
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
 elements.append(dict(tags=e['tags'],lon=44.7815+q.x/83101.54368,lat=41.711-q.y/110574))
poi['elements']=elements
code=open('scripts/vake.py').read().replace('-2800<=x<=-630 and -535<=y<=850','True')
data=json.loads(subprocess.check_output([sys.executable,'-c',code],input=json.dumps(poi).encode()))
R=STRtree([LineString(pairs(p)) for c,_,_,_,_,_,p in load('data/map.json')['roads'] if c<6 and len(p)>=4])
groups=collections.defaultdict(list)
for i,(k,x,y,n) in enumerate(data['points']):
 if k in ('light','cross','bus') or not n:continue
 q=Point(x,y);j=tree.nearest(q);a=polys[j]
 if a.distance(q)>.75:continue
 h,t,p=B[ids[j]]
 if h<3 or t in (5,6) or p[:2]==[-971,252]:continue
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
data.update(fronts=fronts,extra=extra,relation=16355086)
print(area.bounds,len(polys),len(extra),collections.Counter(p[0] for p in data['points']),collections.Counter(data['points'][f[0]][0] for f in fronts))
json.dump(data,open('data/vake.json','w'),ensure_ascii=False,separators=(',',':'))
