// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { readRevealStage, revealStageKey, saveRevealStage } from './revealStage';

describe('reveal progress restoration', () => {
  beforeEach(() => localStorage.clear());

  it('stores progress under the authenticated user and room', () => {
    saveRevealStage('room-1', 'user-a', 3);
    expect(localStorage.getItem(revealStageKey('room-1', 'user-a'))).toBe('3');
    expect(readRevealStage('room-1', 'user-a')).toBe(3);
  });

  it('does not restore another user or the old local key', () => {
    localStorage.setItem('coatloop:reveal:room-1:local', '4');
    saveRevealStage('room-1', 'user-a', 2);

    expect(readRevealStage('room-1', 'user-b')).toBe(0);
    expect(readRevealStage('room-2', 'user-a')).toBe(0);
    expect(readRevealStage('room-1', 'user-a')).toBe(2);
  });

  it('ignores a missing user id instead of falling back to local', () => {
    localStorage.setItem('coatloop:reveal:room-1:local', '5');
    expect(readRevealStage('room-1', '')).toBe(0);
  });
});
