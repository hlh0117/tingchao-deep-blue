"""Build and verify the application's exact Chinese/ASCII glyph inventory."""
from pathlib import Path
import os
import re
import subprocess
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
font_dir = ROOT / 'assets/fonts'
text = (ROOT / 'main/fishing_text.h').read_text(encoding='utf-8')
strings = ''.join(re.findall(r'"([^"\n]*)"', text)).replace('\\n', '')
inventory = ''.join(sorted(set(strings + ''.join(chr(i) for i in range(32, 127)))))
source = font_dir / 'SourceHanSansSC-Regular.otf'
cmap = TTFont(source).getBestCmap()
missing = [c for c in inventory if ord(c) not in cmap]
if missing:
    raise ValueError('Missing source glyphs: ' + ''.join(missing))
(font_dir / 'fishing_glyphs.txt').write_text(inventory, encoding='utf-8')
converter = os.environ.get('LAKESIDE_FONT_CONVERTER')
for size in (16, 22):
    command = ['node', converter] if converter else ['lv_font_conv']
    subprocess.run(command + ['--font', str(source), '--range', ','.join(hex(ord(c)) for c in inventory),
        '--size', str(size), '--bpp', '4', '--format', 'lvgl', '--no-compress',
        '--lv-include', 'lvgl.h', '--lv-font-name', f'fishing_font_{size}',
        '--output', str(font_dir / f'fishing_font_{size}.c')], check=True)
print(f'Font source covers all {len(inventory)} codepoints at sizes 16 and 22.')
