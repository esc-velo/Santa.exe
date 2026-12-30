import { describe, expect, it } from 'vitest';
import { canOpenComposerStep, canSealComposer, composerStepError } from './composerSteps';

describe('composer step validation', () => {
  it('lets the giver leave the card step with a chosen card', () => {
    expect(composerStepError(1, { cardId: 'hol-robin', letter: '' })).toBeNull();
    expect(canOpenComposerStep(2, 1, { cardId: 'hol-robin', letter: '' })).toBe(true);
  });

  it('requires a letter before leaving the write step or sealing', () => {
    expect(composerStepError(2, { cardId: 'hol-robin', letter: '   ' })).toBe('Write your letter before continuing.');
    expect(canOpenComposerStep(3, 2, { cardId: 'hol-robin', letter: '' })).toBe(false);
    expect(canOpenComposerStep(5, 1, { cardId: 'hol-robin', letter: '' })).toBe(false);
    expect(canSealComposer({ cardId: 'hol-robin', letter: '' })).toBe(false);
  });

  it('keeps back navigation available and allows later steps after the letter is written', () => {
    const draft = { cardId: 'hol-robin', letter: 'Merry Christmas' };
    expect(canOpenComposerStep(1, 4, draft)).toBe(true);
    expect(canOpenComposerStep(5, 4, draft)).toBe(true);
    expect(canSealComposer(draft)).toBe(true);
  });
});
