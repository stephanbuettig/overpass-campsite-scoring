// Builds the test page into karte/. MapLibre stays in its own files, because
// it looks for its worker next to itself.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
const here = import.meta.dirname, root = path.join(here, '../..'), out = process.argv[2] || path.join(root, 'karte');
fs.mkdirSync(path.join(out, 'sprites'), { recursive: true });
for (const f of ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css']) {
  const text = fs.readFileSync(path.join(root, 'node_modules/maplibre-gl/dist', f), 'utf8');
  fs.writeFileSync(path.join(out, f), text.replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n'));
}
fs.copyFileSync(path.join(root, 'node_modules/maplibre-gl/LICENSE.txt'), path.join(out, 'maplibre-gl.LICENSE.txt'));
for (const f of fs.readdirSync(path.join(here, 'sprites'))) fs.copyFileSync(path.join(here, 'sprites', f), path.join(out, 'sprites', f));
fs.copyFileSync(path.join(here, 'index.html'), path.join(out, 'index.html'));
// The converter also reads XML. Overpass answers in JSON here, so that part stays out.
const noXml = { name: 'no-xml', setup(b) {
  b.onResolve({ filter: /^txml$/ }, () => ({ path: 'txml', namespace: 'none' }));
  b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'export const parse = () => { throw Error("XML is not supported"); };' }));
} };
await build({ entryPoints: [path.join(here, 'app.mjs')], outfile: path.join(out, 'app.js'), bundle: true, minify: true, format: 'esm', target: 'es2022', external: ['maplibre-gl'], plugins: [noXml], legalComments: 'eof', logLevel: 'warning' });
