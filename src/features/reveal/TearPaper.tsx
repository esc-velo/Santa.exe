import { useEffect, useRef } from 'react';
import { CARD, cover, extras, FACE, PAPER } from '../../design/paperArt';
import type { DecorItem, GiftWrap } from '../../design/giftDesign';
import { stickerImageMarkup } from '../../design/stickers';

const hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

export function TearPaper({
  wrap,
  items,
  cardId,
  title,
  onDone,
  calm,
  onSound,
}: {
  wrap: GiftWrap;
  items: DecorItem[];
  cardId: string;
  title: string;
  onDone: () => void;
  calm: boolean;
  onSound: (kind: 'tear') => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const unwrapRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const paper = PAPER[wrap.paper] ? wrap.paper : 'holly';
    const uid = 't' + Math.random().toString(36).slice(2, 7);
    const nx = 7, ny = 9;
    const vx = (i: number, j: number) => [FACE.x + (i / nx) * FACE.w + (i % nx ? (hash(i * 13 + j * 7) - 0.5) * 26 : i ? 16 : -16), FACE.y + (j / ny) * FACE.h + (j % ny ? (hash(i * 5 + j * 17 + 3) - 0.5) * 26 : j ? 16 : -16)];
    const cells: Array<{ d: string; x: number; y: number; gone: boolean }> = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const q = [vx(i, j), vx(i + 1, j), vx(i + 1, j + 1), vx(i, j + 1)];
      cells.push({ d: 'M' + q.map(v => v.map(n => n.toFixed(1)).join(' ')).join('L') + 'Z', x: q.reduce((a, v) => a + v[0], 0) / 4, y: q.reduce((a, v) => a + v[1], 0) / 4, gone: false });
    }
    const mask = (n: string, f: string) => `<mask id="${uid}${n}" maskUnits="userSpaceOnUse" x="0" y="0" width="380" height="470"><rect width="380" height="470" fill="#fff"/><g data-h="${n}" filter="url(#${f})" fill="#000" stroke="#000" stroke-linejoin="round" stroke-width="${n === 'a' ? 15 : 2}"></g></mask>`;
    const stickers = items.map(stickerImageMarkup).join('');
    el.innerHTML = `<div class="parcel"><svg class="gift" viewBox="0 0 380 470" aria-hidden="true"><rect x="20" y="30" width="320" height="400" fill="#e9dfcd"/></svg>
      <div class="within">${cover(CARD[cardId] ? cardId : 'hol-robin', title)}</div>
      <svg class="gift top" viewBox="0 0 380 470" role="img" aria-label="Wrapped gift. Drag to tear the paper."><defs>${mask('a', 'rag')}${mask('b', 'rag2')}</defs>
      <g mask="url(#${uid}b)"><rect x="20" y="30" width="320" height="400" fill="#fffaf0"/></g>
      <g mask="url(#${uid}a)"><rect x="20" y="30" width="320" height="400" fill="url(#p-${paper})"/><rect x="20" y="30" width="320" height="400" fill="url(#grain)"/>${extras(wrap)}${stickers}</g><g class="scraps"></g></svg></div>`;
    const svg = el.querySelector('svg.top') as SVGSVGElement;
    const ha = el.querySelector('[data-h="a"]');
    const hb = el.querySelector('[data-h="b"]');
    const bin = el.querySelector('.scraps');
    let done = false;
    const timers: number[] = [];
    const rip = (list: typeof cells, quiet = false) => {
      const live = list.filter(cell => !cell.gone);
      if (!live.length || !ha || !hb) return;
      const d = live.map(cell => { cell.gone = true; return cell.d; }).join('');
      ha.insertAdjacentHTML('beforeend', `<path d="${d}"/>`);
      hb.insertAdjacentHTML('beforeend', `<path d="${d}"/>`);
      if (!quiet) {
        onSound('tear');
        if (!calm && bin) {
          bin.insertAdjacentHTML('beforeend', `<g class="scrap"><path d="${d}" fill="url(#p-${paper})"/></g>`);
          const scrap = bin.lastElementChild as SVGElement | null;
          const dx = (Math.random() - 0.5) * 170;
          scrap?.animate?.([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${dx}px,430px)`, opacity: 0 }], { duration: 1100, fill: 'forwards' });
        }
      }
      if (!done && cells.filter(cell => cell.gone).length > cells.length * 0.66) {
        done = true;
        timers.push(window.setTimeout(onDone, calm ? 400 : 1200));
      }
    };
    const near = (x: number, y: number, r: number) => cells.filter(cell => Math.hypot(cell.x - x, cell.y - y) < r);
    const pt = (event: PointerEvent) => { const b = svg.getBoundingClientRect(); return [((event.clientX - b.left) / b.width) * 380, ((event.clientY - b.top) / b.height) * 470] as const; };
    let last: readonly [number, number] | null = null;
    let moved = false;
    const down = (event: PointerEvent) => { last = pt(event); moved = false; svg.setPointerCapture(event.pointerId); };
    const move = (event: PointerEvent) => { if (!last || done) return; const p = pt(event); if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 16) { moved = true; last = p; rip(near(p[0], p[1], 36)); } };
    const up = () => { if (last && !moved && !done) rip(near(last[0], last[1], 62)); last = null; };
    svg.addEventListener('pointerdown', down);
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerup', up);
    unwrapRef.current = () => { [[90, 80], [180, 130], [270, 190], [230, 280], [120, 250], [90, 360], [250, 380]].forEach(([x, y], i) => timers.push(window.setTimeout(() => { if (!done) rip(near(x, y, 74)); }, i * (calm ? 40 : 220)))); };
    (el as HTMLDivElement & { unwrap?: () => void }).unwrap = () => unwrapRef.current?.();
    return () => { timers.forEach(clearTimeout); };
  }, [calm, cardId, items, onDone, onSound, title, wrap]);

  return (
    <div className="hold tear" ref={host} />
  );
}

export function unwrapTear(node: HTMLElement | null) {
  (node as (HTMLElement & { unwrap?: () => void }) | null)?.unwrap?.();
}
