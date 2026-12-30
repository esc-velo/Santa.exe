/** Explicit sticker ids shipped with the app. Unknown ids are rejected on write and dropped on read. */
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
