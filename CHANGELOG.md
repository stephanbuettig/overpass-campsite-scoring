# Changelog

All notable changes to this project.

## Unreleased

### Added
- **Test page** in `karte/`: the same map on a page of its own. The mode buttons at the top switch in place, in the visible area. On phones the card slides in from the bottom.
- Test page: lighter look with one chip per mode. The bar slides away while the map moves, the card closes with a cross or by pulling it down.

## v3.2.8 — 2026-12-31

### Fixed
- On phones the head of the card covered a corner of the close button.

## v3.2.7 — 2026-12-28

### Changed
- The preview on pointing also shows the points per category, side by side below the bar, and the facilities. Route, contact and the nearest hits follow on a click.

## v3.2.6 — 2026-12-28

### Changed
- The card shows everything at once on common phones, without a scroll bar. Website and e-mail are symbols there. On screens below 690 px height the operator and the list of missing facts are left out.
- The credits start folded, only *© OpenStreetMap* stays visible. The panel moves down into the free space.

### Fixed
- The star badge no longer covers the row of modes.

## v3.2.5 — 2026-12-28

### Changed
- **Preview and full card.** Pointing shows name, scores and bar, a click opens everything without scrolling. Touch opens the full card at once.
- The card is denser on phones, so most places fit without scrolling. Route and *Reload the whole map* share one row.
- The links to the script view are small again, at the end of the panel.

## v3.2.4 — 2026-12-28

### Changed
- The card is tidy on phones: languages, address, phone and links each keep to their line, the route button has full width. Name and buttons stay in place when the language changes.
- The name stays visible while the card scrolls.
- The four modes are buttons in the panel again, with a note on the script view.
- *For all places* is now called *Reload the whole map*.

### Fixed
- The open panel was taller than small phones.
- Map images show the buttons at the bottom right.

## v3.2.3 — 2026-12-28

### Changed
- **Reloading keeps the visible area in the full map**, also after dragging. The script view is only a quiet option at the end of the panel.
- *For all places* sits right below the modes in the card.
- Zoom and location buttons moved to the bottom right, the panel is one slim row on phones.

### Fixed
- On phones the card was cut off at the left edge or lay below the panel.

## v3.2.2 — 2026-12-28

### Changed
- **The mode buttons are back in the panel** and keep the visible area, also after dragging. They open the editor view of Overpass Ultra, the only one that remembers the area.
- *For all places* in the card is a button now.

### Added
- A start page, `index.html`. It opens the map at the visitor's location or in a region, in the chosen mode and language. It loads nothing from other servers and asks for the location only after a click. On GitHub Pages. `?lang=de` opens it in a language.
- The README has a banner, language buttons, and pictures of distances and scoring modes. `npm run build` draws those from the rules, so a changed weight or distance changes them too.

## v3.2.1 — 2026-12-28

### Fixed
- **Changing the mode or the language keeps area and zoom.** The query sends its view along, the links in the card use it. The mode buttons in the panel always opened the Danish west coast. Ultra gives the panel no access to the view, so a hint replaces them.
- The location button keeps the zoom.
- README and docs said that dragging loads new places. It takes a reload.

## v3.2.0 — 2026-12-28

The scores are unchanged. Compared over 356 places in Rügen, western Denmark and Lake Garda: none differs.

### Added
- **The bubble.** One symbol per place with the score, a ring of four arcs that shows where the points come from, and a star with the number of stars.
- **Labels in the overview** show the best places from far away, all others are small dots.
- **Language and scoring mode switch inside the card.** Four modes: balanced, motorhome, family, no car. `maps/` holds one map per mode and fixed language.
- The card names the nearest hit per category, and other places under the cursor are one click away.
- An icon for the browser tab and an app icon, shown in the panel of the map and in the README. Files in `assets/`.
- A panel with the legend, the modes and a link to score the visible area again.

