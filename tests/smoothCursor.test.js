import { describe, it, expect } from 'vitest';
import { glideStep, GLIDE_MS } from '../src/ui/cursorOverlay.js';
import { createInputEngine, EXTRA_LOCK_MS } from '../src/core/inputEngine.js';

describe('smooth cursor drawing (Ben, Dec 13: cursor stutters)', () => {
  it('glides part of the way each screen refresh instead of jumping', () => {
    const p = glideStep({ x: 0, y: 0 }, { x: 100, y: 0 }, 16);
    expect(p.x).toBeGreaterThan(10);
    expect(p.x).toBeLessThan(60);
  });
  it('arrives within about 400 ms at 60 Hz and then stops exactly', () => {
    let p = { x: 0, y: 0 };
    for (let i = 0; i < 25; i++) p = glideStep(p, { x: 100, y: 50 }, 16);
    expect(p).toEqual({ x: 100, y: 50 });
  });
  it('first position is drawn as is', () => {
    expect(glideStep(null, { x: 5, y: 7 }, 16)).toEqual({ x: 5, y: 7 });
  });
  it('glide is short (under 60 ms time constant) so the cursor does not feel late', () => {
    expect(GLIDE_MS).toBeLessThanOrEqual(60);
  });
});

describe('talking does not freeze the cursor', () => {
  it('lock delay is long enough to ignore a syllable, short enough for a real scroll hold (300 ms)', () => {
    expect(EXTRA_LOCK_MS).toBeGreaterThanOrEqual(150);
    expect(EXTRA_LOCK_MS).toBeLessThan(300);
  });
});
