# Campsite Scoring

**Which campsite has a shower, a bakery and a playground within walking distance? This map shows it at a glance, anywhere in the world.**

[![Open the map][badge-map]](https://overpass-ultra.us/#run&map&m=11.00/56.0000/8.2000&query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra) [![Edit the source][badge-edit]](https://overpass-ultra.us/#run&m=11.00/56.0000/8.2000&query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra)

[![Hvide Sande harbour with its pitches and everything around them](images/hero.png)](https://overpass-ultra.us/#run&map&m=14.60/55.9985/8.1270&query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra)

- **Every place gets 0 to 100 points** for what lies around it: sanitary, food supply, eating out, attractions.
- **Nothing is filtered away.** Good places are large, thin ones are small.
- **Gaps are shown as gaps.** The card tells you what nobody has recorded yet.
- **No account, no app, no server of your own.** The map runs in [Overpass Ultra][ultra] on live OpenStreetMap data.

## Start where you want to go

| Region | |
|---|---|
| Danish west coast | [open](https://overpass-ultra.us/#run&map&m=11.00/56.0000/8.2000&query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra) |
| Rügen, Baltic Sea | [open](https://overpass-ultra.us/#run&map&m=10.80/54.4200/13.5500&query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra) |
| Müritz lakes | [open](https://overpass-ultra.us/#run&map&m=10.80/53.4200/12.7000&query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra) |
| Lake Garda | [open](https://overpass-ultra.us/#run&map&m=10.80/45.6500/10.7000&query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra) |
| French Riviera | [open](https://overpass-ultra.us/#run&map&m=11.00/43.1400/6.3600&query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra) |

Or open any of them and drag the map. It asks again for the new view. A region takes about a second, a whole country about three.

![The middle of Denmark in one view, a dot for every campsite and motorhome pitch](images/map-example.png)

> [!TIP]
> `TypeError: Failed to fetch` means the public Overpass server did not answer. Wait a few seconds and reload.

## Read the map

![The four zoom stages](images/zoom-stages.png)

**Size is the score, colour is the kind of place.** The two are independent. A small blue dot is a deluxe site with little around it.

<img src="images/legend-colours.png" width="880" alt="The seven quality classes as they are drawn: blue deluxe #2563C9, green serviced #2E9E52, purple glamping #A03CB0, orange standard #E8A33D, red basic #D4562B, grey pitch #7A8794, pale grey no information #9AA5B1">

<img src="images/legend-sizes.png" width="880" alt="Marker sizes at true scale. Dot 11 px at score 0 rising to 29 px at score 100, a 19 px floor with a 40 px star badge for rated places, disc 22 to 38 px with a 16 to 27 px tent in the detail view, points of interest fixed at 14 px on a 22 px disc.">

A star behind the dot means OpenStreetMap records a star rating, with the number inside. From zoom 12.7 the dot becomes a tent with its name, and every counted shop, shower and playground appears.

**Point at a place to open its card.** It shows the score per category, the facilities, a route link and how much is known. A cross means recorded as missing. Private, members only and permanent pitch sites are marked, never removed. The card speaks German, English, French, Spanish and Italian and follows your browser.

![The info cards](images/info-cards.png)

## How the score works

| Category | Max | Full points below | 60 % below | 30 % below | What counts |
|---|---|---|---|---|---|
| Sanitary | 45 | 150 m | 350 m | 600 m | toilet, shower, water or dump station, one third each |
| Food supply | 25 | 150 m | 400 m | 1000 m | groceries 60 %, bakery 25 %, fresh food 15 %, kiosk 10 % at most |
| Eating out | 18 | 200 m | 500 m | 1000 m | the three nearest |
| Attractions | 12 | 250 m | 550 m | 1000 m | the three nearest of different kinds |

Only the best hit per need counts, so three taps are worth as much as one. Distances are straight lines to the nearest edge of the site, and zero inside it. The reasons and the measured distribution are in [docs/scoring.md](docs/scoring.md).

## What it does not tell you

- **The score measures surroundings, not quality.** A quiet forest site with nothing around it scores near zero. That is correct for the question this map asks.
- **OpenStreetMap has gaps.** 63 % of the measured places carry no sanitary tag at all. A low score on thin data may just be thin data, so check the data line of the card.
- **The server is run by volunteers** of OpenStreetMap France, without any guarantee. See [docs/query.md](docs/query.md#server-choice).

Missing something you know is there? [Add it to OpenStreetMap](https://www.openstreetmap.org/fixthemap), and every map gets better.

## Make it yours

Open the [source in the editor](https://overpass-ultra.us/#run&m=11.00/56.0000/8.2000&query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra), change the numbers at the top of the `transform` block, press *Run*. Weights, distances, categories and card language all sit there. *Share* gives you a link to your own version.

```js
san: { max: 45, rings: [[150, 1.0], [350, 0.6], [600, 0.3]], ... }
```

Keep the four maxima adding to 100. More in [docs/tuning.md](docs/tuning.md).

<details>
<summary><b>For developers: files, checks, documentation</b></summary>

```
campsite-scoring.ultra   the whole map in one file: card, scoring, style, query
tools/                   make-link, verify, measure, load
test/                    rules of the map, counter checks, small OSM extracts (ODbL)
docs/                    see below
```

```bash
npm install
npm test          # every rule, and a counter check that takes each fix out again
npm run verify    # structure, icons, links
```

| Document | |
|---|---|
| [scoring.md](docs/scoring.md) | points, weights, measured distribution |
| [query.md](docs/query.md) | the query step by step, timings, server choice |
| [rendering.md](docs/rendering.md) | layers, zoom stages, colours, icons |
| [tuning.md](docs/tuning.md) | change weights, categories, colours |
| [development-log.md](docs/development-log.md) | bugs, measurements and dead ends, useful for anyone building an Ultra map |
| [CHANGELOG.md](CHANGELOG.md) | what changed |
| [CONTRIBUTING.md](CONTRIBUTING.md) | before you open a pull request |

The links above load `campsite-scoring.ultra` from the `main` branch, so they always show the current version.

</details>

## Credits

[Overpass Ultra][ultra] by Daniel Schep ([source](https://gitlab.com/trailstash/ultra)) does the heavy lifting. Icons from [Maki](https://labs.mapbox.com/maki-icons/) and [Temaki](https://github.com/rapideditor/temaki), category colours from [OSM Carto](https://github.com/gravitystorm/openstreetmap-carto).

Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). Code under [MIT](LICENSE).

[ultra]: https://overpass-ultra.us/
[badge-map]: https://img.shields.io/badge/▶_open_the_map-2E9E52?style=for-the-badge
[badge-edit]: https://img.shields.io/badge/edit_the_source-7A8794?style=for-the-badge
