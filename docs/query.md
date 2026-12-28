# The Overpass query

[← back to the README](../README.md)

Reference for the OverpassQL half of the file, plus every performance measurement taken while getting it there.

---

## The query, statement by statement

```overpassql
[out:json][timeout:120];
(nwr["tourism"="camp_site"]({{bbox}}); nwr["tourism"="caravan_site"]({{bbox}});)->.camps;
```
Ultra substitutes `{{bbox}}` with the current map view and re-runs on every `moveend`. Two exact value lookups, unioned.

**The view limits the places and nothing else.** Up to v3.0.2 the bbox was a global setting in the first line, and Overpass applied it to the surroundings as well. A campsite at the edge of the screen lost everything beyond the edge, and its score changed when the map was moved. Replayed over four regions with the edge of the view 100 m beside each area: 210 of 446 areas had a different score, 115 of them by 5 points or more, up to 40.

```overpassql
nwr[~"^(amenity|shop|leisure|tourism)$"~"^(toilets|shower|…|aquarium)$"](around.camps:1000)->.near;
nwr.near["tourism"~"^(camp_site|caravan_site)$"]->.other;
(.near; - .other;)->.poi;
```
One key-and-value regex against everything within 1000 m of a camp, measured to its outline. The next two lines subtract every campsite, also those beyond the view. Without it a campsite that also carries `leisure=playground` is emitted twice, once as a camp and once as a green playground icon carrying the campsite's name. And a campsite just outside the view that is also a restaurant would come back as a place without its surroundings.

```overpassql
.camps out geom;
.poi out tags center;
```
Camps come with full geometry, because the map draws their outline and the scoring measures to their edge. Points of interest come as they are, with their tags and a centre. Type and id are the real ones, so the OSM link in the card is right.

Up to v3.0.2 five `convert node` statements stripped the objects to name, value and opening hours. Every way and relation became a node with the id of the way, so about a third of the OSM links pointed to an unrelated or missing node, and a way and a node with the same id would have overwritten each other. The transform also needs `access` and the tags of sanitary buildings now. The raw objects cost about a quarter more bytes and no measurable time.

The category is decided in the transform, `KINDS` lists key, value and priority.

## Timing, December 2026

Median of five runs each against `overpass.openstreetmap.fr`, which runs overpass-rust now, on 28 December 2026 from a data centre. Old and new query took turns.

| Extent | v3.0.2 | v3.1 | Answer v3.0.2 | Answer v3.1 | Browser v3.1 |
|---|---|---|---|---|---|
| Baltic Sea, Rügen | 0.75 s | 0.81 s | 249 kB | 326 kB | 25 ms |
| Müritz lakes | 0.85 s | 0.84 s | 338 kB | 427 kB | 29 ms |
| Lake Garda | 1.18 s | 1.09 s | 872 kB | 994 kB | 83 ms |
| Denmark, whole country | 2.64 s | 2.73 s | 5472 kB | 6675 kB | 733 ms |

The new query is as fast as the old one, the differences are within the scatter of single runs (2.6 to 4.0 s for Denmark). The larger answer costs nothing measurable here. On a slow mobile connection it will, the server sends it uncompressed. *Browser* is GeoJSON conversion plus scoring in Node, not a phone.


## Older measurements

Everything from here to *Server choice* was measured in August 2026, before `overpass.openstreetmap.fr` moved to overpass-rust, and for the query of v3.0. The absolute times are out of date. The comparisons are kept as a record of what was tried.

### Where the time went

Measured on the Zealand extent, 65 × 100 km, 278 places and 2530 points of interest.

| Stage | Time |
|---|---|
| Network round trip | 0.24 s |
| Server floor, even for a query returning nine objects | 1.1 s |
| Fetching the camps | 1.6 s |
| `around` filter for the points of interest | 2.5 s |
| Serialising and transferring 754 KB | 4.7 s |
| Browser: `JSON.parse` + osm2geojson + the whole scoring pass | **0.09 s** |

The browser was not the bottleneck. Roughly one third of the wall clock is the Overpass instance's fixed overhead, one third is the actual work, and one third is pushing uncompressed pretty printed JSON across the wire.

> [!NOTE]
> Overpass sends the response **uncompressed**, even when the client asks for gzip. It is also pretty printed, one JSON key per line. That is why payload size translates almost directly into seconds.

### Results

| Extent | Before | After | Factor |
|---|---|---|---|
| Danish west coast | 3.1 s | 2.4 s | 1.32 |
| Lake Garda | 3.7 s | 2.9 s | 1.27 |
| Zealand | 12.0 s | 10.1 s | 1.18 |

