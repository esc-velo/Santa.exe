export const COMPOSER_STEPS = ['Card', 'Write', 'Decorate', 'Wrap', 'Send'] as const;

export interface ComposerDraftFields {
  cardId: string;
  letter: string;
}

/** Required fields before leaving a step or sealing. Decorate and wrap stay optional. */
export function composerStepError(step: number, draft: ComposerDraftFields): string | null {
  if (!draft.cardId.trim()) return 'Choose a card before continuing.';
  if (step >= 2 && !draft.letter.trim()) return 'Write your letter before continuing.';
  return null;
}

export function canOpenComposerStep(target: number, current: number, draft: ComposerDraftFields): boolean {
  if (target < 1 || target > 5) return false;
  if (target <= current) return true;
  for (let step = current; step < target; step++) {
    if (composerStepError(step, draft)) return false;
  }
  return true;
}

export function canSealComposer(draft: ComposerDraftFields): boolean {
  return Boolean(draft.cardId.trim() && draft.letter.trim());
}
