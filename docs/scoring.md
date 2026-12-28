# The point system

[← back to the README](../README.md)

Reference for how a place gets its number. Everything described here lives in the `transform` block of [`campsite-scoring.ultra`](../campsite-scoring.ultra) and runs in the browser. [Timing](query.md#timing-december-2026).

---

## The formula

For each campsite or caravan site, and for each of the four categories:

1. Collect every matching point of interest within the category's outermost ring. `access=private` and `access=no` never count. Sanitary with `access=customers` counts only for the site it stands on.
2. Turn each distance into a factor with the ring table: full weight inside the first ring, 0.6 inside the second, 0.3 inside the third, 0 beyond.
3. Turn the factors into the category's share, between 0 and 1. How depends on the category, see below.
4. Multiply by the category maximum.

The four category results add up to the score, an integer from 0 to 100.

### Needs: sanitary and food supply

Each need takes the one best hit, `ring factor × usefulness`. The shares are added and capped at 1.

| Category | Need | Share | Values and usefulness |
|---|---|---|---|
| Sanitary | toilet | 1/3 | `toilets` 1 |
| | shower | 1/3 | `shower` 1, `public_bath` 0.6 |
| | water or disposal | 1/3 | `drinking_water`, `water_point`, `sanitary_dump_station` 1 |
| | laundry | 0.10 | `laundry` 1 |
| Food supply | groceries | 0.60 | `supermarket` 1, `convenience`, `grocery` 0.8, `general` 0.7, `farm`, `marketplace`, `frozen_food`, `health_food` 0.5 |
| | bakery | 0.25 | `bakery` 1, `pastry` 0.5 |
| | fresh food | 0.15 | `butcher`, `greengrocer` 1, `deli`, `dairy`, `cheese`, `seafood` 0.8 |
| | kiosk | 0.10 | `kiosk`, `beverages` 1, `alcohol`, `confectionery` 0.5 |

Laundry and kiosk come on top: they can make up for part of a gap but are not needed for the maximum. The usefulness numbers are a judgement, not a measurement.

Up to v3.0.2 the three nearest hits of any kind filled a category. Three taps gave 45 of 45 sanitary points without a toilet in sight, three kiosks gave full food supply.

### Best three: eating out and attractions

The three highest factors are added and divided by three. Three restaurants are a choice, so they add up. Three playgrounds are not three attractions, so there every kind counts once.

### Distance

Distance is **zero inside the site** and otherwise the distance to the **nearest edge**. Up to v3.0.2 it was measured to the corner points only, which put a toilet block in the middle of a large site hundreds of metres away. Holes in a multipolygon are outside. A point of interest is represented by its centre.

## Categories

| Key | Category | Max | Colour | Ring 1 (×1.0) | Ring 2 (×0.6) | Ring 3 (×0.3) |
|---|---|---|---|---|---|---|
| `san` | Sanitary | 45 | `#734a08` | 150 m | 350 m | 600 m |
| `ver` | Food supply | 25 | `#ac39ac` | 150 m | 400 m | 1000 m |
| `gas` | Eating out | 18 | `#C77400` | 200 m | 500 m | 1000 m |
| `att` | Attractions | 12 | `#0d7a52` | 250 m | 550 m | 1000 m |

The four ring sets drawn to the same scale:

<img src="../images/legend-rings.png" width="880" alt="The four categories' distance rings drawn to the same scale. Sanitary reaches 600 m, food supply, eating out and attractions all reach 1000 m, and the full weight ring is 150 m for sanitary and food, 200 m for eating out, 250 m for attractions.">

Colours are the OSM Carto values for amenity brown, shop purple, gastronomy orange and leisure green, read out of `style/amenity-points.mss`. They are the colours people already associate with those things on the standard OSM map.

### Which tags count

Every value below was checked against [taginfo](https://taginfo.openstreetmap.org/) before it went in. `KINDS` in the transform maps key and value to the category.

**Sanitary** — `amenity` = `toilets`, `shower`, `drinking_water`, `sanitary_dump_station`, `water_point`, `public_bath`; `shop=laundry`

**Food supply** — `shop` = `supermarket`, `convenience`, `bakery`, `butcher`, `greengrocer`, `deli`, `dairy`, `cheese`, `seafood`, `pastry`, `confectionery`, `beverages`, `alcohol`, `health_food`, `frozen_food`, `farm`, `grocery`, `general`, `kiosk`; `amenity=marketplace`

**Eating out** — `amenity` = `restaurant`, `fast_food`, `cafe`, `ice_cream`, `biergarten`, `pub`, `bar`, `food_court`

**Attractions** — `leisure` = `playground`, `miniature_golf`, `water_park`, `swimming_area`, `sports_centre`, `fitness_centre`, `fitness_station`, `sauna`, `amusement_arcade`, `beach_resort`, `bowling_alley`, `horse_riding`; `tourism` = `theme_park`, `zoo`, `aquarium`

### Deliberately excluded

| Value | Reason |
|---|---|
| `leisure=swimming_pool` | 3.0 M uses, 59.5 % explicitly `access=private`. Those are garden pools, not an offer to campers. |
| `leisure=adult_gaming_centre` | Gambling halls. Counted as an attraction up to v3.0.2. |
| `leisure=pitch` | 2.8 M uses. Every ball court and every school yard. Too vague to mean anything. |
| `shop=clothes`, `mall`, `department_store`, `wholesale` | Not food supply. Explicitly out of scope. |

### Values that do not exist

Several plausible looking tags were proposed during development and turned out to be invented. They are listed here so nobody adds them back.

| Proposed | Reality |
|---|---|
| `leisure=minigolf` | the real value is `leisure=miniature_golf` |
| `leisure=arcade` | the real value is `leisure=amusement_arcade` |
| `amenity=convenience_store` | the real value is `shop=convenience` |
| `amenity=swimming_pool` | does not exist |
| `shop=hypermarket`, `shop=delicatessen` | do not exist |
| `amenity=dishwashing` | the key has five uses worldwide, unusable |

That last one matters: a dishwashing station is genuinely useful when you are camping, and it simply is not mapped. There is no way to score it.

## On site sanitary

`toilets`, `shower`, `drinking_water`, `water_point`, `sanitary_dump_station`, `washing_machine` and `laundry` on the place itself count as a full hit for the need they serve. A place with toilet, shower and drinking water has the full 45 points.

A sanitary building often is one object that offers several things, `amenity=toilets` with `shower=yes`. It serves both needs.

**The price of this.** v3.0 gave all tags of the place together a single slot, on purpose, so that the map would not measure how diligently a place had been tagged. With separate needs that effect is back. Correlation between the score and the number of on site tags, measured on 28 December 2026:

| Region | v3.0.2 | v3.1 |
|---|---|---|
| Rügen | 0.20 | 0.54 |
| Müritz | 0.34 | 0.69 |
| Denmark | 0.55 | 0.70 |

Part of it is wanted, a site with toilets and showers *is* better equipped than one without. The other part is gaps in the data, and no formula can tell the two apart. That is why the card names the gaps.

## Missing is not no

The card knows six facts per place: toilets, shower, drinking water, dump station, power and internet. Each is yes, no or not recorded.

- `no`, `none`, `false`, `0`, `private`, `closed`, `disused`, `abandoned` are a no. For drinking water so are `untreated`, `boil` and `not_potable`.
- `unknown`, `unspecified` and an empty value are not recorded.
- Everything else is a yes, including `customers`, `hot` or `wlan`.
- A sanitary object drawn on the site, and not private, is a yes as well. It outweighs a tag that says no.

Tents, caravans, motorhomes and dogs are read by the same rules, they are not part of the six.

A no costs no points beyond the ones it does not earn. The score cannot tell a no from a gap, the card does.

## Who may use it

| Object | Tag | Effect |
|---|---|---|
| Point of interest | `access=private`, `access=no` | drawn and labelled, never counts |
| Sanitary | `access=customers` | counts for the site whose area contains it. A site mapped as a point has no area, so it gets nothing |
| Place | `access=private`, `no`, `members`, `group_only=yes`, `permanent_camping=only`, `motorhome=no`, `discouraged` | red chip in the card, score unchanged |
| Place | `shelter_type=lean_to` | grey chip, and its own title icon unless the place takes tents or motorhomes |
| Place | `motorhome=yes`, `designated` | green chip, motorhome title icon |

In a list such as `private;customers` the most generous value decides. Nothing is removed from the map.

## Measured distributions

Eight contrasting regions, 1310 places, fetched on 28 December 2026 with `tools/measure.mjs`, v3.0.2 and v3.1 on the same data. The extents are in that file and differ from those of August.

| Region | Places | p25 | Median | p75 | p90 | Max | Median v3.0.2 |
|---|---|---|---|---|---|---|---|
| Lake Garda | 163 | 51 | 69 | 82 | 87 | 97 | 76 |
| Baltic Sea, Rügen | 65 | 41 | 60 | 69 | 78 | 95 | 61 |
| Müritz lakes | 85 | 40 | 53 | 66 | 73 | 81 | 52 |
| Bernese Oberland | 76 | 24 | 44 | 65 | 76 | 88 | 45 |
| Provence coast | 234 | 15 | 31 | 49 | 69 | 94 | 32 |
| Danish west coast | 133 | 13 | 30 | 40 | 69 | 91 | 31 |
| Eifel | 179 | 12 | 30 | 51 | 67 | 88 | 35 |
| Zealand | 375 | 3 | 15 | 30 | 58 | 91 | 17 |

The top of the scale thins out, because a category is no longer full with three hits of one kind. The spread between regions is real, not an artefact. Zealand contains several hundred Danish *teltpladser*, primitive shelter sites in forests with no facilities at all, and they correctly score close to zero.

Because the icon size mapping is absolute rather than relative to the current view, a Danish map looks sparser than an Italian one. That is honest: the places really do have less around them.

## Alternatives that were tested for v3.0

Four scoring variants were implemented and measured against each other on all eight regions, judged on two numbers: the interquartile spread of the scores (more spread means the map discriminates better) and the correlation with the number of on-site tags (lower means the score measures surroundings rather than tagging effort).

| Variant | Mean IQR | Mean r |
|---|---|---|
| Original, on-site fills all three slots | 35.1 | 0.54 |
| **On-site fills one slot** | **37.5** | **0.41** |
| Plus geometric diminishing returns instead of best-of-three | 37.4 | 0.43 |
| Plus a smooth distance curve instead of rings | 37.6 | 0.44 |
| Plus a partial on-site bonus | 37.4 | 0.43 |

The smooth curve `1 / (1 + (d/d₀)²)` is more elegant on paper and measurably no better. Rings won because they perform identically and can be explained to anyone in one sentence. The single change that mattered was the on-site slot, which v3.1 gave up again for separate needs, see above.

## Why 100 and not 69

The weights were originally 10, 6, 4 and 3, with a cap of 3 per category, giving a maximum of 69. Rescaling to 45, 25, 18 and 12 preserves the intended ratios almost exactly and makes the popup readable without a mental conversion.

Rank correlation between the old weights and the new ones, over all eight regions: **Spearman ρ = 0.999**. The ordering is the same, only the number changed.

## Duplicate places

Some campsites exist in OSM twice, once as an area and once as a node inside it. A point that sits inside another camp's polygon is dropped when it has no name or when its name matches the enclosing area.

Before it goes, its tags fill the gaps of the area. The tags of the area always win. A point may also describe only a corner of the site, such as the motorhome strip of a campsite. That is assumed when it is nameless, has another `tourism` value or a different name. From such a point the area takes what exists there, but no `no`, no capacity, price, class or stars. If such a corner carries a restriction, for example `access=private`, it keeps its own marker instead.

Measured over 1084 places: **8 such points**, of which 7 were genuine duplicates. A motorhome harbour with its own name inside a larger campsite is kept, because it is a separate offer.

## Multiple tags on one object

An object with `shop=bakery` **and** `amenity=cafe` belongs in two categories but is drawn once. The first match in `KINDS` wins, in the order sanitary, food supply, eating out, attractions. A bakery that also serves coffee counts as a bakery, which is what a camper wants at seven in the morning.

This affects about 1 % of points of interest, and moves the score of about 3 % of places by at most 4 points out of 100.

---

[← back to the README](../README.md) · [the query →](query.md)
