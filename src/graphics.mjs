// Pictures of the README that show the rules. Drawn from src/base.ultra, so a
// changed weight or distance changes the picture with the next `npm run build`.
const FONT = `font-family="system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"`;
const NAMES = { san: ['Sanitary', 'toilet, shower, water'], ver: ['Food supply', 'groceries, bakery'], gas: ['Eating out', 'the three nearest'], att: ['Attractions', 'three different kinds'] };

export function rules(base) {
  return Object.keys(NAMES).map(k => {
    const m = base.match(new RegExp(`^ {4}${k}: \\{ max: (\\d+), rings: (\\[\\[.*?\\]\\])`, 'm'));
    if (!m) throw Error('no rule for ' + k);
    return { k, max: +m[1], rings: JSON.parse(m[2]) };
  });
}

export function distances(base, colours) {
  const R = rules(base), far = Math.max(...R.flatMap(r => r.rings.map(x => x[0]))), total = R.reduce((s, r) => s + r.max, 0);
  const cx = 330, cy = 325, scale = 268 / far, n = x => +x.toFixed(1);
  const at = (a, r) => [n(cx + r * Math.sin(a)), n(cy - r * Math.cos(a))].join(' ');
  let a = 0;
  const sectors = R.map(({ k, max, rings }) => {
    const from = a, to = a += 2 * Math.PI * max / total, big = to - from > Math.PI ? 1 : 0;
    return rings.toReversed().map(([d, f]) => `<path d="M${cx} ${cy}L${at(from, d * scale)}A${n(d * scale)} ${n(d * scale)} 0 ${big} 1 ${at(to, d * scale)}Z" fill="#fff"/><path d="M${cx} ${cy}L${at(from, d * scale)}A${n(d * scale)} ${n(d * scale)} 0 ${big} 1 ${at(to, d * scale)}Z" fill="${colours[k]}" fill-opacity="${f}" stroke="#fff" stroke-width="3"/>`).join('');
  }).join('\n');
  const marks = [far / 2, far].map(d => `<circle cx="${cx}" cy="${cy}" r="${n(d * scale)}" fill="none" stroke="#43555f" stroke-opacity=".55" stroke-dasharray="3 6"/>`).join('')
    + [far / 2, far].map(d => `<rect x="${cx - 41}" y="${n(cy + d * scale - 14)}" width="82" height="28" rx="14" fill="#fff" stroke="#d3dde1"/><text x="${cx}" y="${n(cy + d * scale + 6)}" text-anchor="middle" font-size="17" font-weight="600">${d} m</text>`).join('');
  const percent = f => f === 1 ? 'full' : Math.round(f * 100) + ' %';
  const rows = R.map(({ k, max, rings }, i) => {
    const y = 118 + i * 130;
    return `<rect x="668" y="${y - 36}" width="10" height="98" rx="5" fill="${colours[k]}"/><text x="698" y="${y - 10}" font-size="27" font-weight="700">${NAMES[k][0]}</text><text x="698" y="${y + 15}" font-size="17" fill="#43555f">${NAMES[k][1]}</text><text x="1140" y="${y - 6}" text-anchor="end" font-size="34" font-weight="700">${max}<tspan font-size="17" font-weight="400" fill="#43555f"> points</tspan></text>`
      + rings.map(([d, f], j) => `<rect x="${698 + j * 150}" y="${y + 28}" width="142" height="34" rx="8" fill="${colours[k]}" fill-opacity="${n(f * 0.55)}"/><text x="${698 + j * 150 + 71}" y="${y + 51}" text-anchor="middle" font-size="16.5"><tspan font-weight="700">${d} m</tspan> ${percent(f)}</text>`).join('');
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 650" ${FONT} fill="#17262e">
<rect width="1200" height="650" rx="22" fill="#eef3f4"/>
<circle cx="${cx}" cy="${cy}" r="${n(far * scale + 10)}" fill="#fff"/>
${sectors}
${marks}
<circle cx="${cx}" cy="${cy}" r="21" fill="#2A6675" stroke="#fff" stroke-width="4"/><path d="M${cx} ${cy - 11}l11 18h-22z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M${cx} ${cy - 2}l5 11h-10z" fill="#2A6675"/>
${rows}
</svg>
`;
}

// The four scoring modes as rings, each arc as long as its weight.
export function modes(P, colours, says) {
  const keys = Object.keys(colours), C = 2 * Math.PI * 62, n = x => +x.toFixed(1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 330" ${FONT} fill="#17262e">
<rect width="1200" height="330" rx="22" fill="#eef3f4"/>
${Object.entries(P).map(([id, p], i) => {
    const x = 150 + i * 300, y = 118; let o = 0;
    const arcs = p.max.map((m, j) => { const L = C * m / 100, s = `<circle cx="${x}" cy="${y}" r="62" stroke="${colours[keys[j]]}" stroke-dasharray="${n(L - 4)} ${n(C)}" stroke-dashoffset="${n(-o)}"/>`; o += L; return s; }).join('');
    let sum = 0;
    const numbers = p.max.map(m => { const a = 2 * Math.PI * (sum + m / 2) / 100; sum += m; return `<text x="${n(x + 92 * Math.sin(a))}" y="${n(y - 92 * Math.cos(a) + 6)}" text-anchor="middle" font-size="17" font-weight="600">${m}</text>`; }).join('');
    return `<circle cx="${x}" cy="${y}" r="78" fill="#fff"/><g fill="none" stroke-width="22" transform="rotate(-90 ${x} ${y})">${arcs}</g>${numbers}<text x="${x}" y="262" text-anchor="middle" font-size="24" font-weight="700">${p.n[1]}</text><text x="${x}" y="289" text-anchor="middle" font-size="16.5" fill="#43555f">${says[id]}</text>`;
  }).join('\n')}
</svg>
`;
}

// Buttons of the README. Own files instead of a badge service.
export function button(text, { width, dark, height = 44, size = 17 }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" ${FONT}><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="11" fill="${dark ? '#2A6675' : '#eef3f4'}" stroke="${dark ? '#2A6675' : '#b9c9ce'}" stroke-width="1.5"/><text x="${width / 2}" y="${height / 2 + size * 0.35}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${dark ? '#fff' : '#17262e'}">${text}</text></svg>\n`;
}
export const BUTTONS = {
  open: ['Open the map', { width: 176, dark: true }], ...Object.fromEntries([['de', 'Deutsch', 96], ['fr', 'Français', 100], ['es', 'Español', 98], ['it', 'Italiano', 96]].map(([l, t, width]) => [l, [t, { width, size: 15.5 }]])),
};
