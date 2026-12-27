#!/usr/bin/env bash
# art/get.sh DIR : fetch the open files the pictures are made from (about 330 MB). Safe to run again.
set -euo pipefail
D=$1; mkdir -p "$D/mh" "$D/alti"
python3 -I - "$D" <<'P'
import json,os,sys,urllib.request as u,urllib.parse as q,concurrent.futures as cf
D=sys.argv[1]
def get(a):
    url,p=a
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True); b=u.urlopen(url,timeout=120).read(); open(p,'wb').write(b)
# MakeHuman: base mesh, targets, rig (CC0)
t=json.load(u.urlopen('https://api.github.com/repos/makehumancommunity/makehuman/git/trees/master?recursive=1',timeout=60))
keep=[x['path'] for x in t['tree'] if x['type']=='blob' and (x['path']=='makehuman/data/3dobjs/base.obj' or x['path']=='LICENSE.md' or '/data/rigs/default' in x['path'] or (x['path'].endswith('.target') and any(k in x['path'] for k in('/macrodetails/','/stomach/','/expression/'))))]
jobs=[('https://raw.githubusercontent.com/makehumancommunity/makehuman/master/'+q.quote(p),f'{D}/mh/{p}') for p in keep]
# swisstopo: swissALTI3D heights and SWISSIMAGE photographs, 2 m, one square kilometre each
for col,end,d in(('ch.swisstopo.swissalti3d','_2_2056_5728.tif','dem'),('ch.swisstopo.swissimage-dop10','_2_2056.tif','img')):
    best={};l=f'https://data.geo.admin.ch/api/stac/v0.9/collections/{col}/items?bbox=7.66,46.06,7.83,46.145&limit=100'
    while l:
        j=json.load(u.urlopen(l,timeout=60))
        for f in j['features']:
            y,k=f['id'].split('_')[1:3]
            for n,v in f['assets'].items():
                if n.endswith(end) and y>=best.get(k,('0',))[0]: best[k]=(y,v['href'])
        l=next((x['href'] for x in j.get('links',[]) if x['rel']=='next'),None)
    jobs+=[(h,f'{D}/alti/{d}/{k}.tif') for k,(y,h) in best.items()]
with cf.ThreadPoolExecutor(12) as ex: list(ex.map(get,jobs))
print(len(jobs),'files in',D)
P
