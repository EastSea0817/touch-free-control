// The defaults up to v0.6.3 (wink click, no extra face moves). Older engine
// and mechanics tests were written for these; v0.6.4 changed the defaults to
// look-and-hold click + pucker / open mouth / raise eyebrows (tests/defaultMap.test.js).
import { DEFAULT_SETTINGS } from '../../src/core/settings.js';

export const V063_SETTINGS = Object.freeze({
  ...DEFAULT_SETTINGS,
  faceClickEnabled: true,
  faceClickGesture: 'wink',
  rightClickGesture: '',
  scrollDownGesture: '',
  scrollUpGesture: '',
});
