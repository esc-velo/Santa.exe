import { describe, expect, it } from 'vitest';
import { GetCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import {
  createDynamoComposerRepository,
  getSharedComposerDocClient,
  getSharedComposerS3Client,
} from './awsAdapters';
import type { StoredDecorItem, StoredGiftDesign } from './design';
import { SEAL_S3_CONCURRENCY, saveDraft, sealCard } from './handlers';
import type {
  ActiveAssignment,
  CardRecord,
  ComposerDeps,
  ComposerRepository,
  MediaStorage,
  ObjectMetadata,
} from './types';
import { PHOTO_MAX_BYTES } from './validation';

const ALICE_TO_BOB: ActiveAssignment = {
  assignmentId: 'assign-alice-bob',
  giverId: 'alice',
  recipientId: 'bob',
  recipientName: 'Bob',
  recipientWishlist: 'Coffee and postcards',
};

const PREFIX = 'rooms/room-1/assign-alice-bob/';
const JPEG: ObjectMetadata = { contentLength: 12_000, contentType: 'image/jpeg' };

function pic(id: string, key: string): StoredDecorItem {
  return { id, t: 'pic', v: key, x: 40, y: 50, s: 20, r: 0 };
}

function designWith(cardKeys: string[], wrapKeys: string[]): StoredGiftDesign {
  return {
    v: 1,
    cardId: 'hol-fir',
    letterFont: 'caveat',
    ink: 'forest',
    items: cardKeys.map((key, index) => pic(`c${index}`, key)),
    wrap: {
      paper: 'stripe',
      ribbon: 'twine',
      color: 'gold',
      tag: true,
      tape: true,
      words: 'open me',
      to: 'Bob',
      from: 'Alice',
      items: wrapKeys.map((key, index) => pic(`w${index}`, key)),
    },
  };
}

function createSealHarness(options?: {
  delayMs?: number;
  failKeys?: Set<string>;
  throwOnHead?: boolean;
}) {
  const cards = new Map<string, CardRecord>();
  const objects = new Map<string, ObjectMetadata>();
  const headCalls: string[] = [];
  const assignmentLookups: Array<{ includeRecipientProfile?: boolean } | undefined> = [];
  let inFlight = 0;
  let maxInFlight = 0;

  const repo: ComposerRepository = {
    async getActiveAssignment(roomId, giverId, lookup) {
      assignmentLookups.push(lookup);
      if (giverId !== 'alice' || roomId !== 'room-1') return null;
      return ALICE_TO_BOB;
    },
    async getCard(roomId, assignmentId) {
      return cards.get(`${roomId}#${assignmentId}`) ?? null;
    },
    async putDraftConditional(card, expectedVersion) {
      const key = `${card.roomId}#${card.assignmentId}`;
      const current = cards.get(key);
      if (current?.status === 'SEALED') return false;
      if ((current?.version ?? 0) !== expectedVersion) return false;
      cards.set(key, { ...card });
      return true;
    },
    async sealCardConditional(card, expectedVersion) {
      const key = `${card.roomId}#${card.assignmentId}`;
      const current = cards.get(key);
      if (!current || current.status !== 'DRAFT' || current.version !== expectedVersion) {
        return false;
      }
      cards.set(key, { ...card });
      return true;
    },
  };

  const storage: MediaStorage = {
    async createPresignedPutUrl(objectKey) {
      return `https://s3.example.com/put/${objectKey}?sig=fake`;
    },
    async headObject(objectKey) {
      headCalls.push(objectKey);
      if (options?.failKeys?.has(objectKey)) {
        throw new Error('S3 HeadObject failed');
      }
      if (options?.throwOnHead) {
        throw new Error('S3 HeadObject failed');
      }
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      try {
        if (options?.delayMs) {
          await new Promise((resolve) => setTimeout(resolve, options.delayMs));
        }
        return objects.get(objectKey) ?? null;
      } finally {
        inFlight -= 1;
      }
    },
  };

  const deps: ComposerDeps = {
    repo,
    storage,
    now: () => new Date('2026-12-20T12:00:00.000Z'),
  };

  return {
    deps,
    cards,
    objects,
    headCalls,
    assignmentLookups,
    get maxInFlight() {
      return maxInFlight;
    },
  };
}

async function saveReadyDraft(
  deps: ComposerDeps,
  extras?: { pendingPhotoKey?: string; design?: StoredGiftDesign }
) {
  const saved = await saveDraft(
    {
      roomId: 'room-1',
      userId: 'alice',
      body: {
        assignmentId: 'assign-alice-bob',
        title: 'Ready to seal',
        letter: 'A complete letter for Bob.',
        pendingPhotoKey: extras?.pendingPhotoKey,
        photoMime: extras?.pendingPhotoKey ? 'image/jpeg' : undefined,
        design: extras?.design,
      },
    },
    deps
  );
  expect(saved.statusCode).toBe(200);
}

async function seal(deps: ComposerDeps) {
  return sealCard(
    { roomId: 'room-1', userId: 'alice', body: { assignmentId: 'assign-alice-bob' } },
    deps
  );
}

describe('Seal performance optimisation', () => {
  it('reuses DynamoDB and S3 SDK clients across factory calls', () => {
    const firstDoc = getSharedComposerDocClient('ap-south-1');
    const secondDoc = getSharedComposerDocClient('ap-south-1');
    const firstS3 = getSharedComposerS3Client('ap-south-1');
    const secondS3 = getSharedComposerS3Client('ap-south-1');
    expect(secondDoc).toBe(firstDoc);
    expect(secondS3).toBe(firstS3);

    createDynamoComposerRepository({ tableName: 'MemoryExchangeTable' });
    createDynamoComposerRepository({ tableName: 'MemoryExchangeTable' });
    expect(getSharedComposerDocClient('ap-south-1')).toBe(firstDoc);
  });

  it('skips the recipient MEMBER lookup during seal assignment resolution', async () => {
    const sent: Array<{ SK?: string }> = [];
    const client = {
      send: async (command: unknown) => {
        if (!(command instanceof GetCommand)) throw new Error('Unexpected command');
        const key = command.input.Key as { SK?: string };
        sent.push(key);
        if (key.SK === 'ASSIGN#GIVER#alice') {
          return {
            Item: {
              assignmentId: 'assign-alice-bob',
              giverId: 'alice',
              recipientId: 'bob',
              status: 'ACTIVE',
            },
          };
        }
        if (key.SK === 'MEMBER#bob') {
          return { Item: { displayName: 'Bob', wishlist: 'Coffee' } };
        }
        return { Item: undefined };
      },
    } as unknown as DynamoDBDocumentClient;

    const repo = createDynamoComposerRepository({ tableName: 'MemoryExchangeTable', client });

    const withProfile = await repo.getActiveAssignment('room-1', 'alice');
    expect(withProfile?.recipientName).toBe('Bob');
    expect(sent.map((key) => key.SK)).toEqual(['ASSIGN#GIVER#alice', 'MEMBER#bob']);

    sent.length = 0;
    const sealLookup = await repo.getActiveAssignment('room-1', 'alice', {
      includeRecipientProfile: false,
    });
    expect(sealLookup?.assignmentId).toBe('assign-alice-bob');
    expect(sealLookup?.recipientId).toBe('bob');
    expect(sent.map((key) => key.SK)).toEqual(['ASSIGN#GIVER#alice']);
  });

  it('seals a card with no photo or decoration objects', async () => {
    const harness = createSealHarness();
    await saveReadyDraft(harness.deps);

    const result = await seal(harness.deps);
    expect(result.statusCode).toBe(200);
    expect((result.body as { card: CardRecord }).card.status).toBe('SEALED');
    expect(harness.headCalls).toEqual([]);
    expect(harness.assignmentLookups.at(-1)).toEqual({ includeRecipientProfile: false });
  });

  it('seals a card with one cover photo after validating that object', async () => {
    const harness = createSealHarness();
    const photoKey = `${PREFIX}cover.jpg`;
    await saveReadyDraft(harness.deps, { pendingPhotoKey: photoKey });
    harness.objects.set(photoKey, JPEG);

    const result = await seal(harness.deps);
    expect(result.statusCode).toBe(200);
    expect((result.body as { card: CardRecord }).card.photoKey).toBe(photoKey);
    expect(harness.headCalls).toEqual([photoKey]);
  });

  it('validates multiple decoration objects before sealing', async () => {
    const harness = createSealHarness();
    const cardKey = `${PREFIX}card-1.png`;
    const wrapKey = `${PREFIX}wrap-1.webp`;
    await saveReadyDraft(harness.deps, { design: designWith([cardKey], [wrapKey]) });
    harness.objects.set(cardKey, { contentLength: 8000, contentType: 'image/png' });
    harness.objects.set(wrapKey, { contentLength: 9000, contentType: 'image/webp' });

    const result = await seal(harness.deps);
    expect(result.statusCode).toBe(200);
    expect(harness.headCalls.sort()).toEqual([cardKey, wrapKey].sort());
  });

  it('deduplicates overlapping card, wrap, and cover photo keys', async () => {
    const harness = createSealHarness();
    const sharedKey = `${PREFIX}shared.jpg`;
    const uniqueKey = `${PREFIX}unique.png`;
    await saveReadyDraft(harness.deps, {
      pendingPhotoKey: sharedKey,
      design: designWith([sharedKey, uniqueKey], [sharedKey]),
    });
    harness.objects.set(sharedKey, JPEG);
    harness.objects.set(uniqueKey, { contentLength: 4000, contentType: 'image/png' });

    const result = await seal(harness.deps);
    expect(result.statusCode).toBe(200);
    expect(harness.headCalls.sort()).toEqual([sharedKey, uniqueKey].sort());
  });

  it('seals the maximum supported picture count without exceeding the concurrency limit', async () => {
    const harness = createSealHarness({ delayMs: 15 });
    const cardKeys = Array.from({ length: 24 }, (_, index) => `${PREFIX}c${index}.jpg`);
    const wrapKeys = Array.from({ length: 24 }, (_, index) => `${PREFIX}w${index}.jpg`);
    const photoKey = `${PREFIX}cover.jpg`;
    await saveReadyDraft(harness.deps, {
      pendingPhotoKey: photoKey,
      design: designWith(cardKeys, wrapKeys),
    });
    harness.objects.set(photoKey, JPEG);
    for (const key of [...cardKeys, ...wrapKeys]) harness.objects.set(key, JPEG);

    const result = await seal(harness.deps);
    expect(result.statusCode).toBe(200);
    expect(harness.headCalls).toHaveLength(49);
    expect(new Set(harness.headCalls).size).toBe(49);
    expect(harness.maxInFlight).toBeGreaterThan(1);
    expect(harness.maxInFlight).toBeLessThanOrEqual(SEAL_S3_CONCURRENCY);
  });

  it('rejects sealing when S3 validation fails', async () => {
    const harness = createSealHarness({ throwOnHead: true });
    const photoKey = `${PREFIX}cover.jpg`;
    await saveReadyDraft(harness.deps, { pendingPhotoKey: photoKey });
    harness.objects.set(photoKey, JPEG);

    await expect(seal(harness.deps)).rejects.toThrow(/S3 HeadObject failed/);
    expect(harness.cards.get('room-1#assign-alice-bob')?.status).toBe('DRAFT');
  });

  it('rejects an invalid object prefix before HeadObject', async () => {
    const harness = createSealHarness();
    await saveReadyDraft(harness.deps);
    const stored = harness.cards.get('room-1#assign-alice-bob');
    expect(stored).toBeDefined();
    harness.cards.set('room-1#assign-alice-bob', {
      ...stored!,
      design: designWith(['rooms/other-room/assign-alice-bob/stolen.jpg'], []),
    });

    const result = await seal(harness.deps);
    expect(result.statusCode).toBe(403);
    expect((result.body as { code?: string }).code).toBe('INVALID_KEY');
    expect(harness.headCalls).toEqual([]);
  });

  it('rejects an incorrect MIME type or oversized object', async () => {
    const mimeHarness = createSealHarness();
    const mimeKey = `${PREFIX}bad.bin`;
    await saveReadyDraft(mimeHarness.deps, { pendingPhotoKey: mimeKey });
    mimeHarness.objects.set(mimeKey, { contentLength: 1200, contentType: 'application/pdf' });
    const mimeResult = await seal(mimeHarness.deps);
    expect(mimeResult.statusCode).toBe(400);
    expect((mimeResult.body as { code?: string }).code).toBe('INVALID_UPLOAD');

    const sizeHarness = createSealHarness();
    const sizeKey = `${PREFIX}huge.jpg`;
    await saveReadyDraft(sizeHarness.deps, { pendingPhotoKey: sizeKey });
    sizeHarness.objects.set(sizeKey, {
      contentLength: PHOTO_MAX_BYTES + 1,
      contentType: 'image/jpeg',
    });
    const sizeResult = await seal(sizeHarness.deps);
    expect(sizeResult.statusCode).toBe(400);
    expect((sizeResult.body as { code?: string }).code).toBe('INVALID_UPLOAD');
  });

  it('keeps the card in draft when only some objects fail validation', async () => {
    const harness = createSealHarness();
    const goodKey = `${PREFIX}good.jpg`;
    const missingKey = `${PREFIX}missing.jpg`;
    await saveReadyDraft(harness.deps, { design: designWith([goodKey], [missingKey]) });
    harness.objects.set(goodKey, JPEG);

    const result = await seal(harness.deps);
    expect(result.statusCode).toBe(400);
    expect((result.body as { code?: string }).code).toBe('MISSING_UPLOAD');
    expect(harness.cards.get('room-1#assign-alice-bob')?.status).toBe('DRAFT');
    expect(harness.headCalls.sort()).toEqual([goodKey, missingKey].sort());
  });

  it('seals successfully and rejects a duplicate seal', async () => {
    const harness = createSealHarness();
    const photoKey = `${PREFIX}cover.jpg`;
    const decorKey = `${PREFIX}decor.png`;
    await saveReadyDraft(harness.deps, {
      pendingPhotoKey: photoKey,
      design: designWith([decorKey], []),
    });
    harness.objects.set(photoKey, JPEG);
    harness.objects.set(decorKey, { contentLength: 5000, contentType: 'image/png' });

    const first = await seal(harness.deps);
    expect(first.statusCode).toBe(200);
    expect((first.body as { card: CardRecord }).card.status).toBe('SEALED');

    const second = await seal(harness.deps);
    expect(second.statusCode).toBe(409);
    expect((second.body as { code?: string }).code).toBe('ALREADY_SEALED');
  });
});
