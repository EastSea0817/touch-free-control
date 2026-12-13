import { describe, it, expect } from 'vitest';
import { cameraCheck, optionLabels, howToPressText } from '../src/ui/screens/onboarding.js';

const frame = (faceWidth, nose = { x: 0.5, y: 0.5 }) => ({ face: { pose: { yaw: 0, pitch: 0, faceWidth }, landmarks: { 1: nose } } });

describe('camera check', () => {
  it('reports no face', () => {
    expect(cameraCheck({ face: null })).toEqual({ face: false, distance: null, center: null });
  });
  it('checks distance by face size', () => {
    expect(cameraCheck(frame(0.1)).distance).toBe('far');
    expect(cameraCheck(frame(0.4)).distance).toBe('ok');
    expect(cameraCheck(frame(0.9)).distance).toBe('near');
  });
  it('checks that the face is near the middle', () => {
    expect(cameraCheck(frame(0.4)).center).toBe(true);
    expect(cameraCheck(frame(0.4, { x: 0.9, y: 0.5 })).center).toBe(false);
  });
});

// Web test 2026-12-11: "Hand gestures: on" said nothing about what hand gestures do.
describe('extra option labels', () => {
  it('say on/off and explain what each option does', () => {
    const off = optionLabels({ dwellEnabled: false, handEnabled: false });
    expect(off.hand.title).toBe('Extra: hand gestures: off');
    expect(off.hand.icon).toBeTruthy();
    expect(off.dwell.icon).toBeTruthy();
    expect(off.hand.help).toMatch(/fist.*click/i);
    expect(off.hand.help).toMatch(/open palm.*pause/i);
    expect(off.dwell.help).toMatch(/still/i);
    const on = optionLabels({ dwellEnabled: true, handEnabled: true });
    expect(on.hand).toMatchObject({ on: true, title: 'Extra: hand gestures: on' });
    expect(on.dwell.on).toBe(true);
  });
});

// Web review 2026-12-11: the welcome text named "open your mouth" before the user picked any move.
describe('how-to-press hint', () => {
  const base = { faceClickGesture: 'jawOpen', dwellEnabled: true, handEnabled: false };
  it('names no face move for clicking until the user picks one: look and hold is the click', () => {
    const t = howToPressText({ ...base, faceClickEnabled: false });
    expect(t).not.toMatch(/mouth|eyebrow|wink/i);
    expect(t).toMatch(/look at it and hold the cursor still/);
  });
  it('v0.6.4 default map: says which face move scrolls and right-clicks', () => {
    const t = howToPressText({ ...base, faceClickEnabled: false, rightClickGesture: 'mouthPucker', scrollDownGesture: 'jawOpen', scrollUpGesture: 'browInnerUp' });
    expect(t).toMatch(/pucker lips = right click/);
    expect(t).toMatch(/open mouth = scroll down/);
    expect(t).toMatch(/raise eyebrows = scroll up/);
  });
  it('names the picked move once one is chosen', () => {
    const t = howToPressText({ ...base, faceClickGesture: 'browInnerUp', faceClickEnabled: true });
    expect(t).toMatch(/raise your eyebrows/);
    expect(t).not.toMatch(/pick your own/);
  });
});
