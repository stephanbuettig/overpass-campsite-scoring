<h1 align="center">
  <a href="https://stephanbuettig.github.io/overpass-campsite-scoring/?lang=en"><img src="images/banner.png" alt="Campsite Scoring. Shower, bakery and playground within walking distance?"></a>
</h1>

<p align="center">
  <b>Every campsite gets 0 to 100 points for what lies around it.</b><br>
  See at a glance where you can walk to a shower, a bakery or a playground, anywhere in the world.
</p>

<p align="center">
  <a href="https://stephanbuettig.github.io/overpass-campsite-scoring/?lang=en"><img src="assets/buttons/open.svg" height="44" alt="Open the map"></a>
  <a href="https://stephanbuettig.github.io/overpass-campsite-scoring/?lang=de"><img src="assets/buttons/de.svg" height="38" alt="Deutsch"></a>
  <a href="https://stephanbuettig.github.io/overpass-campsite-scoring/?lang=fr"><img src="assets/buttons/fr.svg" height="38" alt="Français"></a>
  <a href="https://stephanbuettig.github.io/overpass-campsite-scoring/?lang=es"><img src="assets/buttons/es.svg" height="38" alt="Español"></a>
  <a href="https://stephanbuettig.github.io/overpass-campsite-scoring/?lang=it"><img src="assets/buttons/it.svg" height="38" alt="Italiano"></a>
</p>

<p align="center">
  <sub>Opens at your location, if you allow it. Or start here: <a href="https://overpass-ultra.us/#run&amp;map&amp;m=11.00/56.0000/8.2000&amp;query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra">Danish west coast</a> &nbsp;·&nbsp; <a href="https://overpass-ultra.us/#run&amp;map&amp;m=10.80/54.4200/13.5500&amp;query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra">Rügen</a> &nbsp;·&nbsp; <a href="https://overpass-ultra.us/#run&amp;map&amp;m=10.80/53.4200/12.7000&amp;query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra">Müritz lakes</a> &nbsp;·&nbsp; <a href="https://overpass-ultra.us/#run&amp;map&amp;m=10.80/45.6500/10.7000&amp;query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra">Lake Garda</a> &nbsp;·&nbsp; <a href="https://overpass-ultra.us/#run&amp;map&amp;m=11.00/43.1400/6.3600&amp;query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra">French Riviera</a></sub>
</p>

<br>

![The middle of Denmark in one view, labels with the score for the best places, dots for the others](images/map-example.png)

- **Nothing is filtered away.** Good places stand out, thin ones stay visible.
- **Gaps are shown as gaps.** The card tells you what nobody has recorded yet.
- **No account, no app.** The map runs in [Overpass Ultra][ultra] on live OpenStreetMap data.

## <img src="assets/favicon.svg" width="26" alt=""> Read the map

<img src="images/legend.png" width="390" align="right" alt="The legend of the map. Number: points out of 100. Ring: red sanitary, purple food supply, blue eating out, orange attractions. Centre: petrol, the darker the more points. Yellow star: a starred site with the number of stars below.">

**The number is the score.** The darker the centre, the more points.

**The ring shows where the points come from.** Long arcs weigh more, a full arc is fully met. The colours stay apart with colour vision deficiency.

**The yellow star** marks a starred site, the number of stars is below.

**Point at a place** for a preview with points and facilities, **click** for the full card, with the nearest hit per category, the contact details and a route link.

**Dragged the map?** *Score this area again* at the bottom left scores what you see.

<br clear="right"><br>

![The four zoom stages](images/zoom-stages.png)

### The card

![The info cards](images/info-cards.png)

A cross means recorded as missing. Private, members only and permanent pitch sites are marked, never removed. Several entries for the same place count once.

**Language and scoring mode switch right in the card.** *Always in English* opens a map that keeps the language.

## <img src="assets/favicon.svg" width="26" alt=""> How the score works

Close is good. A bakery at 150 m brings full points, one at 400 m brings 60 %. The wider the slice, the more the category weighs.

![How far each category reaches and how many points it brings. The same numbers are in the table below.](images/distances.svg)

Only the best hit per need counts, so three taps are worth as much as one. Distances are straight lines to the nearest edge of the site, and zero inside it.

<details>
<summary><b>The same as a table, with what counts</b></summary>

| Category | Max | Full points below | 60 % below | 30 % below | What counts |
|---|---|---|---|---|---|
| Sanitary | 45 | 150 m | 350 m | 600 m | toilet, shower, water or dump station, one third each |
| Food supply | 25 | 150 m | 400 m | 1000 m | groceries 60 %, bakery 25 %, fresh food 15 %, kiosk 10 % at most |
| Eating out | 18 | 200 m | 500 m | 1000 m | the three nearest |
| Attractions | 12 | 250 m | 550 m | 1000 m | the three nearest of different kinds |

The reasons and the measured distribution are in [docs/scoring.md](docs/scoring.md).

</details>

### Four scoring modes

![The weights of the four scoring modes as rings. The same numbers are in the table below.](images/modes.svg)

The card shows all four scores of a place. **Click a place, choose a mode, then *Reload the whole map*** opens the whole map in that mode.

The small links at the end of the panel switch at once in the area you see. They open the editor view of Overpass Ultra, the arrows at the top right hide the text.

<details>
<summary><b>The modes as a table</b></summary>

| Mode | Sanitary | Food supply | Eating out | Attractions | |
|---|---|---|---|---|---|
| Balanced | 45 | 25 | 18 | 12 | the default |
| Motorhome | 50 | 25 | 17 | 8 | dump station and water lead |
| Family | 38 | 22 | 12 | 28 | playgrounds and pools count more |
| No car | 35 | 45 | 15 | 5 | groceries and a bakery on foot |

</details>

## <img src="assets/favicon.svg" width="26" alt=""> What it does not tell you

- **The score measures surroundings, not quality.** A quiet forest site with nothing around it scores near zero. That is correct for the question this map asks.
- **OpenStreetMap has gaps.** 63 % of the measured places carry no sanitary tag at all. A low score on thin data may just be thin data, so check what the card lists as not recorded.
- **The server is run by volunteers** of OpenStreetMap France, without any guarantee. See [docs/query.md](docs/query.md#server-choice).

> [!TIP]
> `TypeError: Failed to fetch` means the public Overpass server did not answer. Wait a few seconds and reload.

Missing something you know is there? [Add it to OpenStreetMap](https://www.openstreetmap.org/fixthemap), and every map gets better.

## <img src="assets/favicon.svg" width="26" alt=""> Make it yours

Open the [source in the editor](https://overpass-ultra.us/#run&m=11.00/56.0000/8.2000&query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra), change the numbers at the top of the `transform` block, press *Run*. Weights, distances, categories and card language all sit there. *Share* gives you a link to your own version.

```js
san: { max: 45, rings: [[150, 1.0], [350, 0.6], [600, 0.3]], ... }
```

Keep the four maxima adding to 100. The card prints them as fixed text, `npm run build` keeps card and pictures in step. More in [docs/tuning.md](docs/tuning.md).

<details>
<summary><b>For developers: files, checks, documentation</b></summary>

```
campsite-scoring.ultra   the public map, built, one file with everything
maps/                    the same for each scoring mode and language, built
index.html               start page: location, mode and language, then the map
src/base.ultra           rules, query, texts
src/build.mjs            look, card, scoring modes; writes the maps
src/graphics.mjs         distance picture, mode rings and buttons of this page
assets/                  tab icon, app icon, buttons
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
