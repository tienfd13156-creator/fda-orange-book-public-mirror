"""Public FDA ZIP mirror. No Google credentials or private app data."""
import argparse
import datetime as dt
import hashlib
import io
import json
from pathlib import Path
import re
import urllib.request
import zipfile

SOURCE = 'https://www.fda.gov/media/76860/download?attachment='
BASELINE = {'products': 48990, 'patents': 22599, 'exclusivities': 2462}
LIMIT = 20 * 1024 * 1024
# Same rules as validate_fda.cjs and .github/workflows/verify-orange-book.yml.
HEADERS = {
    'products.txt': 'Ingredient~DF;Route~Trade_Name~Applicant~Strength~Appl_Type~Appl_No~Product_No~TE_Code~Approval_Date~RLD~RS~Type~Applicant_Full_Name',
    'patent.txt': 'Appl_Type~Appl_No~Product_No~Patent_No~Patent_Expire_Date_Text~Drug_Substance_Flag~Drug_Product_Flag~Patent_Use_Code~Delist_Flag~Submission_Date',
    'exclusivity.txt': 'Appl_Type~Appl_No~Product_No~Exclusivity_Code~Exclusivity_Date',
}


def check_date(text):
    if not re.fullmatch('[A-Z][a-z]{2} [0-9]{1,2}, [0-9]{4}', text):
        raise ValueError('Invalid FDA date')
    dt.datetime.strptime(text, '%b %d, %Y')


def validate_zip(payload):
    if len(payload) > LIMIT or not payload.startswith(b'PK\x03\x04'):
        raise ValueError('Not a supported FDA ZIP')
    with zipfile.ZipFile(io.BytesIO(payload)) as archive:
        if sum(i.file_size for i in archive.infolist()) > 100 * 1024 * 1024:
            raise ValueError('Uncompressed source too large')
        if archive.testzip() is not None:
            raise ValueError('ZIP CRC failed')
        if sorted(archive.namelist()) != sorted(HEADERS):
            raise ValueError('Unexpected file list in ZIP')
        files = {name: archive.read(name).decode('utf-8-sig') for name in HEADERS}
    ids = set()
    counts = {}
    for kind, (name, header) in zip(BASELINE, HEADERS.items()):
        # Python treats these as line breaks and JavaScript does not. Reject instead of counting differently.
        if re.search('\r(?!\n)|[\x0b\x0c\x1c-\x1e\x85\u2028\u2029]', files[name]):
            raise ValueError('Unexpected control character')
        head, *rows = files[name].splitlines() or ['']
        if head != header:
            raise ValueError('FDA header changed')
        if not rows:
            raise ValueError('FDA rows invalid')
        for line in rows:
            row = line.split('~')
            if len(row) != header.count('~') + 1:
                raise ValueError('FDA rows invalid')
            key = '|'.join(row[5:8] if kind == 'products' else row[:3])
            if not re.fullmatch('[AN][|][0-9]{6}[|][0-9]{3}', key):
                raise ValueError('Invalid FDA identifier')
            if kind == 'products':
                if key in ids:
                    raise ValueError('Duplicate product')
                ids.add(key)
                if not row[0] or ';' not in row[1] or not row[2] or row[12] not in ('OTC', 'DISCN', 'RX'):
                    raise ValueError('Incomplete product')
                if row[9] != 'Approved Prior to Jan 1, 1982':
                    check_date(row[9])
            else:
                if key not in ids or not row[3]:
                    raise ValueError('Unlinked or incomplete record')
                check_date(row[4])
                if kind == 'patents' and row[9]:
                    check_date(row[9])
        counts[kind] = len(rows)
    return counts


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

