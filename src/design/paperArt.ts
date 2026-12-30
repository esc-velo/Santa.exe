/* Ported from the approved Phase 2 storyboard. Stable ids keep saved gifts drawable. */
// @ts-nocheck

const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
function shade(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return '#' + [n >> 16, (n >> 8) & 255, n & 255]
    .map((v) => Math.round(a < 0 ? v * (1 + a) : v + (255 - v) * a).toString(16).padStart(2, '0')).join('');
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- small parts ---------- */
const at = (x, y, r, s, inner) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${inner}</g>`;
const HOLLY = 'M0 0Q5-3 6-8Q10-5 14-9Q16-5 23-6Q20 0 23 5Q16 4 14 8Q10 4 6 7Q5 3 0 0Z';
const holly = (c = '#1f4a38', b = '#8a2a32') =>
  `<path d="${HOLLY}" fill="${c}" transform="rotate(-28)"/><path d="${HOLLY}" fill="${shade(c, .14)}" transform="rotate(-150)"/>
   <circle cx="-1" cy="2" r="3.4" fill="${b}"/><circle cx="5" cy="4" r="3.4" fill="${shade(b, .12)}"/><circle cx="1" cy="7.5" r="3.4" fill="${b}"/>`;
const fir = (c) => `<path d="M0-26L9-11H5L14 3H8L18 18H-18L-8 3H-14L-5-11H-9Z" fill="${c}"/><rect x="-2.5" y="18" width="5" height="7" fill="${shade(c, -.3)}"/>`;
const star4 = (c) => `<path d="M0-7Q1-1 7 0Q1 1 0 7Q-1 1-7 0Q-1-1 0-7Z" fill="${c}"/>`;
const flake = (c) => `<g stroke="${c}" stroke-width="1.5" stroke-linecap="round" fill="none">${[0, 60, 120].map((r) => `<path transform="rotate(${r})" d="M0-10V10M-3-7L0-4L3-7M-3 7L0 4L3 7"/>`).join('')}</g>`;
const heart = (c) => `<path d="M0 9C-14-1-10-11-4.500-11C-1.500-11 0-8.500 0-7C0-8.500 1.500-11 4.500-11C10-11 14-1 0 9Z" fill="${c}"/>`;
const robin = () => `<path d="M-19 3L-34 9L-31 13L-15 10Z" fill="#6b4a32"/><ellipse cx="-3" cy="2" rx="17" ry="14" fill="#7c573b"/>
  <circle cx="10" cy="-9" r="10" fill="#7c573b"/><path d="M8-14C16-14 21-8 19 0C17 11 6 17-3 14C2 6 2-6 8-14Z" fill="#b5392f"/>
  <path d="M-3 15C4 17 13 11 15 4C12 9 4 12-3 15Z" fill="#f4ead8"/><path d="M-16-2C-8-8 2-4 2 4C-4 9-12 8-19 5Z" fill="#5a3d29"/>
  <path d="M19-10L26-7L19-5Z" fill="#d9a441"/><circle cx="13" cy="-11" r="1.700" fill="#1d1510"/><path d="M-3 15V22M4 15V22" stroke="#5a3d29" stroke-width="1.600"/>`;
const ginger = () => `<g stroke="#8a5528" stroke-linecap="round"><path d="M-11-2H11" stroke-width="9"/><path d="M0-4V6" stroke-width="13"/><path d="M-3 6L-7 17M3 6L7 17" stroke-width="9"/></g>
  <circle cy="-14" r="8.500" fill="#8a5528"/><g fill="#fbf1df"><circle cx="-3" cy="-15" r="1.200"/><circle cx="3" cy="-15" r="1.200"/><circle cy="-2" r="1.400"/><circle cy="3" r="1.400"/></g>
  <path d="M-3-11.500Q0-9 3-11.500M-13-5V1M13-5V1M-10 14L-4 16M10 14L4 16" stroke="#fbf1df" stroke-width="1.300" fill="none"/>`;
const leaf = (x, y, r, l, c) => `<path transform="translate(${x} ${y}) rotate(${r})" d="M0 0C${l * .25}-${l * .28} ${l * .75}-${l * .24} ${l} 0C${l * .75} ${l * .24} ${l * .25} ${l * .28} 0 0Z" fill="${c}"/>`;
const flower = (x, y, r, c, mid = '#d9a441', n = 6) => `<g transform="translate(${x} ${y})">${Array.from({ length: n }, (_, i) =>
  `<ellipse cy="${-r * .62}" rx="${r * .34}" ry="${r * .52}" fill="${i % 2 ? c : shade(c, .13)}" transform="rotate(${(360 / n) * i})"/>`).join('')}<circle r="${r * .27}" fill="${mid}"/></g>`;
const snow = (seed, n, x0, y0, w, h, c = '#fbf6ec') => Array.from({ length: n }, (_, i) =>
  `<circle cx="${(x0 + hash(seed + i) * w).toFixed(1)}" cy="${(y0 + hash(seed + i + 90) * h).toFixed(1)}" r="${(1 + hash(seed + i + 40) * 2.4).toFixed(1)}" fill="${c}"/>`).join('');

/* ---------- 12 wrapping papers ---------- */
const PAPERS = [
  { id: 'holly', name: 'Holly sprig', group: 'Illustrated', bg: '#f4ead8', w: 78, h: 78, t: at(22, 24, 8, 1, holly()) + at(60, 62, -42, 1, holly()) + `<circle cx="60" cy="16" r="1.800" fill="#b08a3e"/><circle cx="20" cy="60" r="1.800" fill="#b08a3e"/>` },
  { id: 'forest', name: 'Fir forest', group: 'Illustrated', bg: '#1f4a38', w: 88, h: 92, t: at(22, 30, 0, .95, fir('#3a7459')) + at(66, 76, 0, .95, fir('#3a7459')) + at(66, 24, 0, .6, fir('#e9dcc0')) + at(22, 74, 0, .6, fir('#e9dcc0')) + snow(3, 9, 0, 0, 88, 92, '#cfe0d2') },
  { id: 'robin', name: 'Robins', group: 'Illustrated', bg: '#eadcc3', w: 112, h: 96, t: at(34, 30, 0, .82, robin()) + `<g transform="translate(86 74) scale(-.820 .820)">${robin()}</g>` + at(88, 22, 0, .6, holly()) + at(26, 78, 20, .6, holly()) },
  { id: 'ginger', name: 'Gingerbread', group: 'Illustrated', bg: '#8a2a32', w: 84, h: 88, t: at(22, 26, -12, .95, ginger()) + at(64, 68, 12, .95, ginger()) + at(64, 20, 0, .7, star4('#f4ead8')) + at(20, 68, 0, .7, star4('#f4ead8')) },
  { id: 'stripe', name: 'Candy stripe', group: 'Patterns', bg: '#f8efdf', w: 34, h: 34, t: `<path d="M5 0H18V34H5Z" fill="#a52a33"/><path d="M24 0H26.500V34H24Z" fill="#a52a33"/>` },
  { id: 'gingham', name: 'Green gingham', group: 'Patterns', bg: '#f8f1e3', w: 32, h: 32, t: `<path d="M0 0H16V32H0Z" fill="#1f4a38" opacity=".550"/><path d="M0 0H32V16H0Z" fill="#1f4a38" opacity=".550"/>` },
  { id: 'tartan', name: 'Tartan', group: 'Patterns', bg: '#8a2a32', w: 72, h: 72, t: `<g fill="#17382b" opacity=".620"><path d="M8 0H30V72H8Z"/><path d="M0 8H72V30H0Z"/></g><g fill="#e6c987" opacity=".850"><path d="M51 0H53V72H51Z"/><path d="M0 51H72V53H0Z"/></g><g fill="#f6eddc" opacity=".550"><path d="M18 0H19.500V72H18Z"/><path d="M0 18H72V19.500H0Z"/></g>` },
  { id: 'stars', name: 'Gold stars', group: 'Minimal', bg: '#6b1c27', w: 56, h: 56, t: at(14, 14, 0, .85, star4('#dcb45f')) + at(42, 42, 0, .55, star4('#dcb45f')) + `<circle cx="42" cy="13" r="1.200" fill="#dcb45f"/><circle cx="14" cy="42" r="1.200" fill="#dcb45f"/>` },
  { id: 'snow', name: 'First snow', group: 'Minimal', bg: '#c3d0c4', w: 76, h: 76, t: at(20, 22, 0, .95, flake('#fffdf8')) + at(58, 58, 20, .7, flake('#fffdf8')) + snow(17, 7, 4, 4, 68, 68, '#fffdf8') },
  { id: 'evergreen', name: 'Evergreen', group: 'Minimal', bg: '#24523f', w: 40, h: 40, t: `<path d="M0 0H40V40H0Z" fill="#24523f"/>` },
  { id: 'kraft', name: 'Brown kraft', group: 'Textured', bg: '#c39c6b', w: 120, h: 120, t: Array.from({ length: 46 }, (_, i) => `<path d="M${(hash(i) * 116).toFixed(0)} ${(hash(i + 60) * 118).toFixed(0)}l${(3 + hash(i + 9) * 9).toFixed(1)} ${(hash(i + 31) * 5 - 2.5).toFixed(1)}" stroke="${i % 3 ? '#a87f4f' : '#dcbb8e'}" stroke-width=".900"/>`).join('') },
  { id: 'linen', name: 'Ivory linen', group: 'Textured', bg: '#ece1cc', w: 8, h: 8, t: `<path d="M0 1H8M0 5H8" stroke="#cdbd9f" stroke-width=".900"/><path d="M2 0V8M6 0V8" stroke="#fbf5e8" stroke-width=".900"/>` },
];
const PAPER = Object.fromEntries(PAPERS.map((p) => [p.id, p]));

const RIBBONS = [
  { id: 'burgundy', name: 'Burgundy', c: '#7f2130' }, { id: 'red', name: 'Christmas red', c: '#b5262e' },
  { id: 'forest', name: 'Forest green', c: '#22513d' }, { id: 'cream', name: 'Cream', c: '#eadbbd' },
  { id: 'gold', name: 'Gold', c: '#bf9340' }, { id: 'rose', name: 'Dusty rose', c: '#cf9791' },
  { id: 'midnight', name: 'Midnight', c: '#2c3b52' }, { id: 'cocoa', name: 'Cocoa', c: '#6a4630' },
];
const RIBBON = Object.fromEntries(RIBBONS.map((r) => [r.id, r]));

/* one shared <defs> block, referenced by every gift on the page */
let GRAIN = '';
function installDefs() {
  const c = document.createElement('canvas'); c.width = c.height = 180;
  const g = c.getContext('2d'); const im = g.createImageData(180, 180);
  for (let i = 0; i < im.data.length; i += 4) { const v = Math.random(); im.data[i] = 70; im.data[i + 1] = 50; im.data[i + 2] = 30; im.data[i + 3] = v > .55 ? (v - .55) * 62 : 0; }
  g.putImageData(im, 0, 0); GRAIN = c.toDataURL(); for (let i = 3; i < im.data.length; i += 4) im.data[i] *= .42; g.putImageData(im, 0, 0);
  document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`);
  const stops = (hex, list) => list.map(([o, a]) => `<stop offset="${o}" stop-color="${shade(hex, a)}"/>`).join('');
  const satin = [[0, -.34], [.16, -.05], [.34, .3], [.46, .1], [.66, -.12], [.84, .14], [1, -.36]];
  const el = document.createElement('div');
  el.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  el.innerHTML = `<svg width="0" height="0" aria-hidden="true"><defs>
    ${PAPERS.map((p) => `<pattern id="p-${p.id}" width="${p.w}" height="${p.h}" patternUnits="userSpaceOnUse"><rect width="${p.w}" height="${p.h}" fill="${p.bg}"/>${p.t}</pattern>`).join('')}
    ${RIBBONS.map((r) => `<linearGradient id="rv-${r.id}" x1="0" x2="1" y1="0" y2="0">${stops(r.c, satin)}</linearGradient>
      <linearGradient id="rh-${r.id}" x1="0" x2="0" y1="0" y2="1">${stops(r.c, satin)}</linearGradient>
      <linearGradient id="rl-${r.id}" x1="0" x2=".5" y1="0" y2="1">${stops(r.c, [[0, .08], [.22, .4], [.42, .04], [.72, -.24], [1, -.4]])}</linearGradient>
      <linearGradient id="ri-${r.id}" x1="0" x2="1" y1="0" y2=".4">${stops(r.c, [[0, -.24], [.5, -.46], [1, -.64]])}</linearGradient>`).join('')}
    <pattern id="grain" width="180" height="180" patternUnits="userSpaceOnUse"><image href="${GRAIN}" width="180" height="180"/></pattern>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".300"/><stop offset=".350" stop-color="#fff" stop-opacity=".020"/><stop offset=".700" stop-color="#2a1a10" stop-opacity=".030"/><stop offset="1" stop-color="#2a1a10" stop-opacity=".240"/></linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6c987"/><stop offset=".500" stop-color="#b08a3e"/><stop offset="1" stop-color="#8c6a29"/></linearGradient>
    <filter id="rag" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="13" xChannelSelector="R" yChannelSelector="G"/></filter>
    <filter id="rag2" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".16" numOctaves="3" seed="9"/><feDisplacementMap in="SourceGraphic" scale="11" xChannelSelector="R" yChannelSelector="G"/></filter>
  </defs></svg>`;
  document.body.prepend(el);
}

