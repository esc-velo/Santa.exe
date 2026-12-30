const STAGE_PREFIX = 'coatloop:reveal:';

export function revealStageKey(roomId: string, userId: string): string {
  return `${STAGE_PREFIX}${roomId}:${userId}`;
}

function validStage(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 6;
}

export function readRevealStage(roomId: string, userId: string): number {
  if (!roomId || !userId) return 0;
  try {
    const n = Number(localStorage.getItem(revealStageKey(roomId, userId)));
    return validStage(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function saveRevealStage(roomId: string, userId: string, stage: number) {
  if (!roomId || !userId) return;
  try {
    const next = Math.max(readRevealStage(roomId, userId), stage);
    localStorage.setItem(revealStageKey(roomId, userId), String(next));
  } catch {
    // Private mode: the page still works, it just cannot resume mid-way.
  }
}
