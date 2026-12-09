"""Fetch unchanged CC0 scene assets and retain their provenance."""
import hashlib
import json
from pathlib import Path
import urllib.request

ROOT=Path(__file__).resolve().parents[1]


def main():
    dest=ROOT/'assets/images/fishing/surfaces';dest.mkdir(parents=True,exist_ok=True)
    cache=ROOT/'build/concrete-files.json'
    metadata=json.loads(cache.read_text(encoding='utf-8')) if cache.exists() else json.loads(urllib.request.urlopen('https://api.polyhaven.com/files/concrete_floor',timeout=30).read())
    record={'license':'CC0-1.0','concrete_source':'https://polyhaven.com/a/concrete_floor','surfaces':{}}
    for name,key in [('concrete_color','Diffuse'),('concrete_normal','nor_gl'),('concrete_arm','arm')]:
        item=metadata[key]['1k']['jpg'];path=dest/(name+'.jpg')
        if not path.exists():path.write_bytes(urllib.request.urlopen(item['url'],timeout=60).read())
        assert hashlib.md5(path.read_bytes()).hexdigest()==item['md5']
        record['surfaces'][name]={**item,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
    boat=ROOT/'assets/models/props/fishing_boat.glb'
    record['boat']={'source':'https://mint.gg/free-3d-models/small-fishing-boat',
                    'url':'https://cdn.mint.gg/owned-artifacts/4db610522caa707ae465ccdc76851ebe52e7a9dab3f8cfa118f53e17d7f5e4c9',
                    'license':'CC0-1.0','method':'Mint Modeler generated model, not a real boat scan',
                    'sha256':hashlib.sha256(boat.read_bytes()).hexdigest()}
    (ROOT/'assets/models/props/sources.json').write_text(json.dumps(record,indent=2)+'\n',encoding='utf-8')
    print('CC0 concrete maps and boat provenance: ready')


if __name__=='__main__':main()
