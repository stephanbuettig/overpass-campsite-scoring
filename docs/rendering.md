# Rendering

[← back to the README](../README.md)

Reference for the nine MapLibre layers, the zoom staging, the colour system and the icon mapping.

---

## Layers, in drawing order

Later layers are drawn on top.

| # | Layer | Type | Zoom | What it does |
|---|---|---|---|---|
| 1 | `camp-area` | fill | ≥ 12.3 | the camp polygon, opacity from the score |
| 2 | `camp-outline` | line | ≥ 12.3 | its outline, width from the score |
| 3 | `camp-hitarea` | symbol | ≤ 10.2 | invisible, enlarges the hover target by about 10 px |
| 4 | `poi-disc` | symbol | ≥ 12.3 | white disc behind each POI icon |
| 5 | `poi-icon` | symbol | ≥ 12.3 | the POI glyph, tinted by category |
| 6 | `camp-far` | symbol | ≤ 10.2 | a dot in the shade of the score |
| 7 | `camp-top` | symbol | ≤ 10.2 | label with the score, from 60 points, with stars from 40 |
| 8 | `camp-seal` | symbol | ≥ 9.8 | the bubble |
| 9 | `camp-label` | symbol | ≥ 12.3 | the name |

The bubbles sit above the points of interest, names above everything.

## Zoom staging

The overview ends at zoom 10.2, the bubbles start at 9.8. In the overlap both fade, driven by opacity:

```yaml
# leaving
["interpolate", ["linear"], ["zoom"], 9.8, 1, 10.2, 0]
# arriving
["interpolate", ["linear"], ["zoom"], 9.8, 0, 10.2, 1]
```

## The bubble

The transform draws every bubble as an SVG and writes it to the feature as a data URL, `img`. The style only says `icon-image: ["get", "img"]`, Ultra loads the image. One arc per category: its length is the weight, its filling the points reached. Star and number of stars are drawn first, so the ring lies in front.

In the overview `far` has five different images only, one per shade. A whole country stays fast that way.

**One point per place.** MapLibre places the symbol of an area once per tile, so a large campsite had several bubbles when zoomed in. The transform therefore adds exactly one point per place, marked with `pt`, and all place symbols filter on it.

> [!IMPORTANT]
> MapLibre does not allow a zoom expression nested inside another expression. Zoom must be the outermost interpolation, with the data-driven part inside each stop.

## Colours

| Category | Ring, card, legend | Icons on the map |
|---|---|---|
| Sanitary | `#C65247` | `#C65247` |
| Food supply | `#A071CD` | `#9060C0` |
| Eating out | `#78BDFD` | `#3F90DA` |
| Attractions | `#EE9C5E` | `#D9741F` |

