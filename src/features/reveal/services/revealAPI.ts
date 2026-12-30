import { getSessionToken, peekMockDraft, USE_MOCK } from "../../composer/composerApi";
import type { GiftResult, RevealGift, RevealSignature, RevealStatus, WrapPreview } from "../types";
import { readRevealStage, saveRevealStage } from "../revealStage";
import { defaultDesign } from "../../../design/giftDesign";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "");

/**
 * Offline demo: only when no API is configured AND we are running locally
 * (npm run dev) or the URL has ?demo=1. A production build without an API URL
 * shows a clear error instead of silently serving fake data.
 */
const MOCK =
  USE_MOCK ||
  (!API_BASE_URL && import.meta.env.DEV);

export class RevealApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

async function apiRequest<T>(roomId: string, path: string, method = "GET"): Promise<T> {
  if (!API_BASE_URL) throw new RevealApiError(0, "The AWS API URL is not configured.");

  const token = await getSessionToken();
  if (!token) throw new RevealApiError(401, "Please sign in again.");

  const response = await fetch(`${API_BASE_URL}/rooms/${encodeURIComponent(roomId)}${path}`, {
    method,
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new RevealApiError(response.status, data.message || `Request failed (${response.status})`, data.code);
  }
  return data as T;
}

// ---------------------------------------------------------------------------
// Offline demo data (?demo=1 or npm run dev with no API URL)
// ---------------------------------------------------------------------------
const DEMO_REVEAL_AT = Date.now() + 12_000;
let demoOpened = false;

const demoGift = (): RevealGift => ({
  assignmentId: "demo-assign-1",
  title: "The memories we made",
  letter:
    "I still remember those random evenings when we would sit together, laugh about absolutely nothing and somehow make the best memories.\n\nMerry Christmas!",
  photoUrl: null,
  audioUrl: null,
  opened: demoOpened,
  design: null,
  decorUrls: {},
});

// ---------------------------------------------------------------------------
// Server calls
// ---------------------------------------------------------------------------

/** Shape returned by the rooms module: GET /rooms/{id}/status. */
interface RoomsStatus {
  room: { phase: RevealStatus["phase"]; revealAt: string };
  members: { status: string }[];
  progress: { sealed: number; opened: number };
  serverTime: string;
}

export async function getRevealStatus(roomId: string): Promise<RevealStatus> {
  if (MOCK) {
    return {
      roomId,
      phase: "DRAWN",
      serverTime: new Date().toISOString(),
      revealAt: new Date(DEMO_REVEAL_AT).toISOString(),
      openedCount: demoOpened ? 3 : 2,
      totalGifts: 4,
    };
  }

  const s = await apiRequest<RoomsStatus>(roomId, "/status");
  return {
    roomId,
    phase: s.room.phase,
    serverTime: s.serverTime,
    revealAt: s.room.revealAt,
    openedCount: s.progress.opened,
    totalGifts: s.members.filter((m) => m.status === "ACTIVE").length,
  };
}

export async function getMyWrapPreview(roomId: string): Promise<WrapPreview> {
  if (MOCK) {
    const saved = peekMockDraft(roomId);
    const wrap = saved?.card.status === "SEALED" ? saved.card.design?.wrap ?? defaultDesign().wrap : defaultDesign().wrap;
    return {
      sealed: saved?.card.status === "SEALED",
      wrap: {
        paper: wrap.paper,
        ribbon: wrap.ribbon,
        color: wrap.color,
        tag: wrap.tag,
        tape: wrap.tape,
        words: wrap.words,
        to: "For you",
        from: "From me",
        items: (wrap.items ?? []).filter((item) => item.t === "img" || item.t === "txt").map((item) => ({
          id: item.id,
          t: item.t as "img" | "txt",
          v: item.v,
          x: item.x,
          y: item.y,
          s: item.s,
          r: item.r,
          ...(item.c ? { c: item.c } : {}),
        })),
      },
    };
  }

  return apiRequest<WrapPreview>(roomId, "/me/wrap");
}

export async function getMyGift(roomId: string): Promise<GiftResult> {
  if (MOCK) {
    if (Date.now() < DEMO_REVEAL_AT) return { kind: "locked" };
    const saved = peekMockDraft(roomId);
    if (saved?.card.status === "SEALED") {
      return {
        kind: "ready",
        gift: {
          assignmentId: saved.card.assignmentId,
          title: saved.card.title,
          letter: saved.card.letter,
          photoUrl: saved.photoPreviewUrl,
          audioUrl: null,
          opened: demoOpened,
          design: saved.card.design ?? null,
          decorUrls: saved.decorUrls ?? {},
        },
      };
    }
    if (saved && (saved.card.title || saved.card.letter)) return { kind: "wrapping" };
    return { kind: "ready", gift: demoGift() };
  }

  try {
    const gift = await apiRequest<RevealGift>(roomId, "/me/gift");
    return { kind: "ready", gift };
  } catch (e) {
    if (e instanceof RevealApiError) {
      if (e.code === "NOT_SEALED") return { kind: "wrapping" };
      if (e.code === "NOT_YET" || e.code === "NOT_DRAWN") return { kind: "locked" };
    }
    throw e;
  }
}

export async function openMyGift(roomId: string): Promise<void> {
  if (MOCK) {
    demoOpened = true;
    return;
  }
  await apiRequest(roomId, "/me/open", "POST");
}

export async function getMySignature(roomId: string): Promise<RevealSignature> {
  if (MOCK) return { senderName: "Rahini 🎅" };
  // No client-side gate here on purpose: the server refuses with 403 until the gift is opened.
  return apiRequest<RevealSignature>(roomId, "/me/signature");
}

// ---------------------------------------------------------------------------
// Which of the three unwrapping steps this browser last reached.
// Purely cosmetic: the server decides what the person may actually see.
// Namespaced by room AND user so two accounts on one laptop never share state.
// ---------------------------------------------------------------------------
export function readStage(roomId: string, userId: string): number {
  return readRevealStage(roomId, userId);
}

export function saveStage(roomId: string, userId: string, stage: number) {
  saveRevealStage(roomId, userId, stage);
}
