import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const { toAbsolute } = createRequire(import.meta.url)('../electron/mouse.cjs');

describe('real mouse: pixel -> absolute units (keeps the pointer visible on Windows)', () => {
  const one = { x: 0, y: 0, width: 1920, height: 1080 };
  it('maps the corners of one screen to 0 and 65535', () => {
    expect(toAbsolute(0, 0, one)).toEqual({ dx: 0, dy: 0 });
    expect(toAbsolute(1919, 1079, one)).toEqual({ dx: 65535, dy: 65535 });
  });
  it('lands within one pixel when converted back', () => {
    for (const [x, y] of [[960, 540], [13, 1001], [1500, 7]]) {
      const a = toAbsolute(x, y, one);
      expect(Math.abs((a.dx * 1919) / 65535 - x)).toBeLessThan(1);
      expect(Math.abs((a.dy * 1079) / 65535 - y)).toBeLessThan(1);
    }
  });
  it('handles a second monitor on the left (negative x)', () => {
    const two = { x: -1920, y: 0, width: 3840, height: 1080 };
    expect(toAbsolute(-1920, 0, two).dx).toBe(0);
    expect(toAbsolute(0, 0, two).dx).toBe(Math.round((1920 * 65535) / 3839));
  });
  it('never goes outside 0..65535', () => {
    expect(toAbsolute(-50, 5000, one)).toEqual({ dx: 0, dy: 65535 });
  });
});
