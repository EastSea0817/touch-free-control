// Moves and clicks the REAL Windows mouse through user32.dll (via koffi, no
// compiler needed). On other systems it only logs, so the app still opens
// for development.
//
// Why moves go through mouse_event and not only SetCursorPos (Ben's test,
// 2026-12-06: "the cursor keeps disappearing until I touch the screen or move
// my wireless mouse"): Windows hides the pointer after touch input, and with
// "Hide pointer while typing". SetCursorPos moves the pointer but does NOT
// count as mouse input, so it stays hidden. A mouse_event MOVE is real mouse
// input, so Windows shows the pointer again, exactly like a hand-held mouse.
// SetCursorPos then places it on the exact pixel (absolute mouse_event
// coordinates are rounded to 1/65535 of the screen).

const isWindows = process.platform === 'win32';

const MOUSEEVENTF = { MOVE: 0x0001, ABSOLUTE: 0x8000, VIRTUALDESK: 0x4000 };
const SM = { XVIRTUALSCREEN: 76, YVIRTUALSCREEN: 77, CXVIRTUALSCREEN: 78, CYVIRTUALSCREEN: 79 };

let api = null;
if (isWindows) {
  const koffi = require('koffi');
  const user32 = koffi.load('user32.dll');
  api = {
    SetCursorPos: user32.func('bool __stdcall SetCursorPos(int x, int y)'),
    mouse_event: user32.func('void __stdcall mouse_event(uint32 flags, uint32 dx, uint32 dy, uint32 data, uintptr extra)'),
    GetSystemMetrics: user32.func('int __stdcall GetSystemMetrics(int index)'),
  };
}

const FLAGS = {
  left: { down: 0x0002, up: 0x0004 },
  right: { down: 0x0008, up: 0x0010 },
};

/**
 * Physical pixel -> mouse_event absolute units (0..65535 across ALL monitors).
 * Pure, so it is unit-tested (tests/mouseAbsolute.test.js).
 */
function toAbsolute(x, y, vs) {
  const clamp = (v) => Math.min(65535, Math.max(0, Math.round(v)));
  return {
    dx: clamp(((x - vs.x) * 65535) / Math.max(1, vs.width - 1)),
    dy: clamp(((y - vs.y) * 65535) / Math.max(1, vs.height - 1)),
  };
}

function virtualScreen() {
  return {
    x: api.GetSystemMetrics(SM.XVIRTUALSCREEN),
    y: api.GetSystemMetrics(SM.YVIRTUALSCREEN),
    width: api.GetSystemMetrics(SM.CXVIRTUALSCREEN),
    height: api.GetSystemMetrics(SM.CYVIRTUALSCREEN),
  };
}

function move(x, y) {
  if (!api) return false;
  const px = Math.round(x);
  const py = Math.round(y);
  const a = toAbsolute(px, py, virtualScreen());
  api.mouse_event(MOUSEEVENTF.MOVE | MOUSEEVENTF.ABSOLUTE | MOUSEEVENTF.VIRTUALDESK, a.dx, a.dy, 0, 0);
  return api.SetCursorPos(px, py);
}

function click(button = 'left') {
  const f = FLAGS[button] || FLAGS.left;
  if (!api) {
    console.log(`[mouse] ${button} click (not Windows, ignored)`);
    return false;
  }
  api.mouse_event(f.down, 0, 0, 0, 0);
  api.mouse_event(f.up, 0, 0, 0, 0);
  return true;
}

const WHEEL = 0x0800;
const WHEEL_DELTA = 120;

/** Mouse wheel. dir = +1 scroll down, -1 scroll up. notches = clicks of the wheel. */
function wheelData(dir, notches = 3) {
  // Windows: positive = away from the user (up). Down = negative, sent as uint32.
  return (-Math.sign(dir) * WHEEL_DELTA * notches) >>> 0;
}

function scroll(dir, notches = 3) {
  if (!api) {
    console.log(`[mouse] scroll ${dir > 0 ? 'down' : 'up'} (not Windows, ignored)`);
    return false;
  }
  api.mouse_event(WHEEL, 0, 0, wheelData(dir, notches), 0);
  return true;
}

module.exports = { move, click, scroll, wheelData, toAbsolute, supported: isWindows };
