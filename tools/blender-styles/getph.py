import json,sys,os,urllib.request as u
H={'User-Agent':'asset-fetch/1.0'}
def get(x): return u.urlopen(u.Request(x,headers=H),timeout=120).read()
def save(url,p):
    os.makedirs(os.path.dirname(p),exist_ok=True)
    if not os.path.exists(p): open(p,'wb').write(get(url))
for a in sys.argv[1:]:
    kind,name=a.split(':'); f=json.loads(get('https://api.polyhaven.com/files/'+name))
    if kind=='m':
        g=f['gltf']['2k']['gltf']; save(g['url'],f'ph/{name}/{name}.gltf')
        for k,v in g['include'].items(): save(v['url'],f'ph/{name}/{k}')
    elif kind=='h': save(f['hdri']['2k']['hdr']['url'],f'ph/{name}.hdr')
    elif kind=='t':
        for k in ('Diffuse','nor_gl','Rough'):
            if k in f: save(f[k]['2k']['jpg']['url'],f'ph/{name}/{k}.jpg')
    print(name,'ok')
