import { describe, it, expect } from 'vitest';
import { createMissions, MISSIONS, BUBBLES, bubbleLayout, abilities } from '../src/core/missions.js';
import { V063_SETTINGS as DEFAULT_SETTINGS } from './helpers/v063Settings.js'; // written for the v0.6.3 defaults

const playAll = (m) => {
  [0, 1, 2, 3].forEach((i) => m.hit(i, 'hover'));
  [0, 1, 2].forEach((i) => m.hit(i, 'click'));
  m.start(1000);
  for (let i = 0; i < BUBBLES; i++) m.hit(i, 'click', 1000 + (i + 1) * 1500);
  m.hit(0, 'rightClick');
  m.hit(0, 'click');
  m.observePause(true);
  m.observePause(false);
};

describe('practice missions checklist', () => {
  it('has the 6 missions in order, as a checklist', () => {
    expect(MISSIONS.map((x) => x.id)).toEqual(['look', 'click', 'bubbles', 'right', 'scroll', 'rest']);
    const m = createMissions();
    expect(m.view().progress).toBe('0 / 6');
  });

  it('ticks missions off one by one and times the bubble game', () => {
    const m = createMissions();
    playAll(m);
    const v = m.view();
    expect(v.finished).toBe(true);
    expect(v.progress).toBe('6 / 6');
    expect(v.lastTime).toBe(BUBBLES * 1500);
  });

  it('only the bubble on screen counts, in order', () => {
    const m = createMissions();
    m.open('bubbles');
    expect(m.hit(3, 'click', 0)).toBe(false);
    expect(m.view().count).toBe(0);
    m.hit(0, 'click', 0);
    expect(m.view().count).toBe(1);
  });

  it('hover is not a click and a click is not a right click', () => {
    const m = createMissions();
    m.hit(0, 'click');
    expect(m.view().hits).toEqual([]);
    m.open('right');
    expect(m.hit(0, 'click')).toBe(false);
    expect(m.hit(0, 'rightClick')).toBe(true);
  });

  it('a mission can be skipped (e.g. no scroll move yet) and opened again later', () => {
    const m = createMissions();
    m.open('scroll');
    m.skip();
    expect(m.view().skipped).toEqual(['scroll']);
    expect(m.view().mission.id).toBe('rest');
    m.open('scroll');
    expect(m.view().skipped).toEqual([]);
    expect(m.view().mission.id).toBe('scroll');
  });

  it('bubbles get smaller and stay inside the box', () => {
    const b = bubbleLayout(() => 0.5);
    expect(b).toHaveLength(BUBBLES);
    expect(b[0].size).toBe(120);
    expect(b[BUBBLES - 1].size).toBe(56);
    b.forEach((p) => {
      expect(p.x).toBeGreaterThan(5);
      expect(p.x).toBeLessThan(95);
    });
  });

  it('knows which extra moves the user has', () => {
    expect(abilities({ ...DEFAULT_SETTINGS, faceClickGesture: 'jawOpen' })).toEqual({ right: false, scroll: false });
    expect(abilities({ ...DEFAULT_SETTINGS, faceClickGesture: 'wink' }).right).toBe(true);
    expect(abilities({ ...DEFAULT_SETTINGS, faceClickGesture: 'jawOpen', rightClickGesture: 'mouthSmile', scrollDownGesture: 'mouthPucker' })).toEqual({ right: true, scroll: true });
  });

  it('reset starts over', () => {
    const m = createMissions();
    playAll(m);
    m.reset();
    expect(m.view().progress).toBe('0 / 6');
    expect(m.view().mission.id).toBe('look');
  });
});
