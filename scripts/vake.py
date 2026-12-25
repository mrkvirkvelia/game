"""Convert an OSM Overpass out center extract to public street points, ODbL."""
import json,math,sys,re
# [bbox:41.699,44.747,41.719,44.781];(node[highway~"traffic_signals|bus_stop|crossing"];nwr[shop];nwr[amenity~"^(cafe|restaurant|pharmacy|fast_food)$"];nwr["addr:housenumber"];);out center qt;
data=json.load(sys.stdin)
streets=dict(zip("ილია ჭავჭავაძის გამზირი|ირაკლი აბაშიძის ქუჩა|ტიციან ტაბიძის ქუჩა|ზაქარია ფალიაშვილის ქუჩა|ანდრია რაზმაძეს ქუჩა|ნიკო ცხვედაძის ქუჩა|მცხეთის ქუჩა|ნიკოლოზ ყიფშიძის ქუჩა".split('|'),"Ilia Chavchavadze Avenue|Irakli Abashidze Street|Titsian Tabidze Street|Zakaria Paliashvili Street|Andria Razmadze Street|Niko Tskhvedadze Street|Mtskheta Street|Nikoloz Kipshidze Street".split('|')))
def local(*options):
 return next((n for n in options if n and not re.search('[\u0400-\u052f]',n)), '')
out=[]
def add(k,x,y,n):
 if any(k==q and n==s and math.hypot(x-u,y-v)<(16 if k=='bus' else 5) for q,u,v,s in out):return
 out.append([k,x,y,n])
for e in data['elements']:
 p=e.get('center',e);x=round((p['lon']-44.7815)*83101.54368);y=round((41.711-p['lat'])*110574);t=e['tags']
 if not (-2800<=x<=-630 and -535<=y<=850):continue
 n=local(*(t.get(k) for k in ('name:en','name:ka','name','brand:en','brand:ka','brand')))
 h=t.get('highway');k=t.get('amenity')
 if h=='bus_stop':add('bus',x,y,n)
 if h=='traffic_signals':add('light',x,y,'')
 if h=='crossing' and t.get('crossing:markings')!='no':add('cross',x,y,'')
 if t.get('addr:housenumber') and t.get('addr:street'):
  street=t['addr:street']
  address=local(streets.get(street,street))
  if address:add('home',x,y,address+', '+t['addr:housenumber'].translate(str.maketrans('абвгд','abvgd')))
 if k in ('cafe','restaurant','fast_food'):add('food',x,y,n)
 elif k=='pharmacy':add('pharmacy',x,y,n)
 elif t.get('shop') not in (None,'no','vacant','closed'):
  add('market' if t['shop'] in ('convenience','supermarket','bakery','greengrocer','deli') else 'shop',x,y,n)
json.dump(dict(source='© OpenStreetMap contributors · ODbL · https://www.openstreetmap.org/copyright',date=data['osm3s']['timestamp_osm_base'],points=out),sys.stdout,ensure_ascii=False,separators=(',',':'))
