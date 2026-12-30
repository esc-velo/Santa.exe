import { useEffect, useRef } from 'react';
import { CARD, cover, extras, gift, PAPER } from './paperArt';
import type { DecorItem, GiftWrap } from './giftDesign';
import { stickerSrc } from './stickers';

export function PaperFill({ id }: { id: string }) {
  return (
    <svg className="fill" aria-hidden="true">
      <rect width="100%" height="100%" fill={`url(#p-${id})`} />
      <rect width="100%" height="100%" fill="url(#grain)" />
    </svg>
  );
}

export function CardCover({ cardId, title, className = '' }: { cardId: string; title: string; className?: string }) {
  const id = CARD[cardId] ? cardId : 'hol-robin';
  return <div className={className} dangerouslySetInnerHTML={{ __html: cover(id, title) }} />;
}

export function GiftParcel({
  wrap,
  items = [],
  urls = {},
  edit = false,
  selected = -1,
  className = '',
}: {
  wrap: GiftWrap;
  items?: DecorItem[];
  urls?: Record<string, string>;
  edit?: boolean;
  selected?: number;
  className?: string;
}) {
  const safe = PAPER[wrap.paper] ? wrap : { ...wrap, paper: 'holly' };
  return (
    <div className={`parcel ${className}`}>
      <div dangerouslySetInnerHTML={{ __html: gift(safe) }} />
      <DecorLayer items={items} urls={urls} edit={edit} selected={selected} layer="wrap" />
    </div>
  );
}

export function DecorLayer({
  items,
  urls,
  edit,
  selected,
  layer,
  onSelect,
}: {
  items: DecorItem[];
  urls: Record<string, string>;
  edit: boolean;
  selected: number;
  layer: string;
  onSelect?: (index: number) => void;
}) {
  return (
    <div className="items" data-layer={edit ? layer : undefined}>
      {items.map((item, index) => {
        const src = item.t === 'img' ? stickerSrc(item.v) ?? '' : item.t === 'pic' ? urls[item.v] : '';
        return (
          <div
            key={item.id}
            className={`it ${item.t === 'pic' ? 'pic' : ''} ${edit && selected === index ? 'on' : ''}`}
            data-it={edit ? index : undefined}
            tabIndex={edit ? 0 : undefined}
            role={edit ? 'button' : undefined}
            aria-label={edit ? (item.t === 'txt' ? `Text: ${item.v}` : item.t === 'pic' ? 'Picture' : `${item.v.replace(/_/g, ' ')} sticker`) : undefined}
            onFocus={() => onSelect?.(index)}
            style={{
              ['--r' as string]: `${item.r}deg`,
              left: `${item.x}cqw`,
              top: `${item.y}cqw`,
              transform: `translate(-50%, -50%) rotate(${item.r}deg)`,
              ...(item.t === 'txt' ? { fontSize: `${item.s * 0.26}cqw`, color: item.c ?? '#8a2a32' } : { width: `${item.s}cqw` }),
            }}
          >
            {item.t === 'txt' ? <span>{item.v}</span> : src ? <img src={src} alt="" draggable={false} /> : <span />}
            {edit && selected === index && (
              <>
                <b className="h rot" data-h="rot" title="Rotate" />
                <b className="h size" data-h="size" title="Resize" />
                <b className="h del" data-h="del" title="Delete">×</b>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <button type="button" className="brand" onClick={onClick}>
      <i className="wax">s</i>santa.exe
    </button>
  );
}

export function Countdown({ remaining }: { remaining: number }) {
  const safe = Number.isFinite(remaining) ? Math.max(0, remaining) : 0;
  const parts = [
    [Math.floor(safe / 86400000), 'days'],
    [Math.floor(safe / 3600000) % 24, 'hours'],
    [Math.floor(safe / 60000) % 60, 'min'],
    [Math.floor(safe / 1000) % 60, 'sec'],
  ] as const;
  return (
    <div className="cd big" role="timer" aria-label="Time until everyone opens">
      {parts.map(([value, label], index) => (
        <span key={label}><b>{index ? String(value).padStart(2, '0') : value}</b> {label}</span>
      ))}
    </div>
  );
}

/** Places wrapping extras that the parcel SVG already draws; kept so tear can reuse the same paper id. */
export function wrapExtras(wrap: GiftWrap): string {
  return extras(wrap);
}

export function useDecorGestures(
  enabled: boolean,
  items: DecorItem[],
  setItems: (next: DecorItem[]) => void,
  setSelected: (index: number) => void,
) {
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => {
    if (!enabled) return;
    let drag: null | { index: number; handle: string; width: number; height: number; sx: number; sy: number; origin: DecorItem; cx: number; cy: number; d0: number; a0: number } = null;
    const down = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      const node = target.closest('[data-it]') as HTMLElement | null;
      if (!node) return;
      const layer = node.closest('[data-layer]') as HTMLElement | null;
      if (!layer) return;
      const index = Number(node.dataset.it);
      const handle = (target.dataset.h ?? '') as string;
      if (handle === 'del') {
        setItems(itemsRef.current.filter((_, i) => i !== index));
        setSelected(-1);
        return;
      }
      event.preventDefault();
      const box = layer.getBoundingClientRect();
      const origin = itemsRef.current[index];
      if (!origin) return;
      const cx = box.left + (origin.x / 100) * box.width;
      const cy = box.top + (origin.y / 100) * box.width;
      drag = { index, handle, width: box.width, height: (box.height / box.width) * 100, sx: event.clientX, sy: event.clientY, origin: { ...origin }, cx, cy, d0: Math.hypot(event.clientX - cx, event.clientY - cy) || 1, a0: Math.atan2(event.clientY - cy, event.clientX - cx) };
      setSelected(index);
    };
    const move = (event: PointerEvent) => {
      if (!drag) return;
      const next = itemsRef.current.map((item, index) => {
        if (index !== drag!.index) return item;
        const copy = { ...item };
        const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
        if (drag!.handle === 'size') copy.s = clamp(drag!.origin.s * Math.hypot(event.clientX - drag!.cx, event.clientY - drag!.cy) / drag!.d0, 9, 60);
        else if (drag!.handle === 'rot') copy.r = Math.round(drag!.origin.r + (Math.atan2(event.clientY - drag!.cy, event.clientX - drag!.cx) - drag!.a0) * 57.3);
        else {
          copy.x = clamp(drag!.origin.x + ((event.clientX - drag!.sx) / drag!.width) * 100, 4, 96);
          copy.y = clamp(drag!.origin.y + ((event.clientY - drag!.sy) / drag!.width) * 100, 4, drag!.height - 4);
        }
        return copy;
      });
      setItems(next);
    };
    const up = () => { drag = null; };
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [enabled, setItems, setSelected]);
}
