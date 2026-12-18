"""Export only public property fields. Reject incomplete responses before replacing the map."""
import json, sys, re, math
from datetime import datetime, timezone
from collections import Counter

def number(n):
    if type(n) in (float,int) and math.isfinite(n) and n > 0:
        return n

def label(s):
    return re.sub(r'\+?995[ -]?5(?:[ -]?\d){8}', '', str(s or ''))[:160].strip()

def export(feed):
    if Counter(i['service'] for i in feed['items']) != Counter(feed['counts']):
        raise ValueError('Incomplete feed')
    rows = {}
    for i in feed['items']:
        if i['service'].startswith('car-'):
            continue
        key = i['id']
        if not re.fullmatch('o[0-9]+',key) or key in rows:
            raise ValueError('Invalid or duplicate property ID')
        lat,lon = number(i.get('lat')),number(i.get('lon'))
        if not (lat and lon and 40 <= lat <= 44 and 39 <= lon <= 47):
            lat = lon = None
        rows[key] = dict(id=key,lat=lat,lon=lon,addr=label(i.get('title')) or key,
            dist=label(i.get('district')) or 'Без района',svc=i['service'],
            price=number(i.get('price_usd')),area=number(i.get('area')),
            approx=bool(i.get('approx')),ph=min(12,len(i.get('photos') or [])))
    return dict(version=1,checked=datetime.now(timezone.utc).isoformat(),rows=list(rows.values()))

if __name__=='__main__':
    print(json.dumps(export(json.load(sys.stdin)),ensure_ascii=False,separators=(',',':')))
