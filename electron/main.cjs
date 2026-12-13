// Desktop app (Electron). Same camera + input engine as the web prototype,
// but the cursor is the REAL Windows mouse, so it works in every program.
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, ipcMain, screen, globalShortcut, session, protocol, net } = require('electron');
const mouse = require('./mouse.cjs');

let win = null;
let overlay = null; // small always-on-top "neck rest" card (overlay.html)
let ring = null; // look-and-hold progress ring around the pointer (ring.html)
const DIST = path.join(__dirname, '..', 'dist');

// The app was renamed from "Touch-free Control" to "Nohands". Keep the old
// settings folder so saved calibration and settings are not lost.
app.setPath('userData', path.join(app.getPath('appData'), 'Touch-free Control'));

// The built pages are served as app://local/... (a secure origin), so the
// camera works and MediaPipe can fetch its bundled wasm/model files.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

// Engine works in DIP (CSS pixels); SetCursorPos wants physical pixels.
function toPhysical(x, y) {
  if (process.platform === 'win32' && screen.dipToScreenPoint) return screen.dipToScreenPoint({ x, y });
  return { x, y };
}

function createWindow() {
  win = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 760,
    minHeight: 640,
    backgroundColor: '#f3f5f9',
    title: 'Nohands',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false, // keep tracking while other apps are in front
    },
  });
  if (process.env.VITE_DEV_SERVER_URL) win.loadURL(`${process.env.VITE_DEV_SERVER_URL}/desktop.html`);
  else win.loadURL('app://local/desktop.html');
  // closing the main window quits the app, so the rest card must go too
  win.on('closed', () => {
    win = null;
    overlay?.destroy();
    ring?.destroy();
  });
}

// The neck rest card: shown over every program, never takes the keyboard
// focus (so typing in the user's app is not interrupted), and clickable with
// the head mouse like any other button.
const OVERLAY_SIZE = { width: 440, height: 176 };
function createOverlay() {
  overlay = new BrowserWindow({
    ...OVERLAY_SIZE,
    show: false,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    alwaysOnTop: true,
    transparent: true,
    title: 'Nohands neck rest',
    webPreferences: {
      preload: path.join(__dirname, 'overlay-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.loadFile(path.join(__dirname, 'overlay.html'));
  overlay.on('closed', () => (overlay = null));
}

// Look-and-hold ring: a small transparent window centred on the pointer.
// It ignores the mouse completely, so the click lands in the app below it.
const RING_SIZE = 96;
function createRing() {
  ring = new BrowserWindow({
    width: RING_SIZE,
    height: RING_SIZE,
    show: false,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    alwaysOnTop: true,
    transparent: true,
    hasShadow: false,
    title: 'Nohands look-and-hold ring',
    webPreferences: {
      preload: path.join(__dirname, 'ring-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  ring.setIgnoreMouseEvents(true);
  ring.setAlwaysOnTop(true, 'screen-saver');
  ring.loadFile(path.join(__dirname, 'ring.html'));
  ring.on('closed', () => (ring = null));
}

function placeOverlay() {
  // bottom centre of the main screen, above the taskbar
  const wa = screen.getPrimaryDisplay().workArea;
  overlay.setBounds({
    x: Math.round(wa.x + (wa.width - OVERLAY_SIZE.width) / 2),
    y: Math.round(wa.y + wa.height - OVERLAY_SIZE.height - 24),
    ...OVERLAY_SIZE,
  });
}

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const file = path.normalize(path.join(DIST, decodeURIComponent(new URL(req.url).pathname)));
    if (!file.startsWith(DIST)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });

  // Camera only; every other permission is refused.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb, details) => {
    cb(permission === 'media' && (details.mediaTypes ?? []).every((t) => t === 'video'));
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'media');

  ipcMain.handle('screen:get', () => {
    const d = screen.getPrimaryDisplay();
    return { width: d.bounds.width, height: d.bounds.height, x: d.bounds.x, y: d.bounds.y };
  });
  ipcMain.handle('mouse:supported', () => mouse.supported);
  ipcMain.on('mouse:move', (_e, x, y) => {
    const p = toPhysical(x, y);
    mouse.move(p.x, p.y);
  });
  ipcMain.handle('mouse:click', (_e, button, x, y) => {
    if (typeof x === 'number') {
      const p = toPhysical(x, y);
      mouse.move(p.x, p.y);
    }
    return mouse.click(button === 'right' ? 'right' : 'left');
  });

  ipcMain.handle('mouse:scroll', (_e, dir) => mouse.scroll(dir > 0 ? 1 : -1));

  // Calibration needs the whole screen (dots in the four corners).
  ipcMain.handle('window:fullscreen', (_e, on) => {
    win?.setFullScreen(!!on);
    return !!on;
  });

  // Neck rest card: the page decides what to show (src/desktop/restView.js).
  ipcMain.on('overlay:show', (_e, view) => {
    if (!overlay) return;
    if (!view) {
      if (overlay.isVisible()) overlay.hide();
      return;
    }
    overlay.webContents.send('overlay:update', view);
    if (!overlay.isVisible()) {
      placeOverlay();
      overlay.showInactive();
    }
  });
  // Look-and-hold ring: { x, y, progress } in DIP, or null to hide.
  ipcMain.on('ring:show', (_e, v) => {
    if (!ring) return;
    if (!v || !(v.progress > 0)) {
      if (ring.isVisible()) ring.hide();
      return;
    }
    const half = RING_SIZE / 2;
    ring.setBounds({ x: Math.round(v.x - half), y: Math.round(v.y - half), width: RING_SIZE, height: RING_SIZE });
    ring.webContents.send('ring:update', v.progress);
    if (!ring.isVisible()) ring.showInactive();
  });
  ipcMain.on('overlay:action', (_e, action) => win?.webContents.send('shortcut', action === 'rest' ? 'restNow' : 'restLater'));

  // Keyboard shortcuts for a caregiver: pause/resume and re-center.
  globalShortcut.register('CommandOrControl+Alt+P', () => win?.webContents.send('shortcut', 'togglePause'));
  globalShortcut.register('CommandOrControl+Alt+C', () => win?.webContents.send('shortcut', 'recenter'));
  globalShortcut.register('CommandOrControl+Alt+W', () => win?.webContents.send('shortcut', 'wrongClick'));

  createWindow();
  createOverlay();
  createRing();
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
