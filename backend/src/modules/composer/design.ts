import { isAllowedSticker } from './stickers';

/**
 * Optional gift design, version 1.
 * Added so each card can keep its paper, ribbon, handwriting and decorations.
 * Older cards have no design field and continue to open with the default wrap.
 * Image decorations store S3 keys only. Data URLs are rejected so a draft stays small.
 */

export interface StoredDecorItem {
  id: string;
  t: 'img' | 'txt' | 'pic';
  v: string;
  x: number;
  y: number;
  s: number;
  r: number;
  c?: string;
  cut?: string;
}

export interface StoredGiftDesign {
  v: 1;
  cardId: string;
  letterFont: string;
  ink: string;
  items: StoredDecorItem[];
  wrap: {
    paper: string;
    ribbon: string;
    color: string;
    tag: boolean;
    tape: boolean;
    words: string;
    to: string;
    from: string;
    items: StoredDecorItem[];
  };
}

const ID = /^[a-z0-9-]{1,40}$/;
const ITEM_ID = /^[A-Za-z0-9-]{1,80}$/;
const CUTS = new Set(['square', 'circle', 'heart', 'arch', 'stamp']);
const RIBBONS = new Set(['bow', 'band', 'twine', 'none']);
const MAX_ITEMS = 24;
const MAX_DESIGN_CHARS = 24000;

function finite(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
}

function readItem(value: unknown, prefix: string): StoredDecorItem | string {
  if (!value || typeof value !== 'object') return 'Each decoration must be an object.';
  const item = value as Record<string, unknown>;
  if (typeof item.id !== 'string' || !ITEM_ID.test(item.id)) return 'A decoration is missing a stable id.';
  if (item.t !== 'img' && item.t !== 'txt' && item.t !== 'pic') return 'A decoration has an unknown kind.';
  if (typeof item.v !== 'string' || !item.v || item.v.length > 240) return 'A decoration value is invalid.';
  if (item.t === 'txt' && item.v.length > 40) return 'Decoration text must be 40 characters or fewer.';
  if (item.t === 'img' && !isAllowedSticker(item.v)) return 'A sticker id is invalid.';
  if (item.t === 'pic' && !item.v.startsWith(prefix)) return 'A picture does not belong to this gift.';
  if (!finite(item.x, 0, 100) || !finite(item.y, 0, 140) || !finite(item.s, 6, 70) || !finite(item.r, -180, 180)) {
    return 'A decoration position is out of range.';
  }
  if (item.c !== undefined && (typeof item.c !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(item.c))) return 'A decoration colour is invalid.';
  if (item.cut !== undefined && (typeof item.cut !== 'string' || !CUTS.has(item.cut))) return 'A picture cutout is invalid.';
  const stored: StoredDecorItem = { id: item.id, t: item.t, v: item.v, x: item.x, y: item.y, s: item.s, r: item.r };
  if (typeof item.c === 'string') stored.c = item.c;
  if (typeof item.cut === 'string') stored.cut = item.cut;
  return stored;
}

function readItems(value: unknown, prefix: string): StoredDecorItem[] | string {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_ITEMS) return `Use at most ${MAX_ITEMS} decorations.`;
  const items: StoredDecorItem[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    const item = readItem(entry, prefix);
    if (typeof item === 'string') return item;
    if (seen.has(item.id)) return 'Decoration ids must be unique.';
    seen.add(item.id);
    items.push(item);
  }
  return items;
}

/** Returns a cleaned design, or an error message. `undefined` means the client omitted design. */
export function parseGiftDesign(value: unknown, keyPrefix: string): StoredGiftDesign | string | undefined {
  if (value === undefined) return undefined;
  if (value === null) return undefined;
  if (!value || typeof value !== 'object') return 'Gift design must be an object.';
  const raw = value as Record<string, unknown>;
  if (raw.v !== 1) return 'Gift design version must be 1.';
  if (typeof raw.cardId !== 'string' || !ID.test(raw.cardId)) return 'Card design id is invalid.';
  if (typeof raw.letterFont !== 'string' || !ID.test(raw.letterFont)) return 'Letter font is invalid.';
  if (typeof raw.ink !== 'string' || !ID.test(raw.ink)) return 'Ink colour is invalid.';
  const items = readItems(raw.items, keyPrefix);
  if (typeof items === 'string') return items;
  if (!raw.wrap || typeof raw.wrap !== 'object') return 'Wrapping details are required.';
  const wrap = raw.wrap as Record<string, unknown>;
  if (typeof wrap.paper !== 'string' || !ID.test(wrap.paper)) return 'Wrapping paper is invalid.';
  if (typeof wrap.ribbon !== 'string' || !RIBBONS.has(wrap.ribbon)) return 'Ribbon style is invalid.';
  if (typeof wrap.color !== 'string' || !ID.test(wrap.color)) return 'Ribbon colour is invalid.';
  if (typeof wrap.tag !== 'boolean' || typeof wrap.tape !== 'boolean') return 'Tag and tape must be true or false.';
  if (typeof wrap.words !== 'string' || wrap.words.length > 22) return 'Paper words must be 22 characters or fewer.';
  if (typeof wrap.to !== 'string' || wrap.to.length > 18 || typeof wrap.from !== 'string' || wrap.from.length > 18) {
    return 'Gift tag lines must be 18 characters or fewer.';
  }
  const wrapItems = readItems(wrap.items, keyPrefix);
  if (typeof wrapItems === 'string') return wrapItems;
  const design: StoredGiftDesign = {
    v: 1,
    cardId: raw.cardId,
    letterFont: raw.letterFont,
    ink: raw.ink,
    items,
    wrap: {
      paper: wrap.paper,
      ribbon: wrap.ribbon,
      color: wrap.color,
      tag: wrap.tag,
      tape: wrap.tape,
      words: wrap.words,
      to: wrap.to,
      from: wrap.from,
      items: wrapItems,
    },
  };
  if (JSON.stringify(design).length > MAX_DESIGN_CHARS) return 'Gift design is too large.';
  return design;
}

export function pictureKeys(design: StoredGiftDesign | null | undefined): string[] {
  if (!design) return [];
  return [...design.items, ...design.wrap.items].filter((item) => item.t === 'pic').map((item) => item.v);
}
