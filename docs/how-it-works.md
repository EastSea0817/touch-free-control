# How it works

The whole system in one picture. Each box is one file (or folder), and the arrows show what flows between them.
Only the first two boxes touch the camera or MediaPipe; everything after them is plain numbers and pure functions,
which is why the whole pipeline can be tested without a webcam.

```mermaid
flowchart LR
  CAM["Webcam<br/>src/vision/camera.js"] --> FT["Face model (MediaPipe)<br/>src/vision/faceTracker.js<br/>478 landmarks + 52 expression scores"]
  FT -->|"frame of numbers<br/>(no image)"| ENG

  subgraph ENG["Input engine · src/core/inputEngine.js"]
    direction TB
    HP["Head pose<br/>input/headPointer.js"] --> CAL["My head range<br/>input/calibration.js"] --> SM["Smoothing (One Euro)<br/>input/smoothing.js"] --> DW["Dwell<br/>input/dwell.js"]
    FC["Face-move triggers<br/>input/faceClick.js + core/gestureMap.js<br/>pucker · open mouth · eyebrows"]
    EY["Both eyes closed 2 s<br/>input/faceClick.js"]
    CTRL["Input controller<br/>core/inputController.js<br/>ACTIVE · PAUSED · CONFIRMING"]
    DW --> CTRL
    FC --> CTRL
    EY --> CTRL
  end

  SM -->|cursor x, y| UI
  CTRL -->|"click · blocked · confirm · pause"| UI
  UI["Web app: virtual cursor on my pages<br/>src/main.js + src/ui/"]
  SM -->|cursor x, y| DESK["Desktop app: REAL Windows mouse<br/>src/desktop/ + electron/"]
  CTRL --> DESK
  UI -.-> LOG["Debug log (text only)<br/>core/debugLog.js"]
```

## The steps, one by one

1. **Camera → face model.** `faceTracker` runs MediaPipe FaceLandmarker in VIDEO mode on this device.
   Out comes a frame of numbers: 478 face points and 52 expression scores (for example `eyeBlinkLeft`).
   The image itself is never stored or sent.
2. **Head pose** (`headPointer`): yaw and pitch = how far the nose tip is from the centre of the face,
   divided by the face size. Dividing by face size means leaning closer to the camera does not move the cursor.
3. **My head range** (`calibration`): maps my comfortable head range to the whole screen
   (auto-centred in the first second; "Calibrate" records the centre and 4 corners).
4. **Smoothing** (One Euro filter): steady when I hold still, fast when I turn my head.
5. **Click and face-move signals** (default map since v0.6.4).
   - *Look and hold* (dwell, the default click): hold the cursor still on a button for 1.2 s. After a click the
     cursor must move away before the same spot can click again.
   - *Pucker lips* = right click, *open mouth* = scroll down, *raise eyebrows* = scroll up
     (`core/gestureMap.js`). Each needs several frames above its level (debounce), must fall below a lower
     level before it fires again (hysteresis), and a scroll must be held 0.3 s first, so talking does not scroll.
     While one of these moves is being made, the cursor holds still and no look-and-hold click fires.
   - *Face click* (optional, Settings): close eyes then open, open mouth, raise eyebrows or pucker as the click.
     A move does only one job at a time.
6. **Pause:** both eyes closed for 2 s toggles PAUSED. Nothing is clicked while paused.
7. **Input controller** (ACTIVE / PAUSED / CONFIRMING): the only place that says yes or no to a click.
   Risky buttons (`data-risk="high"`) ask "Confirm?" and need a second press on "Yes" (any signal); a timeout cancels.
   Real mouse and keyboard clicks also go through it, so there is no side door around these rules.
8. **Output.**
   - Web app: a virtual cursor inside my own pages (a browser cannot move the real mouse).
   - Desktop app (paused for now; the browser version is the beta): the same engine drives the real Windows
     mouse (`electron/mouse.cjs`), with a click lock (`src/desktop/cursorGate.js`).
9. **Debug log** (`core/debugLog.js`): short text events (clicks, pauses, errors, settings changes) for
   "Copy debug info" in Settings. No images, landmarks or expression scores.

## If something breaks, where do I look?

| What I see | Most likely place |
| --- | --- |
| "I can't see your face" / camera errors | `src/vision/`, lighting, camera permission |
| Cursor goes the wrong way or does not reach a corner | `input/headPointer.js`, `input/calibration.js` |
| Cursor shakes or lags | `input/smoothing.js` (Settings → Cursor smoothing) |
| Blinks or talking cause clicks or scrolls | `input/faceClick.js`, `core/gestureMap.js` (levels, `scrollHoldMs`) |
| Look and hold clicks too soon / too late | Settings → Hold-still time; `input/dwell.js` |
| A click was ignored | `core/inputController.js` (was it PAUSED or CONFIRMING?) → check "Copy debug info" |
| Desktop: real mouse does not move | `electron/mouse.cjs` (Windows only) |
