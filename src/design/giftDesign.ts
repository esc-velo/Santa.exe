import { isAllowedSticker } from './stickers';

/** Optional card design stored with a draft. Version 1. Old gifts omit this and still open. */
export type CutShape = 'square' | 'circle' | 'heart' | 'arch' | 'stamp';
export type RibbonKind = 'bow' | 'band' | 'twine' | 'none';
export type DecorKind = 'img' | 'txt' | 'pic';

export interface DecorItem {
  id: string;
  t: DecorKind;
  /** Sticker id, short text, or an S3 object key for a device picture. */
  v: string;
  x: number;
  y: number;
  s: number;
  r: number;
  c?: string;
  cut?: CutShape;
}

export interface GiftWrap {
  paper: string;
  ribbon: RibbonKind;
  color: string;
  tag: boolean;
  tape: boolean;
  words: string;
  to: string;
  from: string;
  items: DecorItem[];
}

export interface GiftDesign {
  v: 1;
  cardId: string;
  letterFont: string;
  ink: string;
  items: DecorItem[];
  wrap: GiftWrap;
}

export const LETTER_FONTS = [
  { id: 'caveat', name: 'Caveat', family: "'Caveat', cursive", scale: 1.16 },
  { id: 'patrick', name: 'Patrick Hand', family: "'Patrick Hand', cursive", scale: 1 },
  { id: 'homemade', name: 'Homemade Apple', family: "'Homemade Apple', cursive", scale: 0.74 },
  { id: 'shadows', name: 'Shadows Into Light', family: "'Shadows Into Light', cursive", scale: 1 },
  { id: 'dancing', name: 'Dancing Script', family: "'Dancing Script', cursive", scale: 1.06 },
  { id: 'gaegu', name: 'Gaegu', family: "'Gaegu', cursive", scale: 1.08 },
  { id: 'elite', name: 'Special Elite', family: "'Special Elite', cursive", scale: 0.84 },
  { id: 'merri', name: 'Merriweather', family: 'Merriweather, Georgia, serif', scale: 0.82 },
] as const;

export const INKS = [
  ['soot', 'Soot', '#2a211a'],
  ['forest', 'Forest', '#1f4a38'],
  ['burgundy', 'Burgundy', '#7f2130'],
  ['midnight', 'Midnight', '#2c3b63'],
  ['cocoa', 'Cocoa', '#6a4630'],
  ['berry', 'Christmas red', '#b5262e'],
] as const;

export const CUTS: Array<[CutShape, string]> = [
  ['square', 'Square'],
  ['circle', 'Circle'],
  ['heart', 'Heart'],
  ['arch', 'Arch'],
  ['stamp', 'Stamp'],
];

export const DEFAULT_TITLE = 'christmas card';
export const OCCASION_TITLE: Record<string, string> = {
  Birthday: 'birthday card',
  Love: 'love letter',
  'Thank you': 'thank you card',
  'Just because': 'just because',
};

export function blankTitle(cardId: string, cards: Record<string, { cat: string }>): string {
  return OCCASION_TITLE[cards[cardId]?.cat ?? ''] || DEFAULT_TITLE;
}

export function shownTitle(title: string, cardId: string, cards: Record<string, { cat: string }>): string {
  return title.trim() || blankTitle(cardId, cards);
}

export function defaultDesign(): GiftDesign {
  return {
    v: 1,
    cardId: 'hol-robin',
    letterFont: 'caveat',
    ink: 'soot',
    items: [],
    wrap: {
      paper: 'holly',
      ribbon: 'bow',
      color: 'burgundy',
      tag: true,
      tape: false,
      words: '',
      to: 'For you',
      from: 'From me',
      items: [],
    },
  };
}

const PAPERS = new Set(['holly', 'forest', 'robin', 'ginger', 'stripe', 'gingham', 'tartan', 'stars', 'snow', 'evergreen', 'kraft', 'linen']);
const RIBBONS = new Set<RibbonKind>(['bow', 'band', 'twine', 'none']);
const COLORS = new Set(['burgundy', 'red', 'forest', 'cream', 'gold', 'rose', 'midnight', 'cocoa']);
const CUT_IDS = new Set<CutShape>(['square', 'circle', 'heart', 'arch', 'stamp']);