Median of three runs each, against `overpass.openstreetmap.fr`.

#### What produced the gain

1. **`tourism` as a value union rather than a regex, and without `theme_park`, `zoo` and `aquarium`.** The camps query alone went from 8.0 s to 2.9 s on Zealand. The attractions were previously fetched across the whole view even though they only score within 1000 m of a camp; they now come from the same `around` pass as everything else.
2. **One `around` instead of four.** Folding `tourism` into the main key regex removed three separate proximity passes.
3. **Five `convert` statements without the category tag.** The category is derived in the browser from the value, which is unambiguous because no value appears in two categories.

### Measured and rejected, August 2026

Everything below was implemented and timed before being thrown away.

| Idea | Result |
|---|---|
| Three separate key queries instead of one key regex | 12.0 s instead of 5.5 s |
| `around` directly on the camp areas rather than their nodes | 10.9 s instead of 5.5 s. No longer true on overpass-rust, v3.1 does it |
| Regex instead of a value union for `tourism` | 3.8 s instead of 2.9 s |
| Radius 600 m instead of 1000 m | no difference at all |
| Per statement bbox instead of the global setting | no difference in time. In the result there is one, see above |
| Raw `out center` with all tags instead of `convert` | 318 instead of 208 bytes per POI. v3.1 does it, for the right ids |
| XML instead of JSON | 667 KB instead of 754 KB, but no reliable time gain in the browser |
| `nw` instead of `nwr` for the POI | about 0.5 s faster, loses 5 relations out of 2519. Not worth the data loss |
| Probing camp centroids instead of every node | the derived set cannot be used as an `around` target |

The radius result is the interesting one. Overpass's proximity filter costs the same whether you ask for 600 m or 1000 m, because the work is proportional to the number of coarse tiles the probe points touch, not to the area searched. There is no point being stingy with the radius.

## Server choice

The map uses `https://overpass.private.coffee/api/interpreter`. Its operator allows [any project](https://overpass.private.coffee/), commercial ones included. Too many requests in a short time still get an HTTP 429 with a block of some seconds.

**Do not go back to `overpass.openstreetmap.fr`.** Its [terms](https://overpass.openstreetmap.fr/k/) reserve it for contributing to OSM and say "Do not build any apps or websites that use this API". On 28 December 2026 it also answered the same query with 200, 404, 405 and 502 in turn. Those errors carry no CORS headers, so the visitor sees `TypeError: Failed to fetch`.

`overpass-api.de` discourages use by websites. The VK Maps instance `https://maps.vk.com/osm/tools/overpass/api/interpreter` allows any project too and is run by a Russian company.

Short test on 28 December 2026 from a data centre with a shared address, the start view, 5 to 11 seconds between requests. Both servers were busy, a home connection may fare better:

| Server | Answered | Time when answered |
|---|---|---|
| `overpass.private.coffee` | 8 of 22 | 1.6 to 4.2 s |
| `maps.vk.com` | 13 of 19 | 4.7 to 16.8 s |

A smaller declared `timeout` and `maxsize` made no difference. When private.coffee is busy, the visitor reads that the server is too busy and to wait, and can reload.

### Earlier measurement

Measured in August 2026 from a normal residential connection, not from a data centre.

| Server | Camps query | Full query on Zealand |
|---|---|---|
| `overpass.openstreetmap.fr` | 3.1 s | 9.3 s / 10.3 s |
| `overpass-api.de` | 3.4 s | 14.9 s, then HTTP 429 |
| `overpass.kumi.systems` | unreachable | unreachable |
| `overpass.private.coffee` | unreachable | unreachable |

That made France the choice until v3.1.1. The terms of the server were not checked then.

## Query length

823 characters raw, 1081 URL encoded. Ultra sends the query as a POST request today, checked on 28 December 2026. Staying below about 8000 keeps it safe for GET as well, where an instance answers `HTTP 414 Request-URI Too Large` beyond that.

> [!WARNING]
> A 414 does not look like a 414 in the browser. The error page carries no CORS headers, so `fetch` rejects it before the status is ever visible, and what you see is `TypeError: Failed to fetch`. If the map stops loading after you added a long comment, check the encoded query length first. This cost an afternoon.
>
> Keep documentation in the YAML header, not in the OverpassQL body. The header is not part of the request.

## What would still be faster

A query for a single node takes about 0.7 s, most of the 0.8 s a small region needs. Going below that means leaving the public infrastructure, with your own Overpass instance or a prepared extract. Both are real projects rather than a query rewrite, which is why neither is in this repository.

---

[← the point system](scoring.md) · [back to the README](../README.md) · [rendering →](rendering.md)
