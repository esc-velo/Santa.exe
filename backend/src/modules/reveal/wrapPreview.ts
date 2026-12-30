import { isAllowedSticker } from '../composer/stickers';

const PAPERS = new Set(['holly', 'forest', 'robin', 'ginger', 'stripe', 'gingham', 'tartan', 'stars', 'snow', 'evergreen', 'kraft', 'linen']);
const RIBBONS = new Set(['bow', 'band', 'twine', 'none']);
const COLORS = new Set(['burgundy', 'red', 'forest', 'cream', 'gold', 'rose', 'midnight', 'cocoa']);

export interface SafeWrapItem {
  id: string;
  t: 'img' | 'txt';
  v: string;
  x: number;
  y: number;
  s: number;
  r: number;
  c?: string;
}

/** Whitelisted wrapping fields. Card contents, sender identity and private assets are omitted. */
export interface SafeWrapPreview {
  paper: string;
  ribbon: string;
  color: string;
  tag: boolean;
  tape: boolean;
  words: string;
  to: string;
  from: string;
  items: SafeWrapItem[];
}

const DEFAULT_WRAP: SafeWrapPreview = {
  paper: 'holly',
  ribbon: 'bow',
  color: 'burgundy',
  tag: true,
  tape: false,
  words: '',
  to: 'For you',
  from: 'From me',
  items: [],
};

function finite(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
}

function safeItem(value: unknown): SafeWrapItem | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== 'string' || !/^[A-Za-z0-9-]{1,80}$/.test(item.id)) return null;
  if (!finite(item.x, 0, 100) || !finite(item.y, 0, 140) || !finite(item.s, 6, 70) || !finite(item.r, -180, 180)) return null;
  if (item.t === 'img') {
    if (!isAllowedSticker(item.v)) return null;
    return { id: item.id, t: 'img', v: item.v, x: item.x, y: item.y, s: item.s, r: item.r };
  }
  if (item.t === 'txt') {
    if (typeof item.v !== 'string' || !item.v || item.v.length > 40) return null;
    const stored: SafeWrapItem = { id: item.id, t: 'txt', v: item.v, x: item.x, y: item.y, s: item.s, r: item.r };
    if (typeof item.c === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.c)) stored.c = item.c;
    return stored;
  }
  return null;
}

/**
 * Builds the pre-reveal wrapping preview from a stored design.
 * Missing or older designs fall back to the default wrap.
 * Gift-tag lines are always the generic presentation so a typed name cannot leak the sender.
 */
export function safeWrapPreview(design: unknown): SafeWrapPreview {
  if (!design || typeof design !== 'object') return { ...DEFAULT_WRAP, items: [] };
  const raw = design as { v?: unknown; wrap?: unknown };
  if (raw.v !== 1 || !raw.wrap || typeof raw.wrap !== 'object') return { ...DEFAULT_WRAP, items: [] };
  const wrap = raw.wrap as Record<string, unknown>;
  const items = Array.isArray(wrap.items) ? wrap.items.map(safeItem).filter((item): item is SafeWrapItem => item !== null).slice(0, 24) : [];
  return {
    paper: typeof wrap.paper === 'string' && PAPERS.has(wrap.paper) ? wrap.paper : DEFAULT_WRAP.paper,
    ribbon: typeof wrap.ribbon === 'string' && RIBBONS.has(wrap.ribbon) ? wrap.ribbon : DEFAULT_WRAP.ribbon,
    color: typeof wrap.color === 'string' && COLORS.has(wrap.color) ? wrap.color : DEFAULT_WRAP.color,
    tag: typeof wrap.tag === 'boolean' ? wrap.tag : DEFAULT_WRAP.tag,
    tape: typeof wrap.tape === 'boolean' ? wrap.tape : DEFAULT_WRAP.tape,
    words: typeof wrap.words === 'string' ? wrap.words.slice(0, 22) : '',
    to: DEFAULT_WRAP.to,
    from: DEFAULT_WRAP.from,
    items,
  };
}

/** Drops unsafe sticker ids from a stored design before the full post-reveal payload is returned. */
export function sanitizeReturnedDesign(design: unknown): unknown {
  if (!design || typeof design !== 'object') return design ?? null;
  const raw = design as Record<string, unknown>;
  if (raw.v !== 1) return null;
  const cleanItems = (value: unknown) => {
    if (!Array.isArray(value)) return [];
    return value.filter((entry) => {
      if (!entry || typeof entry !== 'object') return false;
      const item = entry as { t?: unknown; v?: unknown };
      if (item.t === 'img') return isAllowedSticker(item.v);
      return item.t === 'txt' || item.t === 'pic';
    });
  };
  const wrap = raw.wrap && typeof raw.wrap === 'object' ? raw.wrap as Record<string, unknown> : {};
  return {
    ...raw,
    items: cleanItems(raw.items),
    wrap: { ...wrap, items: cleanItems(wrap.items) },
  };
}
