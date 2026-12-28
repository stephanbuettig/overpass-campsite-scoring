# Tuning

[← back to the README](../README.md)

How to change the map without breaking it. Every recipe below names the exact block to edit, and the check to run afterwards.

---

## The file

One file, four parts, separated by `---`:

```
---
# comments, the documentation
server:          which Overpass instance
popupOnHover:    hover card or click card
popupTemplate:   the info card, Liquid
transform:       the scoring, JavaScript
style:           the MapLibre layers
---
the OverpassQL query
```

Open it in [Overpass Ultra][ultra], edit, press run. There is no build step.

## Change the weights

In `transform`, first block:

```js
var CAT = {
  san: { max: 45, rings: [[150, 1.0], [350, 0.6], [600, 0.3]], slots: [
    { share: 1 / 3, use: { toilets: 1 } },
    { share: 1 / 3, use: { shower: 1, public_bath: 0.6 } },
    { share: 1 / 3, use: { drinking_water: 1, water_point: 1, sanitary_dump_station: 1 } },
    { share: 0.10,  use: { laundry: 1 } }
  ] },
  ver: { max: 25, rings: [[150, 1.0], [400, 0.6], [1000, 0.3]], slots: [ /* groceries, bakery, fresh food, kiosk */ ] },
  gas: { max: 18, rings: [[200, 1.0], [500, 0.6], [1000, 0.3]], best: 3 },
  att: { max: 12, rings: [[250, 1.0], [550, 0.6], [1000, 0.3]], best: 3, distinct: true }
};
```

Keep the four maxima adding up to 100. The info card prints 45, 25, 18 and 12 as fixed text, so change them there as well.

`share` is the part of the category maximum a need is worth, the number behind a value is how useful it is for that need. Only the best hit per need counts. See [scoring.md](scoring.md#needs-sanitary-and-food-supply).

Some worked examples:

| You want | Change |
|---|---|
| Travelling with a dog, playgrounds irrelevant | `att: { max: 5 }`, `ver: { max: 32 }` |
| Wild camping, everything is further away | widen every ring, e.g. `[[400, 1.0], [900, 0.6], [2000, 0.3]]` |
| Cycling, 2 km is nothing | same, plus raise the `around` radius in the query to match |
| Only sanitary matters | `san: { max: 100 }` and the other three to `0` |

> [!WARNING]
> If you widen a ring beyond 1000 m you must also raise `around.camps:1000` in the query. The transform can only score what the query fetched. 

## Change how many hits count

`best` in `gas` and `att`. `best: 1` makes it "is there one at all". `best: 5` rewards dense town centres more. Three is a compromise: enough to distinguish a real high street from a single kiosk, few enough that a city does not saturate everything. `distinct: true` counts every kind once.

## Add a category

Three places to touch, in this order.

1. **The query.** Add the values to the big key regex. Nothing else changes there.
2. **`CAT`** in the transform, with a maximum, rings, and either `slots` or `best`. Rebalance the others so the sum stays 100. **`KINDS`** below it maps key and value to the category, the first match wins.
3. **`ICON`** in the transform, one sprite per value. Check the name against `https://overpass-ultra.us/sprites/maki.json` and `/sprites/temaki.json` before you trust it.

Then add the colour to `poi-icon`'s `icon-color` match, and a branch in the info card.

> [!TIP]
> Check every new tag value against [taginfo](https://taginfo.openstreetmap.org/) first. Several plausible looking values proposed during development turned out not to exist at all. [scoring.md](scoring.md#values-that-do-not-exist) lists them.

## Change the colours

Quality classes live in `CLASSES` in the transform:

```js
var CLASSES = [
  { rank: 0, colour: '#2563C9', camp: ['deluxe'], starValues: ['5','5S','5.5','4.5','4','4S'] },
  …
];
```

`rank` drives both the colour and the drawing order, so reordering the array reorders which class is drawn on top.

Category colours for the POI icons are in the `poi-icon` layer, `icon-color`.

## Change the zoom at which it switches

Three numbers, in the style:

- `maxzoom: 12.8` on the overview layers
- `minzoom: 12.3` on the detail layers
- the two opacity ramps, `12.3 → 12.7`

Keep the ramp inside the min/max window or a layer will pop.

## Change the marker sizes

The sizes are written out as literal `interpolate` expressions in the style, three zoom stops each, of the form `(zoom, size at score 0, size at score 100, minimum for rated places)`. Change `camp-dot` and the star badge and the digit follow, because `camp-star` is 2.05 × the dot and `camp-stars` is 16.9 × the icon size. Sprites are 36 px at `icon-size: 1.0`, so `0.30` renders 11 px.

## Change the card language

```js
var UI = 'auto';   // follows the browser
var UI = 'de';     // de, en, fr, es, it
```

Adding a sixth language means one `{%- when 'xx' -%}` block in the template with 49 `assign` statements, 48 labels plus `T_dec` for the decimal separator, and adding the code to `UI_LANGS` in the transform. The body of the template does not change at all.

## Hover card or pinned card

```yaml
popupOnHover: true    # card follows the cursor, no pinning
popupOnHover: false   # card appears on click and stays
```

There is no setting that gives both. See [rendering.md](rendering.md#hover-and-click) for the measurements.

## Change the server

```yaml
server: https://overpass.openstreetmap.fr/api/interpreter
```

Note the trailing `/api/`, Ultra appends `interpreter` itself. If you run your own instance, this is the only line that changes, and it is also the single biggest performance lever available.

## Rebuild the one click link

```bash
npm install
node tools/make-link.mjs --write          # rebuild and patch README.md
node tools/make-link.mjs 12.5 47.8 12.1   # different start view, print only
```

Run it after every edit, otherwise the links in the README still carry the old document.

> [!IMPORTANT]
> The links in the README are **inline**, not Markdown reference definitions. GitHub renders with cmark-gfm, which stops expanding reference links once roughly 85 000 characters of link destinations have been produced for one document. With a 33 000 character URL that is two uses; every further one is left on the page as literal `[text][label]`. Inline links have no such budget. Measured against cmark-gfm, not assumed.

## Checks worth running after an edit

`npm run verify` covers the last three rows, `npm test` the rules of the scoring and the card. `node tools/measure.mjs --old before.ultra` compares your version with the previous one on live data.

| Check | Why |
|---|---|
| The map still draws | the transform throws on one bad feature and the whole map goes blank, silently |
| Zoom past 12.5 and back | catches broken min/max or opacity ramps |
| Hover a place with no name and no tags | catches template branches that assume a field exists |
| Encoded query length under ~8000 | otherwise HTTP 414 arrives as `TypeError: Failed to fetch` |
| The transform is pure ASCII | Ultra encodes it with `btoa`, which is Latin-1 only |
| No `---` inside the transform | that sequence is the YAML front matter delimiter and will cut your file in half |

The last two are not theoretical. Both happened. See the [development log](development-log.md).

---

[← rendering](rendering.md) · [back to the README](../README.md) · [development log →](development-log.md)

[ultra]: https://overpass-ultra.us/
