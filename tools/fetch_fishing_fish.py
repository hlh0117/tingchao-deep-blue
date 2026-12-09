"""Fetch explicitly selected CC0 marine models from the pinned source catalog."""
import hashlib
import json
from pathlib import Path
import struct
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
REVISION = 'dbe0a257a38c76b407af715a35c59ee6e5b1525a'
BASE = f'https://huggingface.co/datasets/rxr1/world-fish-glb/resolve/{REVISION}/'
SELECTED = ['dicentrarchus_labrax', 'cheilinus_undulatus', 'sardina_pilchardus',
            'odonus_niger', 'balistoides_conspicillum', 'raja_clavata', 'takifugu_rubripes']


def main():
    catalog = [json.loads(line) for line in urllib.request.urlopen(BASE + 'metadata.jsonl', timeout=60).read().decode().splitlines()]
    target = ROOT / 'assets/models/fish'
    record = json.loads((target / 'sources.json').read_text(encoding='utf-8'))
    entries = {row['id']: row for row in record['models']}
    for identity in SELECTED:
        row = next(row for row in catalog if row['id'] == identity)
        assert row['license'] == 'CC0-1.0' and 'salt' in row['water']
        output = target / (identity + '.glb')
        if not output.exists():
            data = urllib.request.urlopen(BASE + row['files']['engine'], timeout=90).read()
            assert data[:4] == b'glTF' and struct.unpack_from('<I', data, 8)[0] == len(data)
            output.write_bytes(data)
        entries[identity] = {**row, 'download_url': BASE + row['files']['engine'],
                             'sha256': hashlib.sha256(output.read_bytes()).hexdigest()}
        print(identity)
    record['models'] = list(entries.values())
    (target / 'sources.json').write_text(json.dumps(record, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