/* ---------- ribbon ---------- */
const LOOP = 'M-6-7C-34-54-104-74-122-38C-134-8-70 20-6 9C-10 4-10-2-6-7Z';
const LOOPIN = 'M-26-6C-52-36-98-50-107-31C-112-12-66 3-26 3C-30 0-30-3-26-6Z';
const TAIL = 'M-9 6C-16 44-52 78-66 132L-45 124L-31 140C-24 92 4 58 8 10Z';
function bow(id) {
  const c = RIBBON[id].c; const hi = shade(c, .5); const lo = shade(c, -.45);
  const loop = `<path d="${LOOPIN}" fill="url(#ri-${id})"/><path fill-rule="evenodd" d="${LOOP}${LOOPIN}" fill="url(#rl-${id})"/>
    <path d="M-16-14C-44-52-94-66-114-40" stroke="${hi}" stroke-width="4" opacity=".550" fill="none" stroke-linecap="round"/>
    <path d="M-10-3C-22-6-30-14-40-26M-10 3C-26 6-44 9-62 7" stroke="${lo}" stroke-width="1.600" opacity=".600" fill="none" stroke-linecap="round"/>`;
  const tail = `<path d="${TAIL}" fill="url(#rl-${id})"/><path d="M-2 14C-10 52-38 84-50 122" stroke="${hi}" stroke-width="3" opacity=".450" fill="none" stroke-linecap="round"/><path d="M3 14C-2 50-26 82-38 124" stroke="${lo}" stroke-width="2" opacity=".400" fill="none"/>`;
  return `<g class="bow"><g class="tail tl">${tail}</g><g class="tail tr"><g transform="scale(-1 1)">${tail}</g></g>
    <g class="loop ll">${loop}</g><g class="loop lr"><g transform="scale(-1 1)">${loop}</g></g>
    <g class="knot"><path d="M-17-15C-7-21 7-21 17-15C22-4 22 7 16 16C6 21-6 21-16 16C-22 7-22-4-17-15Z" fill="url(#rh-${id})"/>
    <path d="M-8-17C-11-6-11 6-7 18M7-17C10-6 10 6 6 18" stroke="${lo}" stroke-width="1.500" opacity=".550" fill="none"/></g></g>`;
}
function twineBow(id) {
  const c = RIBBON[id].c;
  const s = (d, w = 4) => `<path d="${d}" stroke="${shade(c, -.25)}" stroke-width="${w}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${shade(c, .35)}" stroke-width="${w - 1.4}" stroke-dasharray="3 3.500" fill="none"/>`;
  return `<g class="bow"><g class="tail tl">${s('M0 0C-8 34-34 52-38 92')}</g><g class="tail tr">${s('M0 0C10 32 26 60 44 84')}</g>
    <g class="loop ll">${s('M0 0C-24-42-78-44-76-14C-74 8-28 10 0 0')}</g><g class="loop lr">${s('M0 0C24-42 78-44 76-14C74 8 28 10 0 0')}</g>
    <g class="knot">${s('M-6-6C0-10 8-4 6 4C2 10-8 8-6-6', 5)}</g></g>`;
}

