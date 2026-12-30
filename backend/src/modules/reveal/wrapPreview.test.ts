import { describe, expect, it, beforeEach, vi } from 'vitest';
import { getGift, getWrapPreview } from './handlers';
import { parseGiftDesign } from '../composer/design';
import type { RevealCard, RevealDeps } from './types';

const designedCard: RevealCard = {
  assignmentId: 'assignment-1',
  roomId: 'room-1',
  giverId: 'giver-1',
  recipientId: 'recipient-1',
  title: 'A little surprise',
  letter: 'Happy holidays!',
  photoKey: 'rooms/room-1/assignment-1/photo.jpg',
  photoMime: 'image/jpeg',
  audioKey: null,
  audioMime: null,
  status: 'SEALED',
  sealedAt: '2026-12-20T00:00:00.000Z',
  design: {
    v: 1,
    cardId: 'hol-fir',
    letterFont: 'caveat',
    ink: 'forest',
    items: [
      { id: 'card-sticker', t: 'img', v: 'snowflake', x: 40, y: 70, s: 18, r: 0 },
      { id: 'card-pic', t: 'pic', v: 'rooms/room-1/assignment-1/secret.png', x: 50, y: 90, s: 30, r: 0 },
    ],
    wrap: {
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
        { id: 'bad-sticker', t: 'img', v: 'javascript:alert(1)', x: 20, y: 20, s: 12, r: 0 },
      ],
    },
  },
};

function depsFor(card: RevealCard, phase: string, revealAt: string): RevealDeps {
  return {
    repo: {
      getRecipientAssignment: vi.fn().mockResolvedValue({
        assignmentId: 'assignment-1',
        giverId: 'giver-1',
        recipientId: 'recipient-1',
      }),
      getCard: vi.fn().mockResolvedValue(card),
      getOpening: vi.fn().mockResolvedValue(null),
      putOpeningIfAbsent: vi.fn().mockResolvedValue(true),
      getRoomMeta: vi.fn().mockResolvedValue({ phase, revealAt }),
      markRevealed: vi.fn().mockResolvedValue(undefined),
      getSenderProfile: vi.fn().mockResolvedValue({ userId: 'giver-1', displayName: 'Alex' }),
    },
    storage: {
      createPresignedGetUrl: vi.fn().mockResolvedValue('https://signed.example/private'),
    },
    now: () => new Date('2026-12-20T00:00:00.000Z'),
  };
}

describe('safe wrapping preview', () => {
  let locked: RevealDeps;

  beforeEach(() => {
    locked = depsFor(designedCard, 'DRAWN', '2026-12-25T00:00:00.000Z');
  });

  it('returns only whitelisted wrapping fields before reveal', async () => {
    const result = await getWrapPreview(locked, 'room-1', 'recipient-1');
    const body = result.body as { sealed: boolean; wrap: Record<string, unknown> };

    expect(result.statusCode).toBe(200);
    expect(body.sealed).toBe(true);
    expect(body.wrap).toMatchObject({
      paper: 'stripe',
      ribbon: 'twine',
      color: 'gold',
      tag: true,
      tape: true,
      words: 'do not shake',
      to: 'For you',
      from: 'From me',
    });
    expect(body.wrap.items).toEqual([
      { id: 'wrap-sticker', t: 'img', v: 'bell', x: 30, y: 60, s: 16, r: 8 },
    ]);
  });

  it('does not leak letter, card, sender or private asset data before reveal', async () => {
    const preview = await getWrapPreview(locked, 'room-1', 'recipient-1');
    const gift = await getGift(locked, 'room-1', 'recipient-1');
    const previewJson = JSON.stringify(preview.body);

    expect(gift.statusCode).toBe(409);
    expect(gift.body).toHaveProperty('code', 'NOT_YET');
    expect(JSON.stringify(gift.body)).not.toContain('Happy holidays');
    expect(previewJson).not.toContain('Happy holidays');
    expect(previewJson).not.toContain('A little surprise');
    expect(previewJson).not.toContain('Alex');
    expect(previewJson).not.toContain('giver-1');
    expect(previewJson).not.toContain('hol-fir');
    expect(previewJson).not.toContain('snowflake');
    expect(previewJson).not.toContain('secret.png');
    expect(previewJson).not.toContain('wrap.png');
    expect(previewJson).not.toContain('https://signed.example/private');
    expect(previewJson).not.toContain('javascript:');
    expect(locked.storage.createPresignedGetUrl).not.toHaveBeenCalled();
  });

  it('returns the complete authorized design after reveal', async () => {
    const open = depsFor(designedCard, 'REVEALED', '2026-12-19T00:00:00.000Z');
    const result = await getGift(open, 'room-1', 'recipient-1');
    const body = result.body as { letter: string; design: { cardId: string; items: unknown[]; wrap: { paper: string; items: unknown[] } }; decorUrls: Record<string, string> };

    expect(result.statusCode).toBe(200);
    expect(body.letter).toBe('Happy holidays!');
    expect(body.design.cardId).toBe('hol-fir');
    expect(body.design.wrap.paper).toBe('stripe');
    expect(body.design.items).toHaveLength(2);
    expect(body.decorUrls['rooms/room-1/assignment-1/secret.png']).toBe('https://signed.example/private');
    expect(body).not.toHaveProperty('giverId');
    expect(body).not.toHaveProperty('senderName');
  });

  it('keeps older gifts without a design field compatible', async () => {
    const older: RevealCard = { ...designedCard, design: undefined };
    const preview = await getWrapPreview(depsFor(older, 'DRAWN', '2026-12-25T00:00:00.000Z'), 'room-1', 'recipient-1');
    const gift = await getGift(depsFor(older, 'REVEALED', '2026-12-19T00:00:00.000Z'), 'room-1', 'recipient-1');

    expect(preview.statusCode).toBe(200);
    expect((preview.body as { wrap: { paper: string } }).wrap.paper).toBe('holly');
    expect(gift.statusCode).toBe(200);
    expect((gift.body as { letter: string; design: unknown }).letter).toBe('Happy holidays!');
    expect((gift.body as { design: unknown }).design).toBeNull();
  });

  it('rejects an unknown sticker id on write', () => {
    const parsed = parseGiftDesign({
      v: 1,
      cardId: 'hol-robin',
      letterFont: 'caveat',
      ink: 'soot',
      items: [{ id: 'bad', t: 'img', v: 'not_a_sticker', x: 40, y: 70, s: 18, r: 0 }],
      wrap: { paper: 'holly', ribbon: 'bow', color: 'burgundy', tag: true, tape: false, words: '', to: 'For you', from: 'From me', items: [] },
    }, 'rooms/room-1/assignment-1/');

    expect(parsed).toBe('A sticker id is invalid.');
  });
});
