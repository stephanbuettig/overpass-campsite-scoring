#!/usr/bin/env node
// Runs one or two versions of the map against live Overpass data, times them
// and compares the scores.
//
//   node tools/measure.mjs                                 timing, this version
//   node tools/measure.mjs --old before.ultra              timing and comparison
//   options: --new other.ultra  --runs 3  --regions ruegen,mueritz  --pause 4  --json out.json
//
// The versions take turns and swap the order every run, so both see the same server load and, within
// seconds, the same OSM data. One request at a time, with a pause: the public
// server answers HTTP 429 otherwise. A refused or broken request is repeated and is never
// part of a timing.

import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { execFileSync } from 'node:child_process';
import { load, places, key, MAP } from './load.mjs';

// south, west, north, east
export const REGIONS = {
  ruegen:   ['Baltic Sea, Ruegen',  '54.20,13.05,54.70,13.80'],
  mueritz:  ['Mueritz lakes',       '53.20,12.45,53.65,13.05'],
  garda:    ['Lake Garda',          '45.42,10.52,45.90,10.88'],
  denmark:  ['Denmark, whole country', '54.55,8.05,57.80,12.70'],
  dkwest:   ['Danish west coast',   '55.60,8.05,56.40,8.85'],
  zealand:  ['Zealand',             '55.15,11.05,56.05,12.65'],
  eifel:    ['Eifel',               '50.05,6.15,50.65,7.15'],
  bern:     ['Bernese Oberland',    '46.45,7.35,46.80,8.25'],
  provence: ['Provence coast',      '43.00,5.80,43.60,6.95'],
};

const { values: o } = parseArgs({ options: {
  old: { type: 'string' }, new: { type: 'string', default: MAP }, runs: { type: 'string', default: '3' }, pause: { type: 'string', default: '4' },
  regions: { type: 'string', default: 'ruegen,mueritz,garda,denmark' }, json: { type: 'string' },
} });

const versions = [];
if (o.old) versions.push(['old', await load(fs.readFileSync(o.old, 'utf8'))]);
versions.push(['new', await load(fs.readFileSync(o.new, 'utf8'))]);

const sleep = s => new Promise(r => setTimeout(r, s * 1000));
// curl instead of fetch: it honours the proxy settings of the environment and
// reports the transfer time without the parsing
async function ask(map, bbox) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    await sleep(+o.pause * attempt);
    let out;
    try { out = execFileSync('curl', ['-sS', '-m', '170', '--compressed', '-G', map.doc.server,
      '--data-urlencode', 'data=' + map.query.replaceAll('{{bbox}}', bbox).replace('{{lat}},{{lng}}', '0,0').replace('{{zoom}}', '10'),
      '-w', '\n%{http_code} %{time_total} %{size_download}'], { maxBuffer: 1 << 28, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); }
    catch (e) { console.error(`connection lost, attempt ${attempt}`); continue; }
    const cut = out.lastIndexOf('\n');
    const [code, time, size] = out.slice(cut + 1).split(' ').map(Number);
    // a timeout or a full memory arrives as HTTP 200 with a remark and half the data
    const data = code === 200 ? JSON.parse(out.slice(0, cut)) : null;
    if (data && !data.remark) return { data, time, size };
    console.error(`${data ? data.remark : 'HTTP ' + code}, attempt ${attempt}`);
  }
  throw new Error('server keeps refusing');
}
const quantile = (a, q) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : null;
const median = a => quantile([...a].sort((x, y) => x - y), 0.5);

const report = {};
for (const id of o.regions.split(',')) {
  const [name, bbox] = REGIONS[id];
  const row = report[id] = { name };
  const answers = {};
  for (const [v] of versions) row[v] = { times: [] };
  for (let i = 0; i < +o.runs; i++) for (const [v, map] of i % 2 ? [...versions].reverse() : versions) {
    const a = await ask(map, bbox);
    row[v].times.push(a.time); row[v].kB = Math.round(a.size / 1024); answers[v] = a.data;
  }
  const scored = {}, browser = {};
  for (let i = 0; i < 6; i++) for (const [v, map] of i % 2 ? [...versions].reverse() : versions) {
    const t0 = performance.now();
    map.score(answers[v]);
    if (i > 1) (browser[v] ||= []).push(performance.now() - t0);      // two rounds of warm up
  }
  for (const [v, map] of versions) {
    const ps = places(map.score(answers[v]));
    const s = ps.map(p => p.score).sort((a, b) => a - b);
    scored[v] = new Map(ps.map(p => [key(p), p]));
    Object.assign(row[v], { median_s: median(row[v].times), browser_ms: Math.round(median(browser[v])), places: s.length,
      p25: quantile(s, .25), median: quantile(s, .5), p75: quantile(s, .75), p90: quantile(s, .9), max: s.at(-1) });
    console.log(name.padEnd(24), v, `${row[v].median_s.toFixed(2)} s`, `(${row[v].times.map(t => t.toFixed(2)).join(' ')})`,
      `${row[v].kB} kB`, `browser ${row[v].browser_ms} ms`, `| ${s.length} places, p25 ${row[v].p25}, median ${row[v].median},`,
      `p75 ${row[v].p75}, p90 ${row[v].p90}, max ${row[v].max}`);
  }
  if (o.old) {
    const parts = p => ['san', 'ver', 'gas', 'att'].map(k => p['score_' + k]);
    row.changes = [...scored.new].filter(([k]) => scored.old.has(k)).map(([k, n]) => {
      const a = scored.old.get(k);
      return { place: k, name: n.name || '', old: a.score, new: n.score, diff: n.score - a.score, parts_old: parts(a), parts_new: parts(n) };
    }).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
    const d = row.changes.map(c => c.diff);
    console.log('  '.padEnd(24), `same ${d.filter(x => !x).length}, up ${d.filter(x => x > 0).length}, down ${d.filter(x => x < 0).length},`,
      `only old ${[...scored.old.keys()].filter(k => !scored.new.has(k)).length}, only new ${[...scored.new.keys()].filter(k => !scored.old.has(k)).length}`);
  }
}
if (o.json) fs.writeFileSync(o.json, JSON.stringify(report, null, 1));