/* ---------- the parcel. viewBox 380 x 470, paper face 320 x 400 at (20,30) ---------- */
const FACE = { x: 20, y: 30, w: 320, h: 400, cx: 180, cy: 178 };
const TAPE = `<g opacity=".780"><path d="M4 74L68 26L82 44L18 92Z" fill="#e6c987"/><path d="M14 72L62 36M20 82L70 45" stroke="#fff6df" stroke-width="2" stroke-dasharray="2 5"/><path d="M288 420L340 374L354 390L302 436Z" fill="#e6c987"/><path d="M296 418L338 381M302 427L346 388" stroke="#fff6df" stroke-width="2" stroke-dasharray="2 5"/></g>`;
const extras = (d) => { const p = PAPER[d.paper]; const F = FACE; return (!d.tape ? '' : TAPE) + (!d.words ? '' : `<text x="${F.cx}" y="398" text-anchor="middle" font-family="Caveat" font-weight="600" font-size="32" fill="${lum(p.bg) > .5 ? '#2a211a' : '#fbf4e4'}">${esc(d.words)}</text>`); };
function gift(d, o = {}) {
  const F = FACE; const id = d.color; const p = PAPER[d.paper]; const dark = edge(p.bg);
  let bands = ''; let knot = '';
  const cast = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#1d120a" opacity=".160"/>`;
  if (d.ribbon === 'bow') {
    bands = `<g class="bh">${cast(F.x, F.cy - 13, F.w, 34)}<rect x="${F.x}" y="${F.cy - 16}" width="${F.w}" height="32" fill="url(#rh-${id})"/></g>
      <g class="bv">${cast(F.cx - 13, F.y, 34, F.h)}<rect x="${F.cx - 16}" y="${F.y}" width="32" height="${F.h}" fill="url(#rv-${id})"/></g>`;
    knot = `<g transform="translate(${F.cx + 4} ${F.cy + 7})" class="cast" style="filter:blur(4px)"><path d="${LOOP}" fill="#1d120a"/><path d="${LOOP}" fill="#1d120a" transform="scale(-1 1)"/></g><g transform="translate(${F.cx} ${F.cy})">${bow(id)}</g>`;
  } else if (d.ribbon === 'band') {
    bands = `<g class="bh">${cast(F.x, F.cy - 25, F.w, 62)}<rect x="${F.x}" y="${F.cy - 30}" width="${F.w}" height="60" fill="url(#rh-${id})"/>
      <path d="M${F.x} ${F.cy - 23}H${F.x + F.w}M${F.x} ${F.cy + 23}H${F.x + F.w}" stroke="${shade(RIBBON[id].c, .45)}" stroke-width="1.200" stroke-dasharray="5 3" opacity=".700"/></g>`;
  } else if (d.ribbon === 'twine') {
    const c = RIBBON[id].c;
    const l = (path) => `<path d="${path}" stroke="#1d120a" stroke-width="4" opacity=".150" transform="translate(2 3)"/><path d="${path}" stroke="${shade(c, -.25)}" stroke-width="4"/><path d="${path}" stroke="${shade(c, .35)}" stroke-width="2.600" stroke-dasharray="3 3.500"/>`;
    bands = `<g class="bh">${l(`M${F.x} ${F.cy - 4}H${F.x + F.w}`)}${l(`M${F.x} ${F.cy + 4}H${F.x + F.w}`)}</g><g class="bv">${l(`M${F.cx - 4} ${F.y}V${F.y + F.h}`)}${l(`M${F.cx + 4} ${F.y}V${F.y + F.h}`)}</g>`;
    knot = `<g transform="translate(${F.cx} ${F.cy})">${twineBow(id)}</g>`;
  }
  const tag = d.tag === false ? '' : `<g class="tag"><path d="M${F.cx + 4} ${F.cy + 8}C${F.cx + 30} ${F.cy + 40} ${F.cx + 44} ${F.cy + 52} ${F.cx + 62} ${F.cy + 74}" stroke="#7a6248" stroke-width="1.800" fill="none"/>
    <g transform="translate(${F.cx + 58} ${F.cy + 62}) rotate(9)"><path d="M3 5L18-6H78L93 5V112H3Z" fill="#1d120a" opacity=".180" transform="translate(3 5)"/>
    <path d="M3 5L18-6H78L93 5V112H3Z" fill="#fbf4e4"/><path d="M8 8L20-1H76L88 8V107H8Z" fill="none" stroke="#b08a3e" stroke-width=".900"/>
    <circle cx="48" cy="9" r="5.500" fill="#cbb58c"/><circle cx="48" cy="9" r="3" fill="#7a6248"/>
    <text x="48" y="50" text-anchor="middle" font-family="Caveat" font-weight="600" font-size="${d.to.length > 11 ? 16 : 22}" fill="#2a211a">${esc(d.to)}</text>
    <text x="48" y="82" text-anchor="middle" font-family="Caveat" font-weight="600" font-size="${d.from.length > 11 ? 16 : 22}" fill="#8a2a32">${esc(d.from)}</text></g></g>`;
  return `<svg class="gift ${o.cls || ''}" viewBox="0 0 380 470" role="img" aria-label="Gift wrapped in ${p.name} paper">
    <path d="M340 30L353 42V443L340 430Z" fill="${dark}"/><path d="M20 430H340L353 443H33Z" fill="${shade(edge(p.bg), -.18)}"/>
    <g class="face"><rect x="20" y="30" width="320" height="400" fill="url(#p-${p.id})"/><rect x="20" y="30" width="320" height="400" fill="url(#grain)" opacity=".600"/>
    <rect x="20" y="30" width="320" height="400" fill="url(#sheen)"/>
    <path d="M20 31H340M21 30V430" stroke="#fff" stroke-width="1.500" opacity=".450"/><path d="M20 66L56 30M340 392L304 430M286 30L340 78" stroke="#1d120a" stroke-width="1" opacity=".110"/><path d="M20 68L58 30M340 394L306 430M284 30L340 80" stroke="#fff" stroke-width="1" opacity=".220"/></g>
    ${extras(d)}<g class="ribbon">${bands}${knot}</g>${tag}</svg>`;
}
const edge = (hex) => (lum(hex) > .6 ? '#b29a78' : shade(hex, -.38));
function lum(hex) { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) / 255; }

