"""Public FDA ZIP mirror. No Google credentials or private app data."""
import argparse
import datetime as dt
import hashlib
import io
import json
from pathlib import Path
import urllib.request
import zipfile

SOURCE = 'https://www.fda.gov/media/76860/download?attachment='
BASELINE = {'products': 48990, 'patents': 22599, 'exclusivities': 2462}
LIMIT = 20 * 1024 * 1024


def validate_zip(payload):
    if len(payload) > LIMIT or not payload.startswith(b'PK\x03\x04'):
        raise ValueError('Not a supported FDA ZIP')
    with zipfile.ZipFile(io.BytesIO(payload)) as archive:
        if sum(i.file_size for i in archive.infolist()) > 100 * 1024 * 1024:
            raise ValueError('Uncompressed source too large')
        if archive.testzip() is not None:
            raise ValueError('ZIP CRC failed')
        files = {}
        for item in archive.infolist():
            name = item.filename.replace('\\', '/').split('/')[-1].lower()
            if name in ('products.txt', 'patent.txt', 'exclusivity.txt'):
                if name in files:
                    raise ValueError('Duplicate FDA file')
                files[name] = archive.read(item).decode('utf-8-sig')
    tables = {}
    for name, width in [('products.txt', 14), ('patent.txt', 10), ('exclusivity.txt', 5)]:
        lines = files[name].splitlines()
        header = [s.strip() for s in lines[0].split('~')]
        if len(header) != width or header[0] != ('Ingredient' if width == 14 else 'Appl_Type'):
            raise ValueError('FDA header changed')
        rows = [[s.strip() for s in line.split('~')] for line in lines[1:] if line.strip()]
        if not rows or any(len(row) != width for row in rows):
            raise ValueError('FDA rows invalid')
        tables[name] = rows
    def key(t, n, p):
        if t not in ('N', 'A') or not n.isdigit() or not p.isdigit():
            raise ValueError('Invalid FDA identifier')
        return t, n.zfill(6), p.zfill(3)
    products = [key(r[5], r[6], r[7]) for r in tables['products.txt']]
    ids = set(products)
    if len(ids) != len(products):
        raise ValueError('Duplicate product')
    for name in ('patent.txt', 'exclusivity.txt'):
        if any(key(r[0], r[1], r[2]) not in ids for r in tables[name]):
            raise ValueError('Unlinked patent/exclusivity')
    return dict(zip(BASELINE, [len(tables[n]) for n in ('products.txt', 'patent.txt', 'exclusivity.txt')]))


def publish_files(payload, output):
    counts = validate_zip(payload)
    previous = output / 'latest.json'
    old = json.loads(previous.read_text())['counts'] if previous.exists() else BASELINE
    if any(counts[k] < old[k] * 0.8 for k in BASELINE):
        raise ValueError('Count loss exceeds 20%; previous mirror retained')
    sha = hashlib.sha256(payload).hexdigest()
    manifest = {'schema': 1, 'source': SOURCE, 'fetchedAt': dt.datetime.now(dt.timezone.utc).isoformat(),
                'sha256': sha, 'bytes': len(payload), 'file': sha + '.zip', 'counts': counts}
    output.mkdir(parents=True, exist_ok=True)
    (output / manifest['file']).write_bytes(payload)
    pending = output / 'latest.json.tmp'
    pending.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    pending.replace(previous)  # Manifest changes only after complete validated ZIP exists.
    return manifest


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--input', type=Path, help='Official ZIP downloaded by the workflow transport')
    args = parser.parse_args()
    if args.input:
        with args.input.open('rb') as stream:
            payload = stream.read(LIMIT + 1)
    else:
        request = urllib.request.Request(SOURCE, headers={'User-Agent': 'FDA-Orange-Book/1.0'})
        with urllib.request.urlopen(request, timeout=45) as response:
            if response.status != 200:
                raise ValueError('FDA download did not return HTTP 200')
            payload = response.read(LIMIT + 1)
    manifest = publish_files(payload, args.output)
    print(json.dumps({'sha256': manifest['sha256'], 'counts': manifest['counts']}))


if __name__ == '__main__':
    main()

