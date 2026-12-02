import { describe, it, expect } from 'vitest';
import { createSampleTask, REPLIES, TARGETS_NEEDED, summarize, formatDuration } from '../src/core/sampleTask.js';

describe('sample task with a rest in the middle', () => {
  it('goes email -> rest -> targets -> done', () => {
    const task = createSampleTask();
    task.start(1000);
    expect(task.step).toBe('email');
    expect(task.chooseReply(REPLIES[0])).toBe(true);
    expect(task.send()).toBe(true);
    expect(task.step).toBe('rest');
    expect(task.restDone(20000)).toBe(true);
    expect(task.step).toBe('targets');
    for (let i = 0; i < TARGETS_NEEDED; i += 1) task.hit(1000 + 95000);
    expect(task.step).toBe('done');
    expect(task.summary()).toBe('finished in 1 min 35 s · rested 20 s · 3 targets, 0 misses · low-movement off');
  });

  it('cannot send before a reply is chosen', () => {
    const task = createSampleTask();
    expect(task.send()).toBe(false);
    expect(task.step).toBe('email');
    expect(task.chooseReply('something else')).toBe(false);
  });

  it('the rest can be skipped (the user decides), and that is recorded', () => {
    const task = createSampleTask();
    task.chooseReply(REPLIES[1]);
    task.send();
    expect(task.skipRest()).toBe(true);
    expect(task.state.restSkipped).toBe(true);
    expect(task.summary()).toContain('rest skipped');
  });

  it('ignores steps out of order', () => {
    const task = createSampleTask();
    expect(task.restDone(20000)).toBe(false);
    expect(task.skipRest()).toBe(false);
    expect(task.hit(0)).toBe(false);
    expect(task.setFeel('fine')).toBe(false);
    expect(task.step).toBe('email');
  });

  it('records misses, low-movement mode and how the neck feels', () => {
    const task = createSampleTask({ targetsNeeded: 1 });
    task.start(0);
    task.chooseReply(REPLIES[2]);
    task.send();
    task.restDone(25000);
    task.miss();
    task.setLowMovement(true);
    task.hit(40000);
    expect(task.setFeel('tired')).toBe(true);
    expect(task.setFeel('nope')).toBe(false);
    expect(task.summary()).toBe('finished in 40 s · rested 25 s · 1 target, 1 miss · low-movement on · neck: a bit tired');
  });

  it('start() begins a fresh run', () => {
    const task = createSampleTask();
    task.chooseReply(REPLIES[0]);
    task.send();
    task.start(5);
    expect(task.state).toMatchObject({ step: 'email', reply: null, hits: 0, startedAt: 5 });
  });

  it('formats durations and unfinished runs', () => {
    expect(formatDuration(59)).toBe('59 s');
    expect(formatDuration(125)).toBe('2 min 5 s');
    expect(summarize({ startedAt: 0, finishedAt: null, restMs: 0, restSkipped: true, hits: 0, misses: 0, lowMovement: false })).toMatch(/^not finished/);
  });
});
