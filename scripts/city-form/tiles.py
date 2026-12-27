"""City form, step 2a: list the Google Open Buildings 2023 height tiles over Thailand
(UTM 47N and 48N). Writes the TILE_INDEX.json that heights.py reads.
  python3 scripts/city-form/tiles.py TILE_INDEX.json"""
import json,sys,urllib.request,concurrent.futures as cf
B='https://storage.googleapis.com/'
names=[];tok=''
while True:
    d=json.load(urllib.request.urlopen(B+'storage/v1/b/open-buildings-temporal-data/o?maxResults=1000&prefix=v1/manifests/&fields=items(name),nextPageToken'+(f'&pageToken={tok}' if tok else ''),timeout=40))
    names+=[i['name'] for i in d['items']]; tok=d.get('nextPageToken')
    if not tok: break
th=[n for n in names if ('EPSG_32647_2023' in n or 'EPSG_32648_2023' in n)]
print(len(names),len(th))
def g(n):
    m=json.load(urllib.request.urlopen(B+'open-buildings-temporal-data/'+n,timeout=60)); e=int(n.split('EPSG_')[1][:5]); o=[]
    for ts in m['tilesets']:
        for s in ts['sources']:
            a=s['affineTransform'];w=s.get('dimensions',{}).get('width');h=s.get('dimensions',{}).get('height')
            for u in s['uris']:
                o.append([e,m['uriPrefix']+u,a['translateX'],a['translateY'],a['scaleX'],a['scaleY'],w,h])
    return o
with cf.ThreadPoolExecutor(16) as p: tiles=[t for r in p.map(g,th) for t in r]
json.dump(tiles,open(sys.argv[1],'w')); print(len(tiles),tiles[0])
