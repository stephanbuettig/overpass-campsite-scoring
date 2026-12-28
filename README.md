<img src="assets/app-icon.svg" width="96" alt="">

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

Or open any of them, drag the map to where you want to go and reload the page (F5). Dragging alone loads nothing new. A region takes about a second, a whole country about three.

![The middle of Denmark in one view, labels with the score for the best places, dots for the others](images/map-example.png)

> [!TIP]
> `TypeError: Failed to fetch` means the public Overpass server did not answer. Wait a few seconds and reload.

## <img src="assets/favicon.svg" width="28" alt=""> Read the map

![The four zoom stages](images/zoom-stages.png)

**The number is the score, the ring shows where it comes from.** Long arcs weigh more, a full arc is fully met. The darker the centre, the more points. The colours stay apart with red-green and blue-yellow colour vision deficiency.

<img src="images/legend.png" width="400" alt="The legend of the map. Number: points out of 100. Ring: red sanitary, purple food supply, blue eating out, orange attractions. Centre: petrol, the darker the more points. Yellow star: a starred site with the number of stars below.">

Zoomed out, labels show the best places and all others are dots. From zoom 12.3 the outlines, the names and every counted shop, shower and playground appear.

**Point at a place to open its card.** It shows the score per category with the nearest hit, the facilities, a route link and what nobody has recorded yet. A cross means recorded as missing. Private, members only and permanent pitch sites are marked, never removed. Several entries for the same place count once.

**Switch the language and the scoring mode right in the card.** German, English, French, Spanish and Italian, starting with the language of your browser. The link *Always in English* opens a map that keeps the language.

![The info cards](images/info-cards.png)

## How the score works

| Category | Max | Full points below | 60 % below | 30 % below | What counts |
|---|---|---|---|---|---|
| Sanitary | 45 | 150 m | 350 m | 600 m | toilet, shower, water or dump station, one third each |
| Food supply | 25 | 150 m | 400 m | 1000 m | groceries 60 %, bakery 25 %, fresh food 15 %, kiosk 10 % at most |
| Eating out | 18 | 200 m | 500 m | 1000 m | the three nearest |
| Attractions | 12 | 250 m | 550 m | 1000 m | the three nearest of different kinds |

Only the best hit per need counts, so three taps are worth as much as one. Distances are straight lines to the nearest edge of the site, and zero inside it. The reasons and the measured distribution are in [docs/scoring.md](docs/scoring.md).

### Four scoring modes

| Mode | Sanitary | Food supply | Eating out | Attractions | |
|---|---|---|---|---|---|
| Balanced | 45 | 25 | 18 | 12 | the default |
| Motorhome | 50 | 25 | 17 | 8 | dump station and water lead |
| Family | 38 | 22 | 12 | 28 | playgrounds and pools count more |
| No car | 35 | 45 | 15 | 5 | groceries and a bakery on foot |

The card shows all four scores of a place. Click a place, choose a mode, then *For all places* applies it to the whole map. Area and zoom stay.

## What it does not tell you

- **The score measures surroundings, not quality.** A quiet forest site with nothing around it scores near zero. That is correct for the question this map asks.
- **OpenStreetMap has gaps.** 63 % of the measured places carry no sanitary tag at all. A low score on thin data may just be thin data, so check what the card lists as not recorded.
- **The server is run by volunteers** of OpenStreetMap France, without any guarantee. See [docs/query.md](docs/query.md#server-choice).

Missing something you know is there? [Add it to OpenStreetMap](https://www.openstreetmap.org/fixthemap), and every map gets better.

## Make it yours

Open the [source in the editor](https://overpass-ultra.us/#run&m=11.00/56.0000/8.2000&query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra), change the numbers at the top of the `transform` block, press *Run*. Weights, distances, categories and card language all sit there. *Share* gives you a link to your own version.

```js
san: { max: 45, rings: [[150, 1.0], [350, 0.6], [600, 0.3]], ... }
```

Keep the four maxima adding to 100. The card prints them as fixed text, `npm run build` keeps both in step. More in [docs/tuning.md](docs/tuning.md).

<details>
<summary><b>For developers: files, checks, documentation</b></summary>

```
campsite-scoring.ultra   the public map, built, one file with everything
maps/                    the same for each scoring mode and language, built
index.html               start page: location, mode and language, then the map
src/base.ultra           rules, query, texts
src/build.mjs            look, card, scoring modes; writes the files above
assets/                  tab icon and app icon
tools/                   make-link, verify, measure, load
test/                    rules of the map, counter checks, small OSM extracts (ODbL)
docs/                    see below
```

```bash
npm install
npm run build     # after every change in src/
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

[Overpass Ultra][ultra] by Daniel Schep ([source](https://gitlab.com/trailstash/ultra)) does the heavy lifting. Icons from [Maki](https://labs.mapbox.com/maki-icons/) and [Temaki](https://github.com/rapideditor/temaki), category colours after [Petroff](https://arxiv.org/abs/2107.02270).

Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). Code under [MIT](LICENSE).

[ultra]: https://overpass-ultra.us/
[badge-map]: https://img.shields.io/badge/▶_open_the_map-2A6675?style=for-the-badge
[badge-edit]: https://img.shields.io/badge/edit_the_source-7A8794?style=for-the-badge
