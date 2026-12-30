import { describe, expect, it } from 'vitest';
import { defaultDesign, readDesign, readWrapPreview } from './giftDesign';
import { stickerImageMarkup, stickerSrc } from './stickers';

describe('design deserialization', () => {
  it('renders older gifts that omit the design field', () => {
    expect(readDesign(null)).toEqual(defaultDesign());
    expect(readDesign(undefined)).toEqual(defaultDesign());
    expect(readDesign({ v: 0 })).toEqual(defaultDesign());
  });

  it('drops invalid sticker ids at read time', () => {
    const design = readDesign({
      ...defaultDesign(),
      items: [
        { id: 'ok', t: 'img', v: 'snowflake', x: 40, y: 70, s: 18, r: 0 },
        { id: 'bad', t: 'img', v: '"><script>', x: 40, y: 70, s: 18, r: 0 },
      ],
      wrap: {
        ...defaultDesign().wrap,
        items: [{ id: 'wrap-bad', t: 'img', v: '../secret', x: 30, y: 60, s: 16, r: 0 }],
      },
    });

    expect(design.items).toEqual([{ id: 'ok', t: 'img', v: 'snowflake', x: 40, y: 70, s: 18, r: 0 }]);
    expect(design.wrap.items).toEqual([]);
  });

  it('keeps legitimate stickers', () => {
    const design = readDesign({
      ...defaultDesign(),
      items: [{ id: 'ok', t: 'img', v: 'teddy_bear', x: 40, y: 70, s: 18, r: 0 }],
    });
    expect(design.items[0]?.v).toBe('teddy_bear');
    expect(stickerSrc('teddy_bear')).toBe('/stickers/teddy_bear.svg');
  });

  it('refuses to interpolate an unknown sticker into SVG markup', () => {
    expect(stickerImageMarkup({ t: 'img', v: 'snowflake" onload="alert(1)', x: 40, y: 70, s: 18, r: 0 })).toBe('');
    expect(stickerImageMarkup({ t: 'img', v: 'bell', x: 30, y: 60, s: 16, r: 8 })).toContain('/stickers/bell.svg');
  });

  it('keeps pre-reveal wrapping generic', () => {
    const wrap = readWrapPreview({
      paper: 'stripe',
      ribbon: 'twine',
      color: 'gold',
      tag: true,
      tape: true,
      words: 'do not shake',
      to: 'For Maya',
      from: 'Alex Secret',
      items: [
        { id: 'wrap-sticker', t: 'img', v: 'bell', x: 30, y: 60, s: 16, r: 8 },
        { id: 'wrap-pic', t: 'pic', v: 'rooms/room-1/assignment-1/wrap.png', x: 40, y: 80, s: 20, r: 0 },
      ],
    });

    expect(wrap.paper).toBe('stripe');
    expect(wrap.to).toBe('For you');
    expect(wrap.from).toBe('From me');
    expect(wrap.items).toEqual([{ id: 'wrap-sticker', t: 'img', v: 'bell', x: 30, y: 60, s: 16, r: 8 }]);
  });
});
