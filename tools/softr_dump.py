"""Copies every Softr vibe-coding block (code, settings, data sources) from the live site's pages.
Usage: python3 tools/softr_dump.py /path1 /path2 ...   -> src/blocks/<blockid8>.tsx + .meta.json, prints page block lists."""
import json, re, sys, urllib.request, os
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "blocks")
dec = json.JSONDecoder()
def page(path):
    h = urllib.request.urlopen(urllib.request.Request("https://www.civic10ds.co.uk" + path, headers={"User-Agent": "Mozilla/5.0"})).read().decode()
    found = []
    for m in re.finditer(r'\{"id":"([0-9a-f-]{36})","version":"[^"]+","hrid":"[^"]*","name":"vibe-coding"', h):
        try: b, _ = dec.raw_decode(h, m.start())
        except Exception as e: print("  parse fail", m.group(1), e); continue
        def find(o, k):
            if isinstance(o, dict):
                if k in o: return o[k]
                for v in o.values():
                    r = find(v, k)
                    if r is not None: return r
            elif isinstance(o, list):
                for v in o:
                    r = find(v, k)
                    if r is not None: return r
        src = find(b, "sourceCode")
        if not src: continue
        sets = [{"name": s["name"].split("|")[0], "type": s.get("type"), "value": s.get("value")} for s in (find(b, "editableSettings") or [])]
        ds = [{"id": d["id"], "type": d.get("datasourceIntegrationType"), "resourceIdentifier": (d.get("resourceIdentifier") or {}).get("keys", {})} for d in ((find(b, "collection") or {}).get("dataSources") or [])]
        name = "b-" + b["id"][:8]
        open(os.path.join(OUT, name + ".tsx"), "w").write(src)
        json.dump({"block": b["id"], "title": b.get("title"), "settings": sets, "dataSources": ds}, open(os.path.join(OUT, name + ".meta.json"), "w"), indent=1)
        found.append((name, b.get("title"), len(src), [d["resourceIdentifier"].get("sheet") for d in ds]))
    return found
for p in sys.argv[1:]:
    print(p)
    for f in page(p): print("  ", f)