/* ---------- card covers. viewBox 300 x 400 ---------- */
const scallop = (cx, y, w, h, c) => { const n = 5; const s = (w * 2) / n; let d = `M${cx} ${y - h}L${cx + w} ${y}`; for (let i = 0; i < n; i++) d += `q${-s / 2} 15 ${-s} 0`; return `<path d="${d}Z" fill="${c}"/>`; };
const candle = (x, y, h, c, f = '#e6b84f') => `<rect x="${x - 6}" y="${y - h}" width="12" height="${h}" fill="${c}"/>${Array.from({ length: Math.floor(h / 16) }, (_, i) => `<path d="M${x - 6} ${y - 8 - i * 16}l12-7v5l-12 7z" fill="#fffdf8" opacity=".800"/>`).join('')}
  <path d="M${x} ${y - h}v-6" stroke="#2a211a" stroke-width="1.500"/><path d="M${x} ${y - h - 24}C${x + 9} ${y - h - 12} ${x + 6} ${y - h - 4} ${x} ${y - h - 4}C${x - 6} ${y - h - 4} ${x - 9} ${y - h - 12} ${x} ${y - h - 24}Z" fill="${f}"/>`;
const stem = (x, y, tx, ty, c = '#3f6b4f') => `<path d="M${x} ${y}Q${(x + tx) / 2 + (tx - x) * .1} ${(y + ty) / 2} ${tx} ${ty}" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
const tulip = (x, y, s, c) => at(x, y, 0, s, `<path d="M-15-24C-9-19-6-22 0-30C6-22 9-19 15-24C19-4 12 10 0 10C-12 10-19-4-15-24Z" fill="${c}"/><path d="M0-30C8-16 8 0 0 10C-8 0-8-16 0-30Z" fill="${shade(c, .17)}"/>`);
const orange = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d9822b"/><path d="M${x - r * .7} ${y + r * .4}A${r} ${r} 0 0 0 ${x + r * .9} ${y + r * .3}A${r * 1.1} ${r * 1.1} 0 0 1 ${x - r * .7} ${y + r * .4}Z" fill="#b9651c"/><circle cx="${x + 2}" cy="${y - r * .72}" r="2.500" fill="#3f5a2c"/>`;

