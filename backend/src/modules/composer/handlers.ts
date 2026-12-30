import { randomUUID } from 'node:crypto';
import { parseGiftDesign, pictureKeys } from './design';
import type { ApiResult, CardRecord, ComposerDeps, MediaKind } from './types';
import {
  buildObjectKey,
  validateDraftText,
  validateUploadedObject,
  validateUploadParams,
} from './validation';

const UPLOAD_URL_TTL_SECONDS = 300; // 5 minutes
const PREVIEW_URL_TTL_SECONDS = 300; // 5 minutes
/** Bound HeadObject fan-out so a fully decorated card cannot open 49 S3 calls at once. */
export const SEAL_S3_CONCURRENCY = 6;

export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let next = 0;
  const workerCount = Math.max(1, Math.min(limit, items.length));
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (next < items.length) {
        const index = next;
        next += 1;
        results[index] = await mapper(items[index], index);
      }
    })
  );
  return results;
}

function uniqueKeys(keys: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const key of keys) {
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(key);
  }
  return unique;
}

function blankCard(
  roomId: string,
  assignmentId: string,
  giverId: string,
  recipientId: string,
  nowIso: string
): CardRecord {
  return {
    assignmentId,
    roomId,
    giverId,
    recipientId,
    title: '',
    letter: '',
    promptUsed: null,
    photoKey: null,
    photoMime: null,
    pendingPhotoKey: null,
    audioKey: null,
    audioMime: null,
    status: 'DRAFT',
    version: 0,
    updatedAt: nowIso,
    sealedAt: null,
    design: null,
  };
}

async function decorPreviewUrls(
  card: CardRecord,
  deps: ComposerDeps
): Promise<Record<string, string>> {
  const urls: Record<string, string> = {};
  if (!deps.storage.createPresignedGetUrl) return urls;
  for (const key of pictureKeys(card.design ?? null)) {
    urls[key] = await deps.storage.createPresignedGetUrl(key, PREVIEW_URL_TTL_SECONDS);
  }
  return urls;
}

function errorResponse(statusCode: number, message: string, code?: string): ApiResult {
  return { statusCode, body: code ? { message, code } : { message } };
}

/**
 * GET /rooms/{id}/me/draft
 * Always resolves the caller's current active assignment on the server.
 * If reassigned after a dropout, returns a fresh blank draft tied to the new assignmentId.
 */
export async function getDraft(
  input: { roomId: string; userId: string },
  deps: ComposerDeps
): Promise<ApiResult> {
  const assignment = await deps.repo.getActiveAssignment(input.roomId, input.userId);
  if (!assignment) {
    return errorResponse(403, 'You do not have an active assignment in this room.', 'NO_ASSIGNMENT');
  }

  const nowIso = (deps.now ?? (() => new Date()))().toISOString();
  const existing = await deps.repo.getCard(input.roomId, assignment.assignmentId);
  const card =
    existing ??
    blankCard(input.roomId, assignment.assignmentId, assignment.giverId, assignment.recipientId, nowIso);

  let photoPreviewUrl: string | null = null;
  const displayKey = card.photoKey ?? card.pendingPhotoKey;
  if (displayKey && deps.storage.createPresignedGetUrl) {
    photoPreviewUrl = await deps.storage.createPresignedGetUrl(displayKey, PREVIEW_URL_TTL_SECONDS);
  }

  return {
    statusCode: 200,
    body: {
      card,
      recipientName: assignment.recipientName,
      recipientWishlist: assignment.recipientWishlist,
      photoPreviewUrl,
      decorPreviewUrls: await decorPreviewUrls(card, deps),
    },
  };
}

/**
 * PUT /rooms/{id}/me/draft
 * Rejects stale assignmentId or sealed cards with 409 Conflict.
 */
