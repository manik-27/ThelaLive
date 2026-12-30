"""Offline conversion of one OSM XML file. See demo/map-source.txt."""

import sys, gzip, json
import xml.etree.ElementTree as E, collections as C

r = E.parse(sys.argv[1])
ns = {
    n.get("id"): [round(float(n.get(k)), 7) for k in ("lon", "lat")]
    for n in r.findall("node")
}
ways = [
    (
        w.get("id"),
        {t.get("k"): t.get("v") for t in w.findall("tag")},
        [n.get("ref") for n in w.findall("nd")],
    )
    for w in r.findall("way")
]
import math, heapq

g = C.defaultdict(dict)


def dist(a, b):
    return math.hypot((ns[a][0] - ns[b][0]) * 108500, (ns[a][1] - ns[b][1]) * 111200)


for i, t, w in ways:
    if (
        t.get("highway")
        in ("residential", "tertiary", "unclassified", "living_street", "tertiary_link")
        and t.get("access") not in ("private", "no")
        and t.get("foot") != "no"
    ):
        for a, b in zip(w, w[1:]):
            g[a][b] = g[b][a] = dist(a, b)


def nearest(x, y, group):
    return min(group, key=lambda n: math.dist(ns[n], [x, y]))


o = nearest(77.5053207, 12.9229797, g)
h = [(0, o, [])]
paths = {}
while h:
    d, a, p = heapq.heappop(h)
    if a in paths:
        continue
    paths[a] = (d, p + [a])
    for b in g[a]:
        heapq.heappush(h, (d + g[a][b], b, p + [a]))
features = []


def add(kind, w, name=""):
    coords = [ns[n] for n in w]
    polygon = kind in ("park", "building", "water", "campus")
    if polygon and (len(w) < 4 or w[0] != w[-1]):
        return
    features.append(
        dict(
            type="Feature",
            properties=dict(kind=kind, name=name),
            geometry=dict(
                type="Polygon" if polygon else "LineString",
                coordinates=[coords] if polygon else coords,
            ),
        )
    )


for i, t, w in ways:
    name = t.get("name:en", t.get("name", ""))
    road = t.get("highway")
    if road and road not in ("proposed", "construction"):
        kind = (
            "major"
            if road in ("trunk", "tertiary", "tertiary_link")
            else "lane" if road in ("footway", "path", "steps", "service") else "street"
        )
        add(kind, w, name)
    elif t.get("leisure") == "park":
        add("park", w, name)
    elif t.get("natural") == "water":
        add("water", w)
    elif t.get("amenity") in ("university", "school", "college") and name:
        add("campus", w, name)
    elif "building" in t:
        add("building", w,name if t.get("building") not in ("house","detached","residential","apartments","hut") else "")
for n in r.findall("node"):
    tags={t.get("k"): t.get("v") for t in n.findall("tag")}
    name=tags.get("name:en",tags.get("name",""))
    if name and tags.get("access")!="private" and any(k in tags for k in ("amenity","leisure","shop","tourism","place","railway","public_transport","office","historic","landmark")):
        features.append(dict(type="Feature",properties=dict(kind="place" if "place" in tags else "poi",name=name),geometry=dict(type="Point",coordinates=ns[n.get("id")])))
print(C.Counter(f["properties"]["kind"] for f in features))
data = dict(type="FeatureCollection", features=features)
open("demo/pattanagere.geojson.gz", "wb").write(
    gzip.compress(json.dumps(data, separators=(",", ":")).encode(), mtime=0)
)
stalls = [
    "Rose Street Greens",
    "Metro Road Kirana",
    "Fatima Fruits",
    "Selvi Vegetables",
    "Murugan Tender Coconut",
    "Mohammed Kirana",
    "Malli Greens", "Namma Roots", "Akka Fruit Cart", "Sunrise Farm", "Lime Tree", "Omkara Fresh",
]
routes = {}
for name, target in zip(
    stalls, "1835530640 1835530693 6815596330 7451398361 1835530605 10079160313 6196958780 11757289130 1835530636 6194564973 248794493 7062454805".split()
):
    d, path = paths[target]
    assert all(b in g[a] for a, b in zip(path, path[1:]))
    routes[name] = [ns[n] for n in path]
    print(name, round(d), len(path))
open("demo/tracks.json", "w").write(json.dumps(routes, indent=2) + "\n")
