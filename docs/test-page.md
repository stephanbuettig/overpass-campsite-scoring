# Test page

`karte/` shows the map on a page of its own: `https://stephanbuettig.github.io/overpass-campsite-scoring/karte/`. It is not linked from the start page and search engines are asked to skip it.

It exists because Overpass Ultra cannot switch the mode of the full map in the visible area. Here the mode buttons do that in place. If the visible area is already loaded, the places are only scored again, without a request.

**One source.** The page reads `maps/*.ultra` and takes query, rules, layers and card from there. Nothing is copied. `src/karte/` holds only the frame around it, `npm run build` writes `karte/`.

**Data servers.** The server of the `.ultra` files does not allow use by websites. The page asks `overpass.private.coffee`, then `overpass-api.de`. It asks only at the start, on a button or for a new area, never while the map moves. A busy server says how long to wait, the page tries again up to two times.

Measured on 2026-12-28 with the query for northern Rügen: 2 of 5 requests to `overpass.private.coffee` answered, in 2.1 and 3.5 s. The other three were refused as busy. A small sample from one evening.

**Differences to the map in Ultra.** Calmer base map (OpenFreeMap Liberty). No list of further facilities under the same point. The language is chosen for the whole page, not per card.

**Drafts.** Four looks to compare, chosen in the address with `&design=`: `a` one glass bar (default), `b` one chip with a menu, `c` a dock at the bottom, `d` single chips. Once one is picked, the others go. Icons: [Lucide](https://lucide.dev), ISC licence.