const CARDS = [
  { id: 'hol-fir', cat: 'Holidays', name: 'Paper fir', bg: '#1f4a38', ink: '#f6eddc', ty: 'low', accent: '#1f4a38',
    art: snow(5, 40, 8, 8, 284, 290, '#8fb39f') + `<rect x="140" y="282" width="20" height="28" fill="#8a5f3a"/>` + [[284, 92, 82], [234, 76, 74], [188, 60, 66], [144, 42, 58]].map(([y, w, h], i) => scallop(150, y + 5, w, h, '#17382b') + scallop(150, y, w, h, i % 2 ? '#e7d8ba' : '#f6eddc')).join('') + [[118, 268], [152, 276], [186, 266], [128, 218], [168, 222], [140, 172], [162, 176]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="5" fill="${i % 2 ? '#b08a3e' : '#8a2a32'}"/>`).join('') + at(150, 82, 0, 2.5, star4('#dcb45f')) },
  { id: 'hol-house', cat: 'Holidays', name: 'Lit window', bg: '#7b2430', ink: '#f8efdf', ty: 'top', accent: '#7b2430',
    art: `<circle cx="232" cy="150" r="24" fill="#f4e2bd"/>` + snow(21, 40, 6, 112, 288, 180) + at(52, 268, 0, 2.3, fir('#1d4535')) + at(262, 282, 0, 1.8, fir('#285a45')) + `<path d="M0 312Q80 268 160 296T300 290V400H0Z" fill="#fbf6ec"/><path d="M0 340Q110 304 300 338V400H0Z" fill="#eadfca"/>
      <path d="M96 228H206V318H96Z" fill="#c9a06c"/><path d="M176 228H206V318H176Z" fill="#a87e4c"/><path d="M82 234L151 168L220 234Z" fill="#fffdf8"/><path d="M96 234L151 182L206 234Z" fill="#8e6539"/><path d="M182 178V152H198V194Z" fill="#8e6539"/><path d="M179 148H201V156H179Z" fill="#fffdf8"/>
      <g fill="#f6cf6e"><path d="M108 246H132V272H108Z"/><path d="M184 246H200V272H184Z"/></g><path d="M120 246V272M108 259H132M192 246V272" stroke="#6b4426" stroke-width="2"/><path d="M142 262Q154 248 166 262V318H142Z" fill="#1f4a38"/>${at(154, 276, 0, .8, holly('#7fae92', '#d3493f'))}` },
  { id: 'hol-wreath', cat: 'Holidays', name: 'Door wreath', bg: '#f4ead8', ink: '#1f4a38', ty: 'mid', accent: '#1f4a38',
    art: Array.from({ length: 34 }, (_, i) => { const a = (i / 34) * Math.PI * 2; const r = 104; return leaf(150 + Math.cos(a) * r, 190 + Math.sin(a) * r, a * 57.3 + 62, 46, i % 2 ? '#1f4a38' : '#39694f') + leaf(150 + Math.cos(a) * r, 190 + Math.sin(a) * r, a * 57.3 + 128, 34, i % 2 ? '#4e7f62' : '#2a5a45'); }).join('') + Array.from({ length: 11 }, (_, i) => { const a = i * .571 + .3; return `<circle cx="${150 + Math.cos(a) * 112}" cy="${190 + Math.sin(a) * 112}" r="5.500" fill="#a52a33"/><circle cx="${158 + Math.cos(a) * 112}" cy="${196 + Math.sin(a) * 112}" r="4.500" fill="#8a2a32"/>`; }).join('') + `<g transform="translate(150 306) scale(.620)">${'@BOW'}</g>` },
  { id: 'hol-robin', cat: 'Holidays', name: 'Winter robin', bg: '#dfe3d6', ink: '#7b2430', ty: 'top', accent: '#7b2430',
    art: snow(61, 34, 8, 110, 284, 270, '#fffdf8') + `<path d="M-4 330C70 296 150 318 304 280" stroke="#6a4630" stroke-width="11" fill="none"/><path d="M-4 324C70 290 150 312 304 274" stroke="#fffdf8" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M222 296C244 264 268 256 290 232" stroke="#6a4630" stroke-width="6" fill="none"/>` + at(142, 250, 0, 2.6, robin()) + at(258, 254, 10, 1.5, holly()) + at(40, 322, 30, 1.6, holly()) },

  { id: 'bir-cake', cat: 'Birthday', name: 'Two tiers', bg: '#f1d8cb', ink: '#7b2430', ty: 'top', accent: '#9c4350',
    art: candle(128, 196, 34, '#8a2a32') + candle(150, 196, 42, '#1f4a38') + candle(172, 196, 34, '#8a2a32') + `<path d="M104 194H196V246H104Z" fill="#fff8ea"/><path d="M104 194H196V206q-7 15-15 0q-8 18-16 0q-7 13-15 0q-8 18-16 0q-7 14-15 0q-8 13-15 0Z" fill="#b8505c"/><path d="M74 246H226V320H74Z" fill="#fff8ea"/><path d="M74 246H226V260q-9 18-19 0q-9 22-19 0q-10 16-19 0q-9 22-19 0q-10 18-19 0q-9 22-19 0q-10 15-19 0q-9 18-19 0Z" fill="#b8505c"/>${[92, 121, 150, 179, 208].map((x) => flower(x, 298, 12, '#cf7f7f')).join('')}<path d="M52 320H248L240 332H60Z" fill="#1f4a38"/><path d="M138 332H162L172 368H128Z" fill="#1f4a38"/>` },
  { id: 'bir-balloon', cat: 'Birthday', name: 'Balloons', bg: '#f6eddc', ink: '#1f4a38', ty: 'low', accent: '#1f4a38',
    art: [[92, 108, '#8a2a32'], [160, 78, '#1f4a38'], [222, 122, '#d9a441'], [126, 172, '#cf9791'], [194, 188, '#5e8a70']].map(([x, y, c]) => `<path d="M${x} ${y + 44}Q${(x + 150) / 2 + 8} 260 152 306" stroke="#6d5c4c" stroke-width="1.300" fill="none"/><path d="M${x} ${y + 40}l-6 9h12z" fill="${shade(c, -.2)}"/><ellipse cx="${x}" cy="${y}" rx="33" ry="41" fill="${c}"/><path d="M${x - 20} ${y - 14}Q${x - 14} ${y - 29} ${x - 2} ${y - 31}" stroke="#fff" stroke-width="5" opacity=".400" fill="none" stroke-linecap="round"/>`).join('') },
  { id: 'bir-candles', cat: 'Birthday', name: 'Make a wish', bg: '#24523f', ink: '#f6eddc', ty: 'top', accent: '#24523f',
    art: [[36, 118], [74, 160], [112, 134], [150, 188], [188, 140], [226, 168], [264, 112]].map(([x, h], i) => candle(x, 400, h, ['#a52a33', '#d9a441', '#cf9791'][i % 3])).join('') },

  { id: 'lov-letter', cat: 'Love', name: 'Sealed note', bg: '#d8a19b', ink: '#6b1c27', ty: 'top', accent: '#8a2a32',
    art: `<g transform="rotate(-5 150 260)"><path d="M48 184H252V326H48Z" fill="#7a3a38" opacity=".250" transform="translate(5 8)"/><path d="M48 184H252V326H48Z" fill="#fbf4e4"/><path d="M48 326L132 250M252 326L168 250" stroke="#d6c3a0" stroke-width="2"/><path d="M48 184L150 270L252 184Z" fill="#f1e4ca"/><path d="M48 184L150 270L252 184" stroke="#d6c3a0" stroke-width="2" fill="none"/><circle cx="150" cy="262" r="23" fill="#8e2b2b"/><circle cx="150" cy="262" r="17" fill="none" stroke="#b8524b" stroke-width="2"/>${at(150, 263, 0, 1.1, heart('#f1d9cd'))}</g>` + at(70, 150, -14, 1.1, heart('#a83f47')) + at(236, 356, 12, 1.4, heart('#a83f47')) },
  { id: 'lov-doves', cat: 'Love', name: 'Two doves', bg: '#f4ead8', ink: '#8a2a32', ty: 'low', accent: '#8a2a32',
    art: `<path d="M0 236Q150 262 300 230" stroke="#4a3a2c" stroke-width="2.500" fill="none"/>` + [1, -1].map((k) => `<g transform="translate(${150 - k * 44} 204) scale(${k} 1)"><path d="M-62 20L-24 2L-20 20Z" fill="#c9bda4"/><path d="M-34 6C-30-26 6-32 14-44C22-60 40-54 38-38C38-8 22 34-8 36C-26 36-36 24-34 6Z" fill="#fffdf8" stroke="#c9bda4" stroke-width="2"/><path d="M-26 6C-10-10 10-4 14 10C2 26-20 28-26 6Z" fill="#e4dac4"/><path d="M38-43L48-38L37-35Z" fill="#c98a3a"/><circle cx="29" cy="-43" r="2.200" fill="#2a211a"/><path d="M-4 36V46M6 34V46" stroke="#c98a3a" stroke-width="2.500"/></g>`).join('') + at(150, 124, 0, 2, heart('#a52a33')) },
  { id: 'lov-hearts', cat: 'Love', name: 'Sixteen hearts', bg: '#8a2a32', ink: '#f8efdf', ty: 'low', accent: '#8a2a32',
    art: Array.from({ length: 16 }, (_, i) => at(57 + (i % 4) * 62, 62 + Math.floor(i / 4) * 66, (hash(i) - .5) * 26, 1.9, heart(['#f3e2d3', '#cf8f88', '#b8505c', '#e8c4b4'][Math.floor(hash(i + 7) * 4)]))).join('') },

  { id: 'thx-wild', cat: 'Thank you', name: 'Wildflowers', bg: '#f6eddc', ink: '#1f4a38', ty: 'top', accent: '#1f4a38',
    art: [[60, 226], [104, 178], [150, 208], [198, 166], [242, 222], [128, 262], [214, 270]].map(([x, y]) => stem(x * .7 + 46, 404, x, y)).join('') + leaf(92, 330, -140, 44, '#5e8a70') + leaf(136, 316, -36, 46, '#3f6b4f') + leaf(196, 322, -30, 48, '#5e8a70') + leaf(174, 350, -146, 42, '#3f6b4f') + flower(60, 226, 25, '#b8505c') + flower(104, 178, 30, '#fffdf8') + flower(150, 208, 22, '#d9a441', '#7b2430') + flower(198, 166, 29, '#cf9791') + flower(242, 222, 25, '#8a2a32') + flower(128, 262, 18, '#cf9791') + flower(214, 270, 20, '#fffdf8') },
  { id: 'thx-tulip', cat: 'Thank you', name: 'Tulip jug', bg: '#d5dac4', ink: '#7b2430', ty: 'low', accent: '#7b2430',
    art: [[96, 104], [150, 78], [204, 108], [124, 142], [180, 146]].map(([x, y]) => stem(150 + (x - 150) * .25, 240, x, y)).join('') + leaf(140, 214, -132, 74, '#4e7f62') + leaf(160, 214, -46, 74, '#3f6b4f') + [[96, 104, '#a52a33'], [150, 78, '#cf7f7f'], [204, 108, '#d9a441'], [124, 142, '#cf9791'], [180, 146, '#8a2a32']].map(([x, y, c]) => tulip(x, y, 1.15, c)).join('') + `<path d="M112 200H188L196 292Q196 304 184 304H116Q104 304 104 292Z" fill="#fffdf8"/><path d="M168 200H188L196 292Q196 304 184 304H172Z" fill="#dcd2bd"/><path d="M190 222Q226 224 218 256Q212 276 194 272" stroke="#fffdf8" stroke-width="9" fill="none"/><path d="M107 256H193" stroke="#24523f" stroke-width="4"/>` },
  { id: 'thx-tea', cat: 'Thank you', name: 'Warm cup', bg: '#b9835a', ink: '#fff6e4', ty: 'top', accent: '#7a4e30',
    art: `<path d="M124 190q-14-20 0-38t0-34M152 186q-14-20 0-38t0-34M180 190q-14-20 0-38t0-34" stroke="#f8e7cb" stroke-width="4" opacity=".700" fill="none" stroke-linecap="round"/><ellipse cx="152" cy="326" rx="112" ry="16" fill="#8b5a37"/><ellipse cx="152" cy="318" rx="106" ry="15" fill="#f8efdf"/><path d="M80 212H224C224 274 200 314 152 314C104 314 80 274 80 212Z" fill="#fffdf8"/><path d="M190 212H224C224 274 200 314 152 314C182 296 190 256 190 212Z" fill="#e3d6bd"/><ellipse cx="152" cy="212" rx="72" ry="13" fill="#5a341d"/><path d="M222 228Q262 226 252 260Q242 284 210 280" stroke="#fffdf8" stroke-width="10" fill="none"/>${at(142, 262, 10, 1.7, holly())}` },

  { id: 'jus-hills', cat: 'Just because', name: 'Morning hills', bg: '#f3dcae', ink: '#7b2430', ty: 'top', accent: '#24523f',
    art: `<circle cx="206" cy="184" r="40" fill="#d9822b"/><path d="M0 246Q70 186 152 236T300 212V400H0Z" fill="#8fa98a"/><path d="M0 292Q100 226 196 282T300 272V400H0Z" fill="#4e7f62"/><path d="M0 344Q90 292 300 336V400H0Z" fill="#24523f"/><path d="M196 400C178 372 214 356 188 336C172 324 196 306 184 284" stroke="#f6e6c4" stroke-width="7" fill="none"/>` + at(64, 296, 0, 1.1, fir('#24523f')) + at(94, 304, 0, .8, fir('#1c4232')) + at(250, 294, 0, .9, fir('#24523f')) },
  { id: 'jus-cat', cat: 'Just because', name: 'Sleeping cat', bg: '#9fb09a', ink: '#24382c', ty: 'top', accent: '#24523f',
    art: `<ellipse cx="150" cy="318" rx="124" ry="34" fill="#6b1c27"/><ellipse cx="150" cy="304" rx="124" ry="34" fill="#8a2a32"/><path d="M58 288C54 216 118 184 178 196C236 206 254 252 240 290C226 322 88 326 58 288Z" fill="#d98f4e"/><path d="M120 196l6 24M146 191l4 26M172 193l0 25" stroke="#a9632b" stroke-width="7" stroke-linecap="round"/><path d="M236 278C222 324 130 326 104 304" stroke="#d98f4e" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M128 312L112 306" stroke="#fbf1df" stroke-width="20" stroke-linecap="round"/><path d="M52 282C44 248 54 238 58 220L78 238H98L118 222C122 242 128 254 120 280C108 302 66 304 52 282Z" fill="#e09c5c"/><path d="M66 266q8 7 15 0M94 266q8 7 15 0" stroke="#4a2c17" stroke-width="2.500" fill="none" stroke-linecap="round"/><path d="M84 275h7l-3.500 4z" fill="#8a2a32"/><path d="M50 276L34 272M50 282L34 284M122 276L138 272" stroke="#fbf1df" stroke-width="1.600"/>` },
  { id: 'jus-orange', cat: 'Just because', name: 'Bowl of oranges', bg: '#24493b', ink: '#f6eddc', ty: 'top', accent: '#24493b',
    art: orange(102, 232, 32) + orange(200, 230, 33) + orange(150, 200, 35) + orange(150, 244, 31) + leaf(168, 172, -28, 40, '#7fa06a') + leaf(170, 170, 16, 34, '#5e8a50') + `<path d="M52 250H248C244 306 206 334 150 334C94 334 56 306 52 250Z" fill="#f4ead8"/><path d="M204 250H248C244 306 206 334 150 334C188 316 204 288 204 250Z" fill="#d8c9a9"/><path d="M58 274Q150 292 242 274" stroke="#8a2a32" stroke-width="4" fill="none"/><path d="M116 332H184L190 346H110Z" fill="#d8c9a9"/>` + `<path d="M0 346H300V400H0Z" fill="#17342a"/>` },

  { id: 'bla-ivory', cat: 'Blank', name: 'Ivory', bg: '#fbf5e8', ink: '#2a211a', ty: 'mid', accent: '#8b7355', art: `<rect x="18" y="18" width="264" height="364" fill="none" stroke="#d8c7a6" stroke-width="1.200"/>` },
  { id: 'bla-kraft', cat: 'Blank', name: 'Kraft', bg: '#c39c6b', ink: '#3a2716', ty: 'mid', accent: '#6a4630', art: `<rect width="300" height="400" fill="url(#p-kraft)"/><path d="M20 20H280V380H20Z" fill="none" stroke="#fbf1df" stroke-width="2" stroke-dasharray="9 6"/>` },
  { id: 'bla-green', cat: 'Blank', name: 'Evergreen', bg: '#1f4a38', ink: '#ecd9a6', ty: 'mid', accent: '#1f4a38', art: `<rect x="16" y="16" width="268" height="368" fill="none" stroke="#c39a45" stroke-width="2"/><rect x="22" y="22" width="256" height="356" fill="none" stroke="#c39a45" stroke-width=".800"/>` },
];
const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c]));
const CATS = ['Holidays', 'Birthday', 'Love', 'Thank you', 'Just because', 'Blank'];
const cardArt = (c) => `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${c.name} card design"><rect width="300" height="400" fill="${c.bg}"/>${c.art.replace('@BOW', bow('red'))}<rect width="300" height="400" fill="url(#grain)" opacity=".450"/></svg>`;
function cover(id, title, cls = '') {
  const c = CARD[id]; const n = title.length;
  const size = n > 40 ? 6.4 : n > 24 ? 8 : n > 16 ? 9.6 : c.ty === 'mid' && c.id === 'hol-wreath' ? 9.4 : 11.6;
  return `<div class="cover ${cls}">${cardArt(c)}<span class="cover-t ${c.ty}${c.id === 'hol-wreath' ? ' narrow' : ''}" style="color:${c.ink};font-size:${size}cqw">${esc(title)}</span></div>`;
}
const STICKERS = {
  Cute: ['teddy_bear', 'cat_face', 'dog_face', 'heart_with_ribbon', 'rabbit_face', 'panda', 'owl'],
  Food: ['shortcake', 'cookie', 'candy', 'hot_beverage', 'tangerine', 'popcorn', 'cupcake', 'doughnut', 'strawberry'],
  Flowers: ['rose', 'tulip', 'bouquet', 'cherry_blossom', 'sunflower', 'hibiscus'],
  Holiday: ['christmas_tree', 'snowman', 'snowflake', 'bell', 'candle', 'wrapped_gift', 'gloves', 'socks', 'sled', 'ribbon'],
};

export { installDefs, gift, cover, extras, PAPERS, PAPER, RIBBONS, RIBBON, CARDS, CARD, CATS, STICKERS, FACE };