function finite(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
}

function readItem(value: unknown): DecorItem | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id) return null;
  if (item.t !== 'img' && item.t !== 'txt' && item.t !== 'pic') return null;
  if (typeof item.v !== 'string' || !item.v) return null;
  if (item.t === 'img' && !isAllowedSticker(item.v)) return null;
  if (item.t === 'txt' && item.v.length > 40) return null;
  if (!finite(item.x, 0, 100) || !finite(item.y, 0, 140) || !finite(item.s, 6, 70) || !finite(item.r, -180, 180)) return null;
  const stored: DecorItem = { id: item.id, t: item.t, v: item.v, x: item.x, y: item.y, s: item.s, r: item.r };
  if (typeof item.c === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.c)) stored.c = item.c;
  if (typeof item.cut === 'string' && CUT_IDS.has(item.cut as CutShape)) stored.cut = item.cut as CutShape;
  return stored;
}

function readItems(value: unknown): DecorItem[] {
  if (!Array.isArray(value)) return [];
  return value.map(readItem).filter((item): item is DecorItem => item !== null).slice(0, 24);
}

export function readDesign(value: unknown): GiftDesign {
  const base = defaultDesign();
  if (!value || typeof value !== 'object') return base;
  const raw = value as Partial<GiftDesign>;
  if (raw.v !== 1) return base;
  const wrap = raw.wrap && typeof raw.wrap === 'object' ? raw.wrap : base.wrap;
  return {
    v: 1,
    cardId: typeof raw.cardId === 'string' ? raw.cardId : base.cardId,
    letterFont: typeof raw.letterFont === 'string' ? raw.letterFont : base.letterFont,
    ink: typeof raw.ink === 'string' ? raw.ink : base.ink,
    items: readItems(raw.items),
    wrap: {
      paper: typeof wrap.paper === 'string' && PAPERS.has(wrap.paper) ? wrap.paper : base.wrap.paper,
      ribbon: typeof wrap.ribbon === 'string' && RIBBONS.has(wrap.ribbon) ? wrap.ribbon : base.wrap.ribbon,
      color: typeof wrap.color === 'string' && COLORS.has(wrap.color) ? wrap.color : base.wrap.color,
      tag: typeof wrap.tag === 'boolean' ? wrap.tag : base.wrap.tag,
      tape: typeof wrap.tape === 'boolean' ? wrap.tape : base.wrap.tape,
      words: typeof wrap.words === 'string' ? wrap.words.slice(0, 22) : base.wrap.words,
      to: typeof wrap.to === 'string' ? wrap.to.slice(0, 18) : base.wrap.to,
      from: typeof wrap.from === 'string' ? wrap.from.slice(0, 18) : base.wrap.from,
      items: readItems(wrap.items),
    },
  };
}

/** Safe wrapping shown before reveal. Tag lines stay generic. */
export function readWrapPreview(value: unknown): GiftDesign['wrap'] {
  const base = defaultDesign().wrap;
  if (!value || typeof value !== 'object') return { ...base, items: [] };
  const wrap = value as Partial<GiftDesign['wrap']>;
  return {
    paper: typeof wrap.paper === 'string' && PAPERS.has(wrap.paper) ? wrap.paper : base.paper,
    ribbon: typeof wrap.ribbon === 'string' && RIBBONS.has(wrap.ribbon) ? wrap.ribbon : base.ribbon,
    color: typeof wrap.color === 'string' && COLORS.has(wrap.color) ? wrap.color : base.color,
    tag: typeof wrap.tag === 'boolean' ? wrap.tag : base.tag,
    tape: typeof wrap.tape === 'boolean' ? wrap.tape : base.tape,
    words: typeof wrap.words === 'string' ? wrap.words.slice(0, 22) : '',
    to: 'For you',
    from: 'From me',
    items: readItems(wrap.items).filter(item => item.t !== 'pic'),
  };
}

export function newItemId(): string {
  return crypto.randomUUID();
}

export function letterSize(length: number): number {
  return length <= 260 ? 6.3 : length <= 520 ? 5.3 : 4.6;
}
