# DEV ONLY: copies the rows each block reads from the live Softr site, so pages can be built and compared
# before the Apps Script feed exists. Output: devdata/<sheet tab>.json in Softr's own shape.
import json, sys, urllib.request
APP = '782da37d-8a64-4c77-8073-709c1dbcd3ee'
def dump(page, block, meta_path, out_dir):
    meta = json.load(open(meta_path))
    for ds in meta['dataSources']:
        tab = ds['resourceIdentifier'].get('sheet'); items = []; offset = None
        while True:
            body = json.dumps({"options": {"timeZone": "UTC", "userLocale": "en-US"}, "pageContext": None, "filterCriteria": {}, "pagingOption": {"offset": offset, "count": 100}}).encode()
            url = f'https://www.civic10ds.co.uk/v1/datasource/applications/{APP}/pages/{page}/blocks/{block}/datasources/{ds["id"]}/records'
            req = urllib.request.Request(url, data=body, headers={'Content-Type': 'application/json'})
            try: j = json.load(urllib.request.urlopen(req, timeout=60))
            except Exception as e: print('SKIP', tab, e); j = {'items': []}
            items += j['items']
            if j.get('offset') in (None, '') or not j['items']: break
            offset = j['offset']
        # several blocks may read different columns of one tab: merge fields per row id
        p = f'{out_dir}/{tab}.json'
        try: old = {it['id']: it for it in json.load(open(p))}
        except Exception: old = {}
        for it in items:
            if it['id'] in old: old[it['id']]['fields'].update(it['fields'])
            else: old[it['id']] = it
        rows = list(old.values())
        json.dump(rows, open(p, 'w'))
        print(tab, len(rows))
if __name__ == '__main__':
    dump(*sys.argv[1:5])