### Fixed
- **A place mapped several times was scored several times.** Area in area, a related name inside an area and the same name within 500 m are now one place. See [scoring.md](docs/scoring.md#duplicate-places).
- Large sites had several symbols when zoomed in.
- `tools/measure.mjs` called an address that does not exist since v3.1.1.

### Changed
- **New colours**, softer and safe for colour vision deficiencies, after a published set. The colour no longer shows the quality class, the card still names it.
- The card fits on the screen without scrolling in the usual cases, and the route button has a fixed place.
- The map is built: `src/base.ultra` and `src/build.mjs`, `npm run build`. The address of the public file is the same.

## v3.1.1 — unreleased

### Fixed
- The two buttons at the top of the README were no longer links. With v3.1.0 the URL grew to 34 000 characters, and GitHub drops a link beyond about 32 000. The file header now holds only the essentials, the rest was in `docs/` already. `npm run verify` checks the length.

- **The server address had a double slash.** Ultra turned `/api/` into `/api//interpreter`, which the server partly answers with 404. The address is now written out. Outages of the server itself can still show `TypeError: Failed to fetch`.

### Changed
- The README is shorter, starts with the map and offers direct links to five regions. New screenshots show the scores of v3.1.
- The links load the map file from the `main` branch instead of carrying it. They stay below 200 characters and always show the current version. `make-link.mjs --write` is gone, `--inline` prints the self-contained link.

Query, scores and appearance are unchanged.

## v3.1.0 — 2026-12-28

Scores change with this version. Over Rügen, Müritz, Lake Garda and Denmark, 2419 places: 781 unchanged, 457 up, 1181 down, 171 by more than 20 points.

### Fixed
- **Places at the edge of the view had a wrong score.** The bbox applied to the surroundings too. Now it limits the places only.
- **Distance was measured to the corners of a site.** Now it is zero inside and the distance to the nearest edge outside.
- **Three hits of the same kind filled a category.** Three taps gave 45 of 45 sanitary points. Toilet, shower, and water or disposal are now separate needs, food supply is graded by usefulness, attractions count once per kind.
- **`toilets=no`, `shower=no`, `power_supply=no` and the like were shown as present.** They now carry a cross.
- `contact:website`, `contact:phone` and `contact:email` are read where the plain tag is missing.
- **OSM links of ways and relations pointed to nodes.** The query keeps the original type and id.
- Sanitary facilities with `access=customers` count only for the site they stand on. `access=private` and `access=no` never count.
- A duplicate point hands its tags to the area before it is dropped.
- A hole in a multipolygon site is outside.
- `npm run verify` ended with exit code 0 whatever it found.

### Added
- The card shows how many of six basic facts are recorded and names the missing ones. A gap is no longer mistaken for a no.
- Marks for private, members only, groups only and permanent pitch sites, lean-to shelters, and `motorhome`. Nothing is removed from the map.
- `npm test` with small Overpass answers and a counter check, `tools/measure.mjs` for live timing and score comparison.

### Removed
- `leisure=adult_gaming_centre`. A gambling hall is not an attraction.

### Changed
- The query is 823 characters instead of 2031, `convert` is gone.
- Timings and score distributions in the docs were measured again, the server runs overpass-rust now.

## v3.0.2 — 2026-08-30

### Fixed
- README claimed "two green buttons at the top of this page". There is one green button and one grey one. The sentence now names both correctly and links to them, and the two table rows are links to the map and to the editor.
- Attribution. Overpass Ultra is by Daniel Schep and lives on GitLab at `trailstash/overpass-ultra`. The README linked `trailstash` to `github.com/tyrasd`, which is Martin Raifer, the author of Overpass turbo.
- The `stars` coverage figure had no stated scope. Worldwide it is 3.3 % of `tourism=camp_site` objects (taginfo, 30 August 2026); across the eight measured European regions it is 9 %. Both numbers are now in the text.
- `docs/tuning.md` described a variable `P` at the top of the size expressions. No such variable exists; the sizes are literal `interpolate` expressions in the style.
- The size of the language block was stated as 8118 characters in three places. Measured: 7223 in the file, 3166 in the shareable link. The per-language `assign` count is 38, not 37, because `T_dec` carries the decimal separator.
- `docs/rendering.md` listed the star values for the blue and orange classes incompletely. `5.5` and the `S` superior variants were missing.
- `CONTRIBUTING.md` still told contributors to update reference links at the bottom of the README. Those are gone; `make-link.mjs --write` patches the inline links.
- The file tree in the README omitted `tools/verify.mjs`, `CHANGELOG.md`, `CONTRIBUTING.md`, `LICENSE` and `package.json`.

### Added
- Three legend graphics in the README, rendered from the real sprite sheets at true scale. `images/legend-colours.png` shows the seven quality classes as actual colour, `images/legend-sizes.png` shows the markers at their real pixel size from score 0 to score 100, `images/legend-rings.png` draws the four categories' distance rings to a common scale.

### Changed
- The two long one click URLs now appear exactly once each, on the buttons at the top. Everything else in the README links to `…/tree/main#campsite-scoring`, which is the buttons themselves. The file dropped from 179 KB to 69 KB.

## v3.0.1 — 2026-08-30

### Fixed
- Four of the eight one click links rendered on GitHub as literal `[text][label]` instead of links. GitHub renders with cmark-gfm, which stops expanding Markdown **reference** links once roughly 85 000 characters of destinations have been produced for one document. At 28 000 characters per URL that is three uses. The links are now inline, which has no such budget, and the README uses four of them instead of eight.
- `tools/make-link.mjs --write` now patches the README in place, so the links cannot fall out of sync with the map after an edit.

## v3 — 2026-08-30

The version in this repository.

### Added
- Info card in German, English, French, Spanish and Italian, following the browser, with a one line override. Costs 7223 characters in the file and a two letter property per feature.
- Points of interest render as their own Maki and Temaki icons on white discs instead of coloured dots. 51 values mapped, all verified against the sprite manifests.
- Invisible hit area layer, enlarging the hover target by about 10 px. Small dots were hard to hit.
- Navigation link on every object. The transform computes a point that is guaranteed to lie inside the geometry, so a Google Maps link works even where OSM has no address.
- Info card: type icon in the title, icons on every field, singular and plural for star ratings, warning chips for `caravans=no`, `tents=no`, `dog=no` and `access=private`.
- Drawing order by quality class. Blue above green above purple above orange above red above grey.

### Changed
- Scoring rescaled from a maximum of 69 to 100. Rank correlation with the old weights: Spearman ρ = 0.999.
- On-site sanitary tags now fill one scoring slot instead of three. Correlation with tagging diligence dropped from r = 0.54 to r = 0.41, spread rose from 35 to 38 points.
- Zoom staging split cleanly. Dot and star up to 12.3, tent and POI from 12.7, cross fade between. They no longer appear together.
- Query rewritten: `tourism` as a value union, attractions folded into the main proximity pass, five `convert` statements without the category tag. 1.18× to 1.32× faster depending on extent.
- Category priority when one object carries several tags now runs sanitary, supply, eating out, attractions. Affects about 1 % of POI.
- Points of interest are drawn above the camp area and the tent.

### Fixed
- **Blank map on multipolygon campsites.** A campsite mapped as a relation arrives as a `GeometryCollection`, which has no `coordinates`. The transform threw and produced no data at all. Found near the Müritz.
- 90 points of interest rendered as empty coloured discs because two `convert` statements read the wrong tag key.
- A campsite that also carries a POI tag was emitted twice and could render as an orange playground carrying the campsite's name.
- Duplicate places: a point inside another camp's polygon with a matching name is drawn once. 8 cases in 1084 places.

## v2 — 2026-08-30

- Replaced the hard radius criteria with a weighted point system, four categories, distance rings, size driven by score.
- Grid index for the scoring, 428 ms → 23 ms, verified bit-identical to the naive computation.
- Fixed `InvalidCharacterError` from `btoa`: the transform must be pure ASCII.
- Fixed a `---` sequence inside the transform splitting the document.

## v1 — 2026-08-30

- First working map. Hard criteria, tent icon for matches, dots for the rest, star badge, colour by quality class.
- Query optimised from 78 s to 20 s on a country sized extent by probing camp nodes instead of polygons.
- Fixed `HTTP 414` arriving as `TypeError: Failed to fetch`: documentation moved out of the query body.
- Fixed the tent icon suppressing nearby POI through MapLibre collision detection.