The hues come from *Petroff 10*, a published set for colour vision deficiencies ([arXiv 2107.02270](https://arxiv.org/abs/2107.02270)), lightened. Small icons on white need more contrast and are stronger.

| Score | 80 and more | 60 | 40 | 20 | below |
|---|---|---|---|---|---|
| Centre | `#2A6675` | `#3C7F8E` | `#86B9C2` | `#A9CED5` | `#C9E0E4` |

Checked with the matrices of Machado 2009 as distance in OKLab times 100, where 8 counts as safely apart. The closest pair of categories has 14 (8.5 up to v3.1), the closest category to the two dark shades of the centre has 8. This is a simulation, not a test with people.

The quality class from `camp_site` is a chip in the card now, no longer a colour.

## Drawing order

In all layers but the labels a higher `symbol-sort-key` is drawn on top, so the better place covers the weaker one. For `camp-top` and `camp-label` a lower key wins the placement in a collision.

## Icons

50 values map to sprites from Maki and Temaki, all verified against the sprite manifests that Ultra serves at `/sprites/maki.json` and `/sprites/temaki.json`.

A few worth calling out:

| Value | Sprite | Note |
|---|---|---|
| `sanitary_dump_station` | `temaki:camper_trailer_dump` | exactly the right pictogram, only in Temaki |
| `shower` | `temaki:shower` | Maki has no shower |
| `butcher` | `maki:slaughterhouse` | the closest thing that exists |
| `greengrocer` | `maki:garden-centre` | approximate but readable |
| `deli`, `dairy`, `cheese`, `health_food`, `frozen_food` | `maki:grocery` | no dedicated sprites exist |

Icons are tinted with `icon-color`, which works because Ultra's sprites are SDF. The white disc behind each icon is a second symbol layer using `maki:circle` in white, one size larger.

The icon name is resolved in the transform and written to the feature as `ic`, keeping the 50 entry mapping out of the style.

## Collisions

Every symbol layer but `camp-top` and `camp-label` sets `icon-overlap: always` and `icon-ignore-placement: true`.

Without the second one, MapLibre assigns placement from the topmost layer downwards, and a camp icon silently suppresses every POI icon underneath it. A playground 25 m from a campsite simply vanished. The symptom looks like missing data, the cause is collision detection.

`camp-top` and `camp-label` deliberately keep collision on, so labels drop out instead of overlapping.

## Info card

Rendered by Ultra's Liquid engine, then sanitised with DOMPurify. Inline `style` attributes, emoji, tables and underlines all survive. `<script>` and `javascript:` do not, so there is no script in the card. Radio buttons and `<style>` do survive, and CSS with `:checked` and `:has()` makes the switches for language and scoring mode. All five languages and four modes are in every card, the choice decides what is visible.

Every card and the panel have a shadow root of their own. A choice cannot reach the next card, that is why *Always in English* and *Reload the whole map* are links to another map file. They carry the loaded area with its zoom. The panel cannot know the area. Its reload button is a form with an empty action: the browser sends it to the page itself and keeps everything behind `#`, so the full map opens with the visible area. The mode sits in the same part of the address, so it cannot change this way. The small mode links at the end of the panel open Ultra's editor view, `#run` without `map`, because only that view restores the area seen last from the browser storage.

The URI allow list is `https`, `http`, `mailto`, `tel`, `callto`, `sms`, `cid`, `xmpp` and `geo`.

**Several hits under the cursor.** One card is open, the others are buttons below it.

**No orphaned icons.** Every icon is followed by `&nbsp;`, so an icon can never end up alone at the end of a line.

**Chip order.** Stars, then red exclusions with a cross, then green confirmations with a check mark, then grey facts with no icon at all, last what is recorded as missing, with a cross. The line below names what nobody has recorded, see [scoring.md](scoring.md#missing-is-not-no). Exclusions come before confirmations on purpose: `caravans=no` ends the decision, and it must not sit behind three green chips.

**Navigation.** The transform writes `nav_lat` and `nav_lon` on every object: the centroid of the vertices if it falls inside the geometry, otherwise the bounding box centre, otherwise the first vertex. Checked against 1084 places, none without a point. Every card therefore has a working Google Maps link even when OSM has no address.

## Language

![The info card in five languages](../images/languages.png)

The card carries five label sets. The transform resolves the language once and writes it onto every feature as `lg`, the template selects with a single `case` block whose `assign` statements stay visible in the rest of the template.

```liquid
{%- case tags.lg -%}
{%- when 'fr' -%}{%- assign T_san = 'Sanitaires' -%}…
{%- else -%}{%- assign T_san = 'Sanitary' -%}…
{%- endcase -%}
```

Two facts this depends on, both verified rather than assumed:

- `navigator.language` **is available inside the worker** where Ultra runs the transform, and matches the browser. A Playwright locale override does not reach the worker, which produced a misleading first measurement; the real browser was checked afterwards.
- LiquidJS `assign` inside a `case` block **leaks to the outer scope**, so the labels can be declared once at the top and used everywhere below.

49 `assign` statements × 5 languages, 48 labels plus the decimal separator, cost 9510 characters in the file. Per feature the cost is a single two letter property.

Place names are never translated. OSM `name` is the local name, which is what is written on the sign at the entrance.

## Scoring the visible area again

Ultra has no button for it in the map view, and a card or panel cannot run code. Reloading the page (F5) asks for the visible area again. The link *Score this area again* opens the editor view at the same place, where *Run* does it as often as you like.

## Hover and click

Ultra routes both through the same handler with the same template. Measured in a faithful reproduction of its handlers:

| | on the marker | moving into the card | moving away | after a click |
|---|---|---|---|---|
| `popupOnHover: true` | card shows | card stays | card goes | card goes |
| `popupOnHover: false` | nothing | — | — | **card stays** |

You get hover or you get pinning, not both. The card surviving a move into it is what makes hover usable: the popup is a DOM overlay above the canvas, so the map's `mousemove` never fires while the cursor is on it, and the links are clickable.

---

[← the query](query.md) · [back to the README](../README.md) · [tuning →](tuning.md)

## Preview and full card

With a mouse, pointing at a place shows a preview: name, four scores, the bar with the points per category below it, and the facilities. A click on the bubble or the preview opens the full card without scrolling. Touch opens the full card at once.

Ultra builds the same card for both events, so CSS makes the difference. An invisible label covers preview and bubble and ticks a checkbox. MapLibre places a card once, by its size at that moment. The card therefore starts with the height of the full one and shrinks at once, so it still fits after the click.

## Nothing covers the card

MapLibre keeps its buttons and the panel above every card, and Ultra gives a map no way to change that. So the sizes leave room instead.

- **Width.** At the edge MapLibre puts the card beside the point, which takes up to 1.5 times its width. At two thirds of the screen it always fits.
- **Height.** The card hangs below the point when there is no room above, so it reaches down to twice its height. On phones it gets half the screen minus 29 px. In five test regions with 639 places and five languages every card fits at 390 and 412 px width. At 360 x 640 one of 3195 is 2 px too tall and scrolls. A long card below the middle of the screen may reach under the panel.
- **Buttons.** All of them sit at the bottom. The compass is gone, `bearingSnap: 180` turns the map back to north.

- **Credits.** The built-in line starts open and folds only when the map moves. The option `attributionControl: false` turns it off, a small control of our own starts folded. *© OpenStreetMap* stays readable, as the [attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) ask, the *i* opens the rest.

The panel cannot switch the mode in the visible area. It is plain HTML and does not know the area, and Ultra restores the last area only in the script view. The card can, because the query sends the loaded area along.

Known rest: on a phone held sideways the card may still touch the panel, and next to the right edge the location button may cover a few pixels.
