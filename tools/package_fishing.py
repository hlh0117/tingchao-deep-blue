"""Create a standalone, offline PC game HTML from the maintained sources."""
from pathlib import Path
import argparse
import base64
import json

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--output', type=Path, default=ROOT / 'build/lakeside-pc')
args = parser.parse_args()
source = ROOT / 'pc/fishing'
page = (source / 'index.html').read_text(encoding='utf-8')
page = page.replace('<link rel="stylesheet" href="style.css">', '<style>' + (source / 'style.css').read_text(encoding='utf-8') + '</style>')
skies = {key: 'data:image/jpeg;base64,' + base64.b64encode((ROOT / 'assets/images/fishing' / name).read_bytes()).decode('ascii')
         for key, name in [('shore', 'offshore_cloud_sky.jpg'), ('harbor', 'harbor_sunset_sky.jpg'), ('offshore', 'offshore_overcast_sky.jpg')]}
models = {p.stem: base64.b64encode(p.read_bytes()).decode('ascii') for p in (ROOT / 'assets/models/fish').glob('*.glb')}
payload = {'skies': skies, 'fish': models, 'handsAtlas': 'data:image/png;base64,' + base64.b64encode((ROOT / 'assets/images/fishing/photoreal-long-forearms-atlas.png').read_bytes()).decode('ascii')}
payload['rightGrip'] = 'data:image/png;base64,'+base64.b64encode((ROOT / 'assets/images/fishing/photoreal-closed-cork-grip-v4.png').read_bytes()).decode('ascii')
payload['coast'] = {p.stem: base64.b64encode(p.read_bytes()).decode('ascii') for p in (ROOT / 'assets/models/coast').glob('*.glb')}
payload['props'] = {p.stem: base64.b64encode(p.read_bytes()).decode('ascii') for p in (ROOT / 'assets/models/props').glob('*.glb')}
payload['surfaces'] = {p.stem: 'data:image/jpeg;base64,'+base64.b64encode(p.read_bytes()).decode('ascii') for p in (ROOT / 'assets/images/fishing/surfaces').glob('*.jpg')}
payload['audio'] = {p.stem: 'data:audio/mpeg;base64,'+base64.b64encode(p.read_bytes()).decode('ascii') for p in (ROOT / 'assets/audio/fishing').glob('*.mp3')}
page = page.replace('<script src="vendor/three.min.js">', '<script>window.LAKESIDE_ASSETS=' + json.dumps(payload, separators=(',', ':')) + ';</script><script src="vendor/three.min.js">')
for name in ['vendor/three.min.js', 'orbit.js', 'lures.js', 'model.js', 'fish-assets.js', 'ocean.js', 'coast.js', 'photo-hands.js', 'scenery.js', 'lure-view.js', 'fish-injury.js', 'sea-scene.js', 'audio.js', 'app.js']:
    page = page.replace(f'<script src="{name}"></script>', '<script>\n' + (source / name).read_text(encoding='utf-8') + '\n</script>')
args.output.mkdir(parents=True, exist_ok=True)
target = args.output / '听潮-深蓝之约.html'
target.write_text(page, encoding='utf-8')
(args.output / '湖间钓鱼.html').write_text(page, encoding='utf-8')
(args.output / 'Lakeside.html').write_text(page, encoding='utf-8')
(args.output / '打开游戏.cmd').write_bytes(('@echo off\r\nstart "" msedge "%~dp0听潮-深蓝之约.html"\r\n').encode('gbk'))
print(target)
