#!/usr/bin/env node
// Prints the links that open the map in Overpass Ultra.
//
//   node tools/make-link.mjs                     map and editor, start view of the README
//   node tools/make-link.mjs 12.5 47.8 12.1      different start view
//   node tools/make-link.mjs --inline            the whole file inside the link
//
// The normal link names the file on the main branch. Ultra fetches it, so the
// link stays short and always shows the current version. An inline link works
// without the repository, for a version of your own. It has more than 30 000
// characters, and GitHub drops links beyond about 32 000.

import fs from 'node:fs';
import path from 'node:path';
import lz from 'lz-string';

const args = process.argv.slice(2);
const [zoom = '11.00', lat = '56.0000', lon = '8.2000'] = args.filter(a => a !== '--inline');
const FILE = 'https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra';

let source = `query=url:${FILE}`;
if (args.includes('--inline')) {
  const doc = fs.readFileSync(path.join(import.meta.dirname, '..', 'campsite-scoring.ultra'), 'utf8');
  source = 'q=' + lz.compressToEncodedURIComponent(doc);
}
const view = `m=${zoom}/${lat}/${lon}`;
console.log('map   :', `https://overpass-ultra.us/#run&map&${view}&${source}`);
console.log('editor:', `https://overpass-ultra.us/#run&${view}&${source}`);
