# Overpass answers for the tests

Small extracts of real answers from `overpass.openstreetmap.fr`, fetched on 28 December 2026. The exact data timestamp is in each file.

**Map data © OpenStreetMap contributors, available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/).** See [openstreetmap.org/copyright](https://www.openstreetmap.org/copyright). The MIT licence of this repository does not cover the files in this folder.

| File | Content |
|---|---|
| `view-edge.json` | Dat Stranddörp on Rügen, the view cut exactly to the site (`view`: south, west, north, east) |
| `access.json` | Nissum Fjord Camping, Denmark, with sanitary facilities for guests and a private dump station |
| `marks.json` | eight places with restrictions, `motorhome` values and facilities tagged `no` |
| `duplicates.json` | three points inside the area of the same campsite |
| `multipolygon.json` | a campsite mapped as a relation with a label node |

Changed against the original: contact details, addresses, operators, business register numbers, websites, prices and free text notes were removed, and the files were put on one line per element. Cases that need exact metres or contact details are constructed in `map.test.mjs` and contain no OpenStreetMap data.
