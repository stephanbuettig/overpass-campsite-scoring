# Tuning

[← back to the README](../README.md)

How to change the map without breaking it. Every recipe below names the exact block to edit, and the check to run afterwards.

---

## The file

The public map is one file, four parts, separated by `---`:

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

Open it in [Overpass Ultra][ultra], edit, press run. For a quick try that is all.

In the repository the file is built. Edit `src/base.ultra` (rules, query, texts) or `src/build.mjs` (look, card, scoring modes) and run `npm run build`. It writes `campsite-scoring.ultra` and the maps in `maps/`.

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

Keep the four maxima adding up to 100. The card, the ring and the legend print the maxima as fixed text. They come from `P` in `src/build.mjs`, so change them there as well.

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

Then add the colour to `CATS` and `PINS` and the maxima to `P` in `src/build.mjs`, and the name of the category to the texts in `src/base.ultra`.

> [!TIP]
> Check every new tag value against [taginfo](https://taginfo.openstreetmap.org/) first. Several plausible looking values proposed during development turned out not to exist at all. [scoring.md](scoring.md#values-that-do-not-exist) lists them.

## Change the colours

All in `src/build.mjs`:

| Constant | Colours |
|---|---|
| `CATS` | the four categories in ring, card and legend |
| `PINS` | the same hues, stronger, for the small icons on white |
| `SHADE` | the score, from 80, 60, 40, 20 and 0 points |

`npm test` fails if two categories come too close with a colour vision deficiency, or a category too close to the petrol of the centre.

## Change a scoring mode

`P` in `src/build.mjs` holds the names in five languages, the four maxima and, where a mode weighs needs differently, its own lists. The names of the files come from the keys.

## Change the zoom at which it switches

In `layers()` in `src/build.mjs`. The overview ends at 10.2 and the bubbles start at 9.8, both fade in between. Outlines, names and surroundings start at 12.3, that number is in `src/base.ultra`. Keep the fade inside the zoom window or a layer will pop.

## Change the marker sizes

Also in `layers()`, as `size(at score 0, at score 100)` per zoom stop. The bubble is an SVG of 52 px, 80 px with a star, drawn by `seal()`.

## Change the card language

```js
var UI = 'auto';   // follows the browser
var UI = 'de';     // de, en, fr, es, it
```

Ready maps with a fixed language are in `maps/`, for example `maps/balanced-de.ultra`.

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

Write the address out to `/interpreter`, otherwise Ultra appends it and a trailing slash becomes a double one. If you run your own instance, this is the only line that changes, and it is also the single biggest performance lever available.

## Share your version

The links in the README load the file from the `main` branch, so nothing has to be rebuilt after an edit. For a version of your own there are two ways:

```bash
npm install
node tools/make-link.mjs --inline                    # your local file inside the link
node tools/make-link.mjs --inline 12.5 47.8 12.1     # the same with a different start view
```

The inline link works without any repository. It has more than 30 000 characters, and GitHub drops links beyond about 32 000 when it renders Markdown. If your copy sits in a public repository or gist, let Ultra fetch it instead: `https://overpass-ultra.us/#run&map&query=url:<raw file address>`.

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
