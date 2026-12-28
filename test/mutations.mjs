#!/usr/bin/env node
// A mutation changes src/base.ultra and builds the map from it. If its text is
// only in the built map, it changes that.
//
// Counter check: takes every fix of v3.1 out of the map again, one at a time,
// and expects the tests of that number to fail. A test that still passes
// without its fix proves nothing.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { BASE, MAIN, build } from '../src/build.mjs';

const source = fs.readFileSync(BASE, 'utf8'), built = build(source, MAIN)[MAIN];
const MUTATIONS = [
  [1, 'global bbox again', s => s.replace('[timeout:120];', '[timeout:120][bbox:{{bbox}}];').replaceAll(']({{bbox}})', ']')],
  [1, 'places beyond the view come back', s => s.replace('(.near; - .other;)', '(.near; - .camps;)')],
  [1, 'surroundings without tags', s => s.replace('.poi out tags center;', '.poi out ids center;')],
  [2, 'distance to the corners only', s => s.replace('Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len))', 'Math.round(Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)))')],
  [2, 'inside is not zero', s => s.replace('if (contains(g, pt)) return 0;', '')],
  [3, 'the best three hits fill sanitary', s => s.replace(/slots: \[\n\s+\{ share: 1 \/ 3, use: \{ toilets[\s\S]*?\n {4}\] \}/, 'best: 3 }')],
  // the mode "no car" borrows the lists of food supply, so they stay and are ignored
  [3, 'the best three hits fill food supply', s => s.replace('if (cat.slots) {', 'if (cat.slots && !cat.slots[0].use.supermarket) {').replace('hits.sort(function (a, b) { return b.f - a.f; })', 'cat.best = cat.best || 3; $&')],
  [3, 'attractions of one kind add up', s => s.replace(', distinct: true }', ' }')],
  [3, 'adult_gaming_centre is back', s => s.replaceAll('|amusement_arcade|', '|amusement_arcade|adult_gaming_centre|').replace("'bowling_alley horse_riding'", "'bowling_alley horse_riding adult_gaming_centre'")],
  [4, 'any value counts as present', s => s.replaceAll(/tags\.a_(\w+) == "yes"/g, 'tags.a_$1')],
  [5, 'contact:* is ignored', s => s.replace("if (!p[k] && p['contact:' + k])", 'if (false)')],
  [6, 'everything becomes a node', s => s.replace("'@type': p['@type']", "'@type': 'node'")],
  [7, 'customers count everywhere', s => s.replace("if (q.acc === 'customers' && !onSite) return;", '')],
  [7, 'private counts', s => s.replace("if (q.acc === 'private') return;", '')],
  [8, 'restrictions are not recognised', s => s.replaceAll(/p\.r_(\w+) = /g, 'p.x_$1 = ')],
  [8, 'motorhome is not evaluated', s => s.replace('answer(p.motorhome)', "''")],
  [8, 'duplicates lose their tags', s => s.replace('adopt(found.properties, c.properties);', '')],
  [8, 'a corner restricts the whole site', s => s.replaceAll('if (part && ', 'if (false && ')],
  [9, 'unknown counts as no', s => s.replace("undefined|planned|proposed|yno|\\?)$/.test(v)) return '';", "undefined|planned|proposed|yno|\\?)$/.test(v)) return 'no';")],
  [10, 'the address ends in a slash again', s => s.replace(/^(server: .*\/)interpreter$/m, '$1')],
  [9, 'no data line', s => s.replace('{{T_open}}: {{offen', '{{offen')],
];

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mutation-'));
let bad = 0;
for (const [n, what, change] of MUTATIONS) {
  const base = change(source);
  const mutated = base === source ? change(built) : build(base, MAIN)[MAIN];
  let result = 'NOT APPLIED, the source no longer matches';
  if (mutated !== built) {
    const file = path.join(dir, 'map.ultra');
    fs.writeFileSync(file, mutated);
    const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', `--test-name-pattern=^${n} `, path.join(import.meta.dirname, 'map.test.mjs')],
      { env: { ...process.env, ULTRA_FILE: file, NODE_TEST_CONTEXT: undefined }, encoding: 'utf8' });
    const failed = +(run.stdout.match(/^# fail (\d+)/m)?.[1] ?? 0), passed = +(run.stdout.match(/^# pass (\d+)/m)?.[1] ?? 0);
    // the map must still load, otherwise the failure says nothing about the rule
    result = failed ? `noticed, ${failed} of ${passed + failed} fail` : 'SURVIVED';
    if (failed && !/ERR_ASSERTION/.test(run.stdout)) result = 'BROKEN, no assertion failed';
  }
  if (!result.startsWith('noticed')) bad++;
  console.log(`${n}  ${what.padEnd(44)} ${result}`);
}
fs.rmSync(dir, { recursive: true });
console.log(bad ? `${bad} mutation(s) not caught` : `all ${MUTATIONS.length} caught`);
process.exit(bad ? 1 : 0);
