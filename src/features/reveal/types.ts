import type { GiftDesign } from "../../design/giftDesign";

export type RevealStage = "ENVELOPE" | "LETTER" | "SIGNATURE";

export interface RevealGift {
  assignmentId: string;
  title: string;
  letter: string;
  photoUrl: string | null;
  audioUrl: string | null;
  /** True when the server already has an OPEN# record for this recipient. */
  opened: boolean;
  design?: GiftDesign | null;
  decorUrls?: Record<string, string>;
}

/** Result of asking the server for the caller's gift. */
export type GiftResult =
  | { kind: "ready"; gift: RevealGift }
  | { kind: "wrapping" } // unlocked, but the Secret Santa has not sealed yet
  | { kind: "locked" }; // the server clock has not reached revealAt

export interface RevealStatus {
  roomId: string;
  phase: "LOBBY" | "DRAWN" | "REVEALED";
  serverTime: string;
  revealAt: string;
  openedCount: number;
  totalGifts: number;
}

export interface RevealSignature {
  senderName: string;
}

/** Wrapping fields the server allows before reveal. */
export interface WrapPreview {
  sealed: boolean;
  wrap: {
    paper: string;
    ribbon: string;
    color: string;
    tag: boolean;
    tape: boolean;
    words: string;
    to: string;
    from: string;
    items: Array<{ id: string; t: 'img' | 'txt'; v: string; x: number; y: number; s: number; r: number; c?: string }>;
  };
}
