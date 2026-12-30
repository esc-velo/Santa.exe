/** Explicit sticker ids shipped with the app. Unknown ids are never rendered. */
export const ALLOWED_STICKERS = [
  'teddy_bear', 'cat_face', 'dog_face', 'heart_with_ribbon', 'rabbit_face', 'panda', 'owl',
  'shortcake', 'cookie', 'candy', 'hot_beverage', 'tangerine', 'popcorn', 'cupcake', 'doughnut', 'strawberry',
  'rose', 'tulip', 'bouquet', 'cherry_blossom', 'sunflower', 'hibiscus',
  'christmas_tree', 'snowman', 'snowflake', 'bell', 'candle', 'wrapped_gift', 'gloves', 'socks', 'sled', 'ribbon',
] as const;

const ALLOWED = new Set<string>(ALLOWED_STICKERS);

export function isAllowedSticker(id: unknown): id is string {
  return typeof id === 'string' && ALLOWED.has(id);
}

/** Returns a same-origin sticker URL only for an allowlisted id. */
export function stickerSrc(id: unknown): string | null {
  return isAllowedSticker(id) ? `/stickers/${id}.svg` : null;
}

function finite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

/** Builds SVG image markup only after the sticker id is allowlisted and positions are numeric. */
export function stickerImageMarkup(item: { t?: unknown; v?: unknown; x?: unknown; y?: unknown; s?: unknown; r?: unknown }): string {
  const href = stickerSrc(item.v);
  if (item.t !== 'img' || !href) return '';
  if (!finite(item.x) || !finite(item.y) || !finite(item.s) || !finite(item.r)) return '';
  const x = ((item.x - item.s / 2) * 3.8).toFixed(1);
  const y = ((item.y - item.s / 2) * 3.8).toFixed(1);
  const size = (item.s * 3.8).toFixed(1);
  const cx = (item.x * 3.8).toFixed(1);
  const cy = (item.y * 3.8).toFixed(1);
  const rotate = item.r.toFixed(1);
  return `<image href="${href}" x="${x}" y="${y}" width="${size}" height="${size}" transform="rotate(${rotate} ${cx} ${cy})" />`;
}