export async function saveDraft(
  input: {
    roomId: string;
    userId: string;
    body: {
      assignmentId?: unknown;
      title?: unknown;
      letter?: unknown;
      promptUsed?: unknown;
      pendingPhotoKey?: unknown;
      photoMime?: unknown;
      design?: unknown;
    };
  },
  deps: ComposerDeps
): Promise<ApiResult> {
  const assignment = await deps.repo.getActiveAssignment(input.roomId, input.userId);
  if (!assignment) {
    return errorResponse(403, 'You do not have an active assignment in this room.', 'NO_ASSIGNMENT');
  }

  if (input.body.assignmentId !== assignment.assignmentId) {
    return errorResponse(
      409,
      'Your recipient assignment has changed. Refresh to continue.',
      'STALE_ASSIGNMENT'
    );
  }

  const textError = validateDraftText(input.body.title, input.body.letter);
  if (textError) {
    return errorResponse(400, textError);
  }

  const existing = await deps.repo.getCard(input.roomId, assignment.assignmentId);
  if (existing?.status === 'SEALED') {
    return errorResponse(409, 'This card is already sealed and cannot be edited.', 'ALREADY_SEALED');
  }

  // Only allow referencing keys under this exact room + assignment prefix
  const expectedPrefix = `rooms/${input.roomId}/${assignment.assignmentId}/`;
  let nextPendingKey: string | null = existing?.pendingPhotoKey ?? null;
  let nextPhotoMime: string | null = existing?.photoMime ?? null;

  if (input.body.pendingPhotoKey === null) {
    nextPendingKey = null;
    nextPhotoMime = null;
  } else if (typeof input.body.pendingPhotoKey === 'string') {
    if (!input.body.pendingPhotoKey.startsWith(expectedPrefix)) {
      return errorResponse(403, 'Photo key does not belong to this assignment.', 'INVALID_KEY');
    }
    nextPendingKey = input.body.pendingPhotoKey;
    nextPhotoMime = typeof input.body.photoMime === 'string' ? input.body.photoMime : nextPhotoMime;
  }

  // Design is optional. Omitting it keeps the stored design so older clients cannot wipe it.
  let nextDesign = existing?.design ?? null;
  if (input.body.design !== undefined) {
    const parsed = parseGiftDesign(input.body.design, expectedPrefix);
    if (typeof parsed === 'string') return errorResponse(400, parsed, 'INVALID_DESIGN');
    if (parsed) nextDesign = parsed;
  }

  const nowIso = (deps.now ?? (() => new Date()))().toISOString();
  const expectedVersion = existing?.version ?? 0;

  const updated: CardRecord = {
    ...(existing ??
      blankCard(input.roomId, assignment.assignmentId, assignment.giverId, assignment.recipientId, nowIso)),
    title: input.body.title as string,
    letter: input.body.letter as string,
    promptUsed: typeof input.body.promptUsed === 'string' ? input.body.promptUsed : null,
    pendingPhotoKey: nextPendingKey,
    photoMime: nextPhotoMime,
    design: nextDesign,
    version: expectedVersion + 1,
    updatedAt: nowIso,
  };

  const saved = await deps.repo.putDraftConditional(updated, expectedVersion);
  if (!saved) {
    return errorResponse(409, 'Draft changed concurrently or was already sealed.', 'VERSION_CONFLICT');
  }

  return { statusCode: 200, body: updated };
}

/**
 * POST /rooms/{id}/me/upload
 * Validates type/size, binds a random S3 key to the active assignmentId, and returns a presigned PUT URL.
 * Works for both photos (<= 5 MB) and optional bonus audio notes (<= 2 MB).
 */
export async function createUploadUrl(
  input: {
    roomId: string;
    userId: string;
    body: {
      assignmentId?: unknown;
      mediaKind?: unknown;
      contentType?: unknown;
      sizeBytes?: unknown;
    };
  },
  deps: ComposerDeps
): Promise<ApiResult> {
  const assignment = await deps.repo.getActiveAssignment(input.roomId, input.userId);
  if (!assignment) {
    return errorResponse(403, 'You do not have an active assignment in this room.', 'NO_ASSIGNMENT');
  }

  if (input.body.assignmentId !== assignment.assignmentId) {
    return errorResponse(
      409,
      'Your recipient assignment has changed. Refresh to continue.',
      'STALE_ASSIGNMENT'
    );
  }

  const paramError = validateUploadParams(
    input.body.mediaKind,
    input.body.contentType,
    input.body.sizeBytes
  );
  if (paramError) {
    return errorResponse(400, paramError);
  }

  const existing = await deps.repo.getCard(input.roomId, assignment.assignmentId);
  if (existing?.status === 'SEALED') {
    return errorResponse(409, 'Sealed cards cannot be modified.', 'ALREADY_SEALED');
  }

  const mediaKind = input.body.mediaKind as MediaKind;
  const contentType = input.body.contentType as string;
  const now = (deps.now ?? (() => new Date()))();
  const id = (deps.uuid ?? randomUUID)();
  const objectKey = buildObjectKey(input.roomId, assignment.assignmentId, contentType, id);

  const expectedVersion = existing?.version ?? 0;
  const baseCard =
    existing ??
    blankCard(
      input.roomId,
      assignment.assignmentId,
      assignment.giverId,
      assignment.recipientId,
      now.toISOString()
    );

  const updated: CardRecord = {
    ...baseCard,
    // Decor uploads must not replace the cover photo key.
    pendingPhotoKey: mediaKind === 'photo' ? objectKey : baseCard.pendingPhotoKey,
    photoMime: mediaKind === 'photo' ? contentType : baseCard.photoMime,
    audioKey: mediaKind === 'audio' ? objectKey : baseCard.audioKey,
    audioMime: mediaKind === 'audio' ? contentType : baseCard.audioMime,
    version: expectedVersion + 1,
    updatedAt: now.toISOString(),
  };

  const saved = await deps.repo.putDraftConditional(updated, expectedVersion);
  if (!saved) {
    return errorResponse(409, 'Draft changed concurrently or was already sealed.', 'VERSION_CONFLICT');
  }

  const uploadUrl = await deps.storage.createPresignedPutUrl(
    objectKey,
    contentType,
    UPLOAD_URL_TTL_SECONDS
  );

  // Never log uploadUrl, letter content, or user names.
  return {
    statusCode: 200,
    body: {
      uploadUrl,
      objectKey,
      expiresAt: new Date(now.getTime() + UPLOAD_URL_TTL_SECONDS * 1000).toISOString(),
    },
  };
}

