import { describe, it, expect } from 'vitest';
import { createPractice, PRACTICE_STEPS, shouldPractice, targetAt } from '../src/desktop/practice.js';
import { clickChoiceMade } from '../src/desktop/firstRun.js';

describe('practice tutorial', () => {
  it('goes look -> click -> smaller -> rest, one step at a time', () => {
    expect(PRACTICE_STEPS.map((s) => s.id)).toEqual(['look', 'click', 'aim', 'rest']);
    const p = createPractice();
    expect(p.view().label).toBe('Practice 1 of 4');
    // clicks do not count while we only look around
    expect(p.hit(0, 'click')).toBe(false);
    [0, 1, 2].forEach((i) => p.hit(i, 'hover'));
    expect(p.view().index).toBe(0);
    expect(p.hit(3, 'hover')).toBe(true);
    expect(p.view().step.id).toBe('click');
    // hovering is not a click
    [0, 1, 2].forEach((i) => p.hit(i, 'hover'));
    expect(p.view().index).toBe(1);
    [0, 1, 2].forEach((i) => p.hit(i, 'click'));
    expect(p.view().step.id).toBe('aim');
    [0, 1, 2, 3].forEach((i) => p.hit(i, 'click'));
    expect(p.view().step.id).toBe('rest');
  });

  it('counts the same target only once and ignores bad indexes', () => {
    const p = createPractice();
    for (let k = 0; k < 10; k++) p.hit(0, 'hover');
    p.hit(9, 'hover');
    p.hit(-1, 'hover');
    expect(p.view().hits).toEqual([0]);
    expect(p.view().index).toBe(0);
  });

  it('rest step needs a pause and then a resume', () => {
    const p = createPractice();
    PRACTICE_STEPS.slice(0, 3).forEach((s) => s.spots.forEach((_, i) => p.hit(i, s.kind)));
    expect(p.observePause(false)).toBe(false);
    expect(p.observePause(true)).toBe(false);
    expect(p.view().waitingForResume).toBe(true);
    expect(p.observePause(false)).toBe(true);
    expect(p.view().done).toBe(true);
    expect(p.view().label).toBe('Practice done');
    p.reset();
    expect(p.view().index).toBe(0);
  });

  it('opens on Start until finished once', () => {
    expect(shouldPractice(false)).toBe(true);
    expect(shouldPractice(true)).toBe(false);
  });
});

describe('click choice', () => {
  it('a new user must pick a click move; a returning user keeps theirs', () => {
    expect(clickChoiceMade(false, false)).toBe(false);
    expect(clickChoiceMade(false, true)).toBe(true);
    expect(clickChoiceMade(true, false)).toBe(true);
  });
});

describe('practice dot hit test', () => {
  const look = PRACTICE_STEPS[0];
  it('finds the target under the dot (with a small margin)', () => {
    expect(targetAt(look, 0.12, 0.18, 1000, 440)).toBe(0);
    expect(targetAt(look, 0.88, 0.82, 1000, 440)).toBe(2);
    expect(targetAt(look, 0.5, 0.5, 1000, 440)).toBe(-1);
  });
  it('small targets need better aim', () => {
    const aim = PRACTICE_STEPS[2];
    // 60 px right of the first small target: outside 32+8 px
    expect(targetAt(aim, 0.15 + 60 / 1000, 0.25, 1000, 440)).toBe(-1);
    expect(targetAt(aim, 0.15 + 30 / 1000, 0.25, 1000, 440)).toBe(0);
  });
  it('rest step has no targets', () => {
    expect(targetAt(PRACTICE_STEPS[3], 0.5, 0.5, 1000, 440)).toBe(-1);
  });
});
