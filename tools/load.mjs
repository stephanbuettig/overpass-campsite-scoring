// Loads a .ultra file the way Overpass Ultra does: front matter from YAML, the
// transform as a data URL module, the card through LiquidJS. Shared by the
// checks, the tests and the measurement.

import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';
import osm2geojson from 'osm2geojson-ultra';
import { Liquid } from 'liquidjs';

export const MAP = path.join(import.meta.dirname, '..', 'campsite-scoring.ultra');

export function parse(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error('front matter not recognised');
  return { doc: yaml.load(m[1]), query: m[2].trim() };
}

export async function load(text = fs.readFileSync(MAP, 'utf8')) {
  const { doc, query } = parse(text);
  // btoa throws on anything beyond Latin-1, exactly like Ultra's worker
  const module = await import('data:text/javascript;base64,' + btoa(doc.transform));
  const engine = new Liquid();
  return {
    doc, query,
    // Raw Overpass JSON in, scored GeoJSON out
    score: response => module.default(osm2geojson(structuredClone(response))),
    // Ultra builds the card context from @type, @id and the remaining properties
    card: p => engine.parseAndRenderSync(doc.popupTemplate, {
      type: p['@type'], id: p['@id'],
      tags: Object.fromEntries(Object.entries(p).filter(([k]) => !k.startsWith('@'))),
    }),
  };
}

export const places = out => out.features.map(f => f.properties).filter(p => p.score != null);
export const key = p => `${p['@type']}/${p['@id']}`;