/**
 * POST /rooms/{id}/me/seal
 * Validates active assignment, verifies any uploaded S3 object via HeadObject,
 * and permanently seals the card (late sealing after reveal time is intentionally allowed).
 */
export async function sealCard(
  input: {
    roomId: string;
    userId: string;
    body: { assignmentId?: unknown };
  },
  deps: ComposerDeps
): Promise<ApiResult> {
  const assignment = await deps.repo.getActiveAssignment(input.roomId, input.userId, {
    includeRecipientProfile: false,
  });
  if (!assignment) {
    return errorResponse(403, 'You do not have an active assignment in this room.', 'NO_ASSIGNMENT');
  }

  if (input.body.assignmentId !== assignment.assignmentId) {
    return errorResponse(
      409,
      'Your recipient assignment has changed. Refresh to write for your new match.',
      'STALE_ASSIGNMENT'
    );
  }

  const existing = await deps.repo.getCard(input.roomId, assignment.assignmentId);
  if (!existing) {
    return errorResponse(400, 'Please write a title and letter before sealing.');
  }
  if (
    existing.roomId !== input.roomId ||
    existing.assignmentId !== assignment.assignmentId ||
    existing.giverId !== input.userId ||
    existing.recipientId !== assignment.recipientId
  ) {
    return errorResponse(403, 'This card does not belong to your current assignment.', 'INVALID_CARD');
  }
  if (existing.status === 'SEALED') {
    return errorResponse(409, 'This card is already sealed.', 'ALREADY_SEALED');
  }
  if (!existing.title.trim() || !existing.letter.trim()) {
    return errorResponse(400, 'Please add both a title and a letter before sealing.');
  }

  const expectedPrefix = `rooms/${input.roomId}/${assignment.assignmentId}/`;
  const decorKeys = pictureKeys(existing.design ?? null);
  for (const key of decorKeys) {
    if (!key.startsWith(expectedPrefix)) {
      return errorResponse(403, 'A picture does not belong to this gift.', 'INVALID_KEY');
    }
  }
  if (existing.pendingPhotoKey && !existing.pendingPhotoKey.startsWith(expectedPrefix)) {
    return errorResponse(403, 'Photo key does not belong to this assignment.', 'INVALID_KEY');
  }

  // Verify uploaded objects in S3 before sealing. Deduplicate overlapping photo/decor keys
  // and bound concurrency so validation stays complete without a serial HeadObject chain.
  const keysToCheck = uniqueKeys([existing.pendingPhotoKey, ...decorKeys]);
  const metadata = await mapWithConcurrency(keysToCheck, SEAL_S3_CONCURRENCY, (key) =>
    deps.storage.headObject(key)
  );
  const metaByKey = new Map(keysToCheck.map((key, index) => [key, metadata[index]]));

  let verifiedPhotoKey = existing.photoKey;
  let verifiedPhotoMime = existing.photoMime;
  if (existing.pendingPhotoKey) {
    const meta = metaByKey.get(existing.pendingPhotoKey) ?? null;
    if (!meta) {
      return errorResponse(
        400,
        'Photo upload did not complete. Please retry or remove the photo before sealing.',
        'MISSING_UPLOAD'
      );
    }
    const metaError = validateUploadedObject(meta, 'photo');
    if (metaError) {
      return errorResponse(400, metaError, 'INVALID_UPLOAD');
    }
    verifiedPhotoKey = existing.pendingPhotoKey;
    verifiedPhotoMime = meta.contentType;
  }

  for (const key of uniqueKeys(decorKeys)) {
    const meta = metaByKey.get(key) ?? null;
    if (!meta) {
      return errorResponse(400, 'A decoration picture did not finish uploading. Please retry or remove it before sealing.', 'MISSING_UPLOAD');
    }
    const metaError = validateUploadedObject(meta, 'decor');
    if (metaError) return errorResponse(400, metaError, 'INVALID_UPLOAD');
  }

  const nowIso = (deps.now ?? (() => new Date()))().toISOString();
  const sealed: CardRecord = {
    ...existing,
    photoKey: verifiedPhotoKey,
    photoMime: verifiedPhotoMime,
    pendingPhotoKey: null,
    status: 'SEALED',
    version: existing.version + 1,
    updatedAt: nowIso,
    sealedAt: nowIso,
  };

  const committed = await deps.repo.sealCardConditional(sealed, existing.version);
  if (!committed) {
    return errorResponse(409, 'Card changed concurrently or was already sealed.', 'VERSION_CONFLICT');
  }

  return { statusCode: 200, body: { card: sealed } };
}
