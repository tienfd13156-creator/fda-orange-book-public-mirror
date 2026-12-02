"""Read-only transport tests. Never publishes a mirror or changes downstream data."""
import datetime as dt
import hashlib
import io
import json
import urllib.error
import urllib.request
import zipfile

CATALOG = 'https://api.fda.gov/download.json'
PREFIX = 'https://download.open.fda.gov/drug/orangebook/'
BASELINE = {'products': 48990, 'patents': 22599, 'exclusivities': 2462}
LIMIT = 20 * 1024 * 1024


def fetch(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'FDA-Orange-Book/1.0'})
    with urllib.request.urlopen(request, timeout=45) as response:
        payload = response.read(LIMIT + 1)
        if response.status != 200 or len(payload) > LIMIT:
            raise ValueError('HTTP status or size limit failed')
        return payload


def validate_openfda(payload, expected):
    with zipfile.ZipFile(io.BytesIO(payload)) as archive:
        members = archive.infolist()
        if len(members) != 1 or not members[0].filename.endswith('.json'):
            raise ValueError('Unexpected openFDA archive members')
        if members[0].file_size > 100 * 1024 * 1024 or archive.testzip() is not None:
            raise ValueError('ZIP expansion limit or CRC failed')
        document = json.loads(archive.read(members[0]))
    rows = document['results']
    if not isinstance(rows, list) or len(rows) != expected:
        raise ValueError('Partition record count differs from official catalog')
    ids = set()
    counts = dict.fromkeys(BASELINE, 0)
    for row in rows:
        products = row.get('products', [])
        if len(products) != 1:
            raise ValueError('Unexpected product grouping; manual review required')
        product = products[0]
        key = (product['application_type'], product['application_number'], row['product_number'])
        if key in ids or key[0] not in ('A', 'N') or not key[1].isdigit() or not key[2].isdigit():
            raise ValueError('Duplicate or invalid product identifier')
        ids.add(key)
        counts['products'] += 1
        for field, target in [('patents', 'patents'), ('exclusivity', 'exclusivities')]:
            values = row.get(field, [])
            if not isinstance(values, list):
                raise ValueError('Invalid nested table')
            counts[target] += len(values)
    return counts, ids, document['meta'].get('last_updated')


def main():
    # A query-free variant of the official media URL; identical origin and resource.
    try:
        from fetch_fda import validate_zip
        payload = fetch('https://www.fda.gov/media/76860/download')
        counts = validate_zip(payload)
        print(json.dumps({'transport': 'official-media-without-query', 'ok': True,
                          'sha256': hashlib.sha256(payload).hexdigest(), 'counts': counts}))
    except Exception as error:
        print(json.dumps({'transport': 'official-media-without-query', 'ok': False,
                          'error': str(error)[:300]}))
    catalog = json.loads(fetch(CATALOG))['results']['drug']['orangebook']
    exported = dt.date.fromisoformat(catalog['export_date'])
    age = (dt.datetime.now(dt.timezone.utc).date() - exported).days
    if not 0 <= age <= 45:
        raise ValueError('Official openFDA export date is stale or in the future')
    partitions = catalog['partitions']
    if not 1 <= len(partitions) <= 10:
        raise ValueError('Unexpected partition count')
    total = dict.fromkeys(BASELINE, 0)
    all_ids = set()
    reports = []
    for partition in partitions:
        url = partition['file']
        if not url.startswith(PREFIX) or not url.endswith('.json.zip') or '?' in url or '..' in url:
            raise ValueError('Download URL outside official Orange Book path')
        payload = fetch(url)
        counts, ids, updated = validate_openfda(payload, partition['records'])
        if all_ids & ids:
            raise ValueError('Products repeated across partitions')
        all_ids |= ids
        total = {key: total[key] + counts[key] for key in total}
        reports.append({'url': url, 'bytes': len(payload), 'sha256': hashlib.sha256(payload).hexdigest(),
                        'counts': counts, 'lastUpdated': updated})
    if total['products'] != catalog['total_records']:
        raise ValueError('Total record count differs from official catalog')
    print(json.dumps({'transport': 'official-openfda-json-zip', 'ok': True,
                      'exportDate': catalog['export_date'], 'counts': total, 'files': reports,
                      'baselineCounts': BASELINE,
                      'countGuardPasses': all(total[k] >= BASELINE[k] * 0.8 for k in total),
                      'productionReady': False,
                      'note': 'JSON differs from original TXT; no downstream publication or conversion performed'}))


if __name__ == '__main__':
    main()

