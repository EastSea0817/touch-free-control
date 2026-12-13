# AI use log

I record every task where AI wrote or changed code, what I still need to review,
and which tests verify it (course requirement for honest AI attribution).

## 2026-10-06 · Phases 0–2 (setup, head cursor, face click, pause)

**Tool:** Claude (Claude Code), following AGENTS.md and the Phase 0–2 prompts.

**Files AI generated:**
- Setup: `package.json`, `vite.config.js`, `index.html`, `src/styles.css`, `.github/workflows/deploy.yml`, `README.md`
- Vision (MediaPipe only): `src/vision/mediapipe.js`, `camera.js`, `faceTracker.js`, `handTracker.js`
- Pure logic: `src/input/screenMapping.js`, `headPointer.js`, `smoothing.js`, `dwell.js`, `faceClick.js`, `handGestures.js`, `calibration.js`;
  `src/core/settings.js`, `inputController.js`, `inputEngine.js`; `src/data/profileStore.js`; `src/dev/replay.js`
- UI: `src/main.js`, `src/ui/cursorOverlay.js`, `detectionIndicator.js`, `feedback.js`, `screens/practice.js`
- Tests: `tests/*.test.js`, `scripts/make-synthetic-fixture.js`, `tests/fixtures/synthetic-session.json` (SYNTHETIC numbers, not a real recording)

**Design choices to understand and be able to explain:**
- Head pose = nose tip offset from the face centre, divided by face width/height (scale-invariant). Not the transformation matrix.
- Smoothing = One Euro filter (smooths tremor when still, follows fast moves).
- Face click = debounce (4 frames + 120 ms) + hysteresis (on 0.5 / off 0.25, 10 release frames) + 600 ms refractory + tracking-loss grace. A tracking loss after a click is never treated as a release.
- Dwell only on clickable targets and only while the cursor is really tracked; must leave before it can fire again.
- Real mouse/keyboard clicks also go through the controller, so PAUSED and high-risk confirmation cannot be bypassed.
- MediaPipe pinned to 0.10.35 (1.1.0 was released the same day and is untested).

**What I still need to review / check myself in a real browser:**
- [ ] Read each generated file (start with `src/input/faceClick.js` and `src/core/inputController.js`).
- [ ] Cursor direction: turning my head right moves the cursor right; looking up moves it up.
- [ ] Default thresholds feel right (mouth click 0.5, eyes-closed 0.55 for 2 s, dwell 1.2 s). Normal talking should rarely click.
- [ ] Calibration reaches all four corners.
- [ ] Record my own 3 s samples in `?dev=1` (talking, yawning, clicks) and add them to `tests/fixtures/`.
- [ ] Privacy check: the Network tab shows only jsdelivr (wasm) and storage.googleapis.com (model) requests.

**Tests that verify it:** `npm test` → 72 tests in 11 files (mapping, head pose scale invariance, smoothing,
dwell, trigger debounce/hysteresis/refractory/300 ms tracking drop, hold detector, hand openness,
state machine incl. "no click in PAUSED" and confirmation, profile store, calibration, replay/recorder,
and the whole engine on the synthetic replay). `npm run build` passes.
Browser check by AI (headless Chromium, fake camera without a face): page loads, model loads,
"I can't see your face" message shows, replay pauses/resumes, high-risk confirmation rejects the same
signal and accepts a different one, clicks are blocked while paused.

## 2026-10-06 · Wink clicks (my request)

**What changed:** New click mode, now the default: left wink = left click, right wink = right click.
A wink means one eye closed while the other stays open (a normal blink closes both eyes),
held for 1.5 s (my choice, so it is never mistaken for a blink). "Click with" cycles winks → mouth → eyebrows.
"Swap eyes" exists in case the camera reports the eyes the other way round. Right click never starts
or runs a high-risk action. The cursor ring fills while a wink is held.

**Files AI changed:** `src/core/settings.js`, `src/input/faceClick.js` (`winkValues`, time-based progress),
`src/core/inputEngine.js`, `src/core/inputController.js`, `src/main.js`, `src/ui/feedback.js`,
`src/ui/screens/practice.js` (right click flags a target), `index.html`, `src/styles.css`.

**I still need to check:** a left wink makes a left click (not right); 1.5 s feels OK; squinting or rubbing an eye does not click.

**Tests:** `tests/wink.test.js` (wink vs blink, short wink, pause, right click on high-risk, paused) and a progress test in
`tests/faceClick.test.js`. `npm test` → 82 passed; `npm run build` passes.

## 2026-10-06 · Phase 3: interim skeleton (one flow, cursor only)

**What changed:** Start-up guide (privacy → camera check → choose how to click → calibrate or skip),
a Home menu, a Settings ("rules") screen with big −/+ and toggle buttons, and three practice tasks:
(a) targets, (b) mock news page (open the library article), (c) mock form with a high-risk
"Delete my account" button. Big Up/Down scroll buttons appear on long pages because the virtual cursor
has no scroll wheel. Dwell now waits until the cursor moves away after ANY click, so a new button
appearing under a resting cursor is never clicked by accident (a real bug found while testing this phase).

**Files AI generated/changed:** `index.html`, `src/styles.css`, `src/main.js`, `src/ui/router.js`,
`src/ui/screens/onboarding.js`, `news.js`, `form.js`, `settings.js`, `src/core/settings.js` (`SETTING_SPECS`,
`stepSetting`, `formatSetting`), `src/data/profileStore.js` (`onboarded`), `src/input/dwell.js`, `src/core/inputEngine.js`.

**Cursor-only audit (AI, headless Chromium at 1280×800 and 1024×700):** every button on every screen is at
least 64×64 px and is not covered by another element at its centre; all three tasks and the onboarding
were completed; Delete opened the confirmation and Cancel did nothing. Steps that needed a real mouse: none found.
(The audit used real mouse clicks routed through the same controller, not a real face.)

**I still need to check:** the whole flow with my face only (no hands), especially onboarding step 1 → 2 → 3.

**Tests:** `tests/settings.test.js`, `tests/onboarding.test.js`, new cases in `tests/dwell.test.js`.
`npm test` → 95 passed; `npm run build` passes.

## 2026-10-07 · Cursor speed setting (my request: the cursor felt too sensitive)

New setting `cursorSpeed` (default 0.8, Settings → Cursor speed, 0.4–1.6). It widens or narrows my calibrated head range
(`scaleRange` in `src/input/headPointer.js`, used in `src/core/inputEngine.js`). Test: `tests/headPointer.test.js` "cursor speed". `npm test` → 96 passed; build passes.

## 2026-10-08 · Form fix from my pilot test

In my pilot, the "Delete my account" button was below the bottom of the window on the form screen, so I never saw it.
Measured: on a 1280×600 window its top was at 614 px (off screen). Now the form is compact (topic and frequency side by side,
choice buttons 72 px tall, still ≥ 64 px) and the button sits at 335–415 px. Files: `index.html`, `src/styles.css`. `npm test` passes.

## 2026-10-17 · Desktop app that drives the real Windows mouse (v0.2.0)

**Why:** After testing Google Project Gameface I wanted my tool to replace the real mouse in every program, not only inside my web page.
The web version stays as the link-openable class demo.

**Tool:** Claude (Claude Code). Gameface (Apache-2.0, Python) was used for **ideas only**; no Gameface code was copied.
Ideas taken: step-by-step setup screen, per-gesture sensitivity with a live meter. My own answers to the problems I found in Gameface:
click lock, wink clicks, real 5-point calibration, pre-start light/distance/position check, setup done once and remembered.

**Files AI generated/changed:**
- Desktop shell: `electron/main.cjs` (window, `app://` protocol, camera-only permission, Ctrl+Alt+P / Ctrl+Alt+C shortcuts),
  `electron/preload.cjs` (the only bridge: screen size, move, click, full screen), `electron/mouse.cjs` (user32 `SetCursorPos` + `mouse_event` through koffi)
- Page: `desktop.html`, `src/desktop/app.js`, `src/desktop/desktop.css`
- Pure logic: `src/desktop/cursorGate.js` (click lock, still cursor while paused), `src/desktop/envCheck.js`, `src/desktop/meters.js`
- Shared: `src/core/inputEngine.js` (`recenter()`), `src/vision/mediapipe.js` (bundled wasm/model first, CDN fallback),
  `src/vision/faceTracker.js` (switch to CPU if the GPU fails on the first frame), `scripts/fetch-mediapipe.js`, `vite.config.js`, `package.json`
- Versions updated to the latest: MediaPipe 0.10.35 → 1.1.1, Vite 8.3.4, Vitest 5.0.5, Electron 44.8.0, electron-builder 26.15.3, koffi 3.3.3

**Checked by AI:** `npm test` → 117 passed (new: `tests/desktop.test.js`, recenter test). `npm run build` passes.
Headless Chromium with a fake camera: setup → steps 1–4 → running → pause works, settings are saved, MediaPipe 1.1.1 loads.
Electron under a virtual display (Linux): the window opens from `app://local/desktop.html` with no internet for the model,
the bridge answers, and the CPU fallback kicks in when WebGL is missing. A Windows portable `.exe` was built and contains the Windows koffi module.

**Not checked (needs my Windows laptop):**
- [ ] The real mouse moves and clicks (`SetCursorPos` / `mouse_event`). This could not run in the Linux test machine.
- [ ] Cursor position is right on a high-DPI screen (125 % / 150 % scaling) and on the primary monitor only.
- [ ] Click lock feels right: the cursor stops while I hold a wink and the click lands on the target.
- [ ] Windows SmartScreen warning on the unsigned `.exe` (More info → Run anyway).
- [ ] Read `electron/mouse.cjs`, `src/desktop/cursorGate.js` and `src/desktop/app.js` myself.

## 2026-10-20 · Professional desktop design (v0.3.0)

**Why:** The first desktop window looked cheap. I wanted it to feel like a finished product, like Google Project Gameface.
I approved a screenshot draft before anything was pushed.

**Tool:** Claude (Claude Code). Gameface was used as a visual reference only; no Gameface code or images were copied.

**What changed (look only, the engine and gestures are the same):**
- Sidebar navigation: Home, Camera & light, Head range, Click gestures (each with a done mark), Cursor & timing, Shortcuts & help, small live camera view
- Top bar: status, Pause, and a Mouse control on/off switch
- Home hero with a drawing and setup tiles; camera check shown as a light / distance / position checklist; gesture cards with icons
- Settings as rows with a short explanation, − / + buttons and a small track; on/off switches for swap eyes and sounds
- Inline SVG icons, Material-like colours, automatic dark mode, every button at least 64x64 px, reduced motion respected
- Window 1120x780 (was a tall 440x760 always-on-top window)
- Files: `desktop.html`, `src/desktop/desktop.css`, `src/desktop/app.js`, `electron/main.cjs`, README, 시작하기.md

**Checked by AI:** `npm test` → 117 passed. `npm run build` passes. Headless Chromium with a fake camera: every page opens from the sidebar,
"Finish setup" turns mouse control on, the switch and Pause work, settings are saved, light and dark screenshots look right.

**Not checked (needs my Windows laptop):**
- [ ] The new window size and layout on my real screen (and at 125 % / 150 % scaling)
- [ ] The window is no longer always on top: check that minimising it while controlling the mouse feels fine

## 2026-10-28 · Lessons from Parth Panchal's SFSU seminar (debug info, docs, checks)

**Why:** After the CS seminar "From Open Source to AI-Powered Software Development" (Oct 27) I applied its advice:
a README people understand at first glance, verification as my job, explaining the system flow, logs for
problems I can't see in person, a narrow Demo Day scope, and an easy start for first contributors.

**Tool:** Claude (Claude Code).

**What changed:**
- New `src/core/debugLog.js` (pure) + Settings → **Copy debug info**: version, settings and the last 60 text events
  (clicks, pauses, confirmations, face lost/found, errors, settings changes). No images, landmarks or expression scores.
  Files: `src/main.js`, `src/ui/screens/settings.js`, `index.html`, `src/styles.css`, `vite.config.js` (app version).
- README rewritten (what it is, who it is for, how to try, how it works, bug reports, contributing, verification).
- New docs: `docs/how-it-works.md` (system diagram + "where to look" table), `docs/verification.md`, `docs/beta-scope.md`, `CONTRIBUTING.md`.
- GitHub: tests run on every pull request (`.github/workflows/test.yml`), issue templates, pull request checklist.
- `.gitignore` now blocks `.env`, `*.pem`, `*.key` so secrets can't be committed by mistake.

**Checked by AI:** `npm test` → 122 passed (5 new debug log tests, including "face data is never included").
`npm run build` passes and the build shows version 0.3.0. Headless Chromium with a fake camera: Settings →
Copy debug info shows the report, the clipboard holds the same text, no page errors.

**Not checked (I need to do this myself):**
- [ ] Press "Copy debug info" with a wink (virtual cursor). The browser may refuse the clipboard for that click;
      then the text box below is selected so I can copy it by hand.
- [ ] Read `src/core/debugLog.js` and the new lines in `src/main.js` (search for `debugLog`).
- [ ] Add a real demo GIF to the README (hands in lap).
- [ ] Decide which AI feature I present on Demo Day (`docs/beta-scope.md`).

## 2026-10-28 · README and docs: the Windows app is the main product

**Why:** I noticed the new README and Demo Day scope led with the browser version. My real product is the
Windows app that moves the laptop's real mouse in every program; the browser version is only a no-install demo
inside its own pages.

**Tool:** Claude (Claude Code). Docs only, no code changed.

**What changed:** `README.md` (headline, Try it, desktop section first), `docs/beta-scope.md` (beta sentence and
core flow on the Windows app; scrolling, dragging, typing, debug button for the app on the later list),
`docs/verification.md` (Windows app checklist first).

**Checked by AI:** `npm test` passes; links and section anchors read correctly.

**Still to do myself:**
- [ ] Upload `TouchFreeControl-0.3.0-windows.zip` to a GitHub Release so the README download link works.

## 2026-10-30 · Lesson 17 style guide applied to the desktop app

**Why:** In the DA200 Lesson 17 visual design workshops I chose a "Warm & Friendly" theme, the "Lavender + Butter"
palette, the Lexend font and an icon rail for small windows. The real app should match the style guide.

**Tool:** Claude (Claude Code). I made each choice (theme, palette, font, small-window menu); Claude drafted the options
and checked contrast.

**What changed (look only, the engine and gestures are the same):**
- Colour tokens in light and dark mode: lavender `#6d4fc2` primary, warm cream background `#fbf8f3`, butter `#ffd98e`
  for AI highlights, "Paused" moved from purple to steel blue `#2f6f8f` so it is not confused with the primary colour.
  All text pairs pass WCAG 4.5:1.
- Lexend font bundled in the app (`src/desktop/fonts/`, SIL Open Font License), so it works offline. Body text is 16 px.
- Type scale: H1 30/38, page title 24/32, labels 13 px.
- Window narrower than 900 px: the sidebar becomes a 104 px icon rail so every page stays one click away.
  Minimum window width 860 → 760 px.
- Files: `src/desktop/desktop.css`, `src/desktop/fonts/`, `desktop.html` (logo colour), `electron/main.cjs` (min width)

**Checked by AI:** `npm test` → 122 passed. `npm run build` passes and bundles the font. Headless Chromium: light, dark and a
780 px wide window look right, and Lexend loads from the app files.

**Not checked (needs my Windows laptop):**
- [ ] Lexend on Windows at 125 % / 150 % scaling
- [ ] Make the window narrow and check the icon rail with the head pointer

## 2026-12-02 · Neck rest + low-movement mode + 3-minute sample task (browser try-out)

**Why:** Interim appraisal, Challenge 2: "build a break nudge + low-movement mode into the browser try-out link so anyone
can finish one short sample task with a rest in the middle." My "5-minute neck" finding (all 3 test sessions: stiff neck
by minute 5; root cause: we treated head movement as free) turned into a design goal: design for Sora's neck.

**Tool:** Claude (Claude Code). I set the goal and the rules (the nudge only suggests, the user can always skip, rest =
the existing eyes-closed pause). Claude drafted the code and tests.

**What changed:**
- `src/core/restCoach.js` (new, pure logic): a "neck clock" that counts only time when the head really moves
  (compared every 250 ms, deadband 0.01 so jitter does not count), nudges once after 4 min, asks again only after
  2 more minutes if "Later", and treats any pause as rest (20 s = full reset, shorter = partial).
- `src/core/sampleTask.js` (new, pure logic): email → rest → 3 targets → "How does your neck feel?" + a one-line summary.
- `src/core/settings.js`: `lowMovement`, `breakNudge`, `breakEveryMs`, `restMs` + `motionSettings()` (low-movement =
  1.8× gain, smoothing at least 0.7, dwell circle 1.5×). `src/core/inputEngine.js` uses `motionSettings()`.
- `src/ui/screens/task.js`, `index.html`, `src/main.js`, `src/styles.css`: Neck meter, rest nudge, rest countdown in
  the Paused banner, task screen, low-movement toggle on Home. `?task=1` opens the task directly.
- The web try-out now starts with **mouth-open click** for new visitors (the main Nohands click). People who already
  chose a click style keep it. The desktop default is unchanged.

**Checked by AI:** `npm test` → 142 passed (20 new: `restCoach`, `sampleTask`, `lowMovement`). Headless Chromium in dev
mode (mouse as the head): finished the whole task, saw the rest countdown and the nudge, no console errors.

**Not checked (needs a real webcam and a person):**
- [ ] Is 4 minutes the right nudge time with a real head? (neck clock with 3–5 classmates)
- [ ] Is 0.01 the right movement deadband for a real webcam (does slow pointing count)?
- [ ] Does low-movement mode feel too jumpy at 1.8×?


## 2026-11-19 · My insights: four types of data analytics (DA200 Lesson 23)

Goal: turn my Lesson 23 analytics plan into a real feature, on the user's own computer.

- `src/core/usageStats.js` (pure, tested): session recorder + `describeSessions` (descriptive), `diagnose` (diagnostic:
  wrong-click rate in dark / backlit / after 20 min / mouth vs wink, only when each group has 5+ clicks),
  `predictRisk` (predictive: hand-written decision tree on the first 2 minutes, so every answer has a reason),
  `prescribe` (prescriptive: suggestions with a settings patch; the app applies it only when the user presses Apply).
- `src/data/statsStore.js`: separate localStorage key `nohands.stats.v1`, opt-in, max 30 sessions (queue), delete button.
- Desktop: "My insights" page, "Last click was wrong" button + Ctrl+Alt+W shortcut, CSV export
  (`nohands-sessions.csv`, `nohands-clicks.csv`) for Pandas / Excel. Visible app name is now **Nohands**.
  The Windows build name and app id are unchanged on purpose: changing them would move the saved profile.

**Checked by AI:** `npm test` → 140 passed (18 new). `vite build` passes. Headless Chromium with sample data: the page
looks right in light and dark mode.

**Not checked (needs my Windows laptop):**
- [ ] A real 5-minute session fills the numbers, and Ctrl+Alt+W marks the last click
- [ ] Export CSV opens a save dialog in the Electron app
- [ ] Thresholds in the decision tree (4 tracking losses, 2 wrong clicks, shake 6 px) fit real users

## 2026-12-06 · Neck rest + low-movement mode in the Windows app (v0.5.0)

**Why:** The rest features from Challenge 2 existed only in the browser try-out, and my comparison slide had to footnote
that. The real product is the desktop app, so Sora's neck needs the rest there too. Scope kept tight: the same neck
clock, no new features.

**Tool:** Claude (Claude Code). I set the rules (the card only suggests, never takes the keyboard, rest = the existing
eyes-closed pause). Claude drafted the code and tests.

**What changed:**
- `src/desktop/restView.js` (new, pure): decides what the rest card shows (nudge / resting countdown / done / hidden).
- `electron/overlay.html`, `electron/overlay-preload.cjs`, `electron/main.cjs`: a small always-on-top card at the bottom
  of the screen. `focusable: false` + `showInactive()` so it never steals the keyboard from the program in use.
  Its two buttons send "Rest now" / "Later" back to the app. Closing the main window also closes the card.
- `electron/preload.cjs`: one new bridge call, `showOverlay(view)`.
- `src/desktop/app.js`, `desktop.html`, `src/desktop/desktop.css`: the rest coach from `src/core/restCoach.js` runs in
  the main loop; Neck meter in the top bar; new **Neck rest** page (reminder on/off, low-movement mode, minutes);
  Help row. Time with mouse control off counts as rest.
- Version 0.5.0.

**Checked by AI:** `npm test` → 173 passed (13 new in `tests/restView.test.js`, including a simulated 4-min session →
nudge → 20 s eyes-closed rest → clock back to 0). `vite build` passes. Headless Chromium with a fake camera and a stub
for the Electron bridge: Neck rest page renders, toggles save, "Rest now" pauses and the card shows the countdown.

**Not checked (needs my Windows laptop):**
- [ ] The card really stays on top of a full-screen browser / Word and does not take the keyboard
- [ ] The head mouse can click "Rest now" / "Later" on the card
- [ ] Card position with the taskbar on the side, and at 125 % / 150 % scaling

## 2026-12-06 · Fixes from my own Windows test of v0.5.0 (v0.5.1)

**What I found on my laptop:**
1. The mouse pointer kept disappearing. It came back only when I touched the screen or moved my wireless mouse.
2. A first-time user starts with a normal mouse in hand. Nohands switched on too early (and by itself on every launch), which is confusing.

**Root cause of 1 (Claude researched, I confirmed the symptom):** Windows hides the pointer after touch input (and with
"Hide pointer while typing"). `SetCursorPos` moves the pointer but is not mouse *input*, so Windows keeps it hidden.

**What changed:**
- `electron/mouse.cjs`: every move is now also sent as real mouse input (`mouse_event` MOVE | ABSOLUTE | VIRTUALDESK),
  then `SetCursorPos` places it on the exact pixel. New pure helper `toAbsolute()` (pixel → 0..65535, all monitors).
- `src/desktop/firstRun.js` (new, pure): setup path guide → camera → head range → click → speed & start; auto-start
  only if the user turned on "Start Nohands when the app opens" (off by default); a new user gets mouth-open click.
- `desktop.html`, `src/desktop/app.js`, `src/desktop/desktop.css`: new "How it works" and "Speed & start" pages,
  "Step n of 5", a 3-second countdown before Nohands takes over (Ctrl+Alt+P or the switch cancels it), and the same
  countdown when starting from the switch. `src/core/settings.js`: `startOnLaunch: false`.

**Checked by AI:** `npm test` → 183 passed (10 new: `firstRun`, `mouseAbsolute`). `vite build` passes. Headless
Chromium with a fake camera: a fresh profile stays off, setup shows Step 1–5, Start Nohands counts down then controls,
a relaunch stays off, and turns on by itself only with the new switch on.

**Not checked (needs my Windows laptop):**
- [ ] The pointer stays visible after touching the screen and while typing
- [ ] Pointer lands on the exact spot with two monitors and at 125 % / 150 % scaling
- [ ] Ctrl+Alt+P cancels the countdown

## 2026-12-08 · Mouth click pushed the cursor up + new Home picture (v0.5.2)

**My test finding:** when I opened my mouth to click, the cursor kept moving UP, so I could not click what I aimed at.
**Cause (AI found, I confirmed in code):** pitch used the face centre between forehead and chin. Opening the mouth drops the chin,
so the centre moved down and the nose looked "higher" → cursor up.
**Fix (AI generated):**
- `src/input/headPointer.js`: pitch now uses the cheek line (landmarks 234/454) and face width, which do not move with the jaw. `POSE_VERSION = 2`.
- `src/data/profileStore.js`: a head range saved with the old formula is dropped, so Head range must be calibrated again once.
- `src/core/inputEngine.js`: **click lock** — while the mouth/eyebrow gesture is above the release level (0.25), the cursor holds still, so the click lands where I aimed.
- Home: the old face + screen picture looked too close to Google's Project Gameface art. Replaced by a 3-row legend of Nohands' own moves (turn head = move, open mouth = click, close eyes 2 s = pause/rest), icon + text, not colour alone (L8 mental model, L17).

**Checked by AI:** `npm test` → 187 passed (new: chin drop does not change pitch; old range dropped; cursor holds during the mouth click; no lock for winks). Home screenshots in light, dark and narrow.
**I still need to check on Windows:** open mouth → cursor stays still and clicks; redo Head range once.

## 2026-12-10 · Pick your own click, practice missions, Gameface-style moves (v0.6.0)

**My decisions (Ben):** no move should be the default click: the user picks it. "Start Nohands" must first open a tutorial that builds up step by step, and the normal mouse must stay normal until the tutorial ends. Like Google Project Gameface, other face moves should get jobs (right click, scroll), and the app should have checklist missions and a mini game, in the desktop app AND the browser try-out.
**Built (AI generated, from my spec):**
- Click step: no move pre-selected for a new user; Next stays off until one is picked. 7 face moves + wink (`src/input/gestures.js`; smile/frown = average of left+right blendshapes).
- "More actions": right click / scroll down / scroll up, each on a move the user picks; one move never does two things (`assignGesture`). Scroll repeats while the move is held (`src/core/gestureMap.js`). Real Windows mouse wheel through `mouse_event` WHEEL (`electron/mouse.cjs`).
- Practice missions (`src/core/missions.js` + `src/ui/missionBoard.js`, shared by both apps): ⭐ look around · 🎯 first clicks · 🫧 bubble pop game (timed, best time saved) · 🎁 right click · 🐱 scroll hunt · 😌 rest. Desktop: the head moves only a dot inside the mission box; the real mouse is taken over only after practice, with the 3-second countdown. Web: Home → 🎮 Practice missions, or `?missions=1`.
- Idea credit: gesture-to-action mapping is Gameface's idea (Apache-2.0); the list, code and tests are mine (with AI). No Gameface code was copied.

**Checked by AI:** `npm test` → 206 passed (new: gesture map, wheel data, missions order/skip/game timer, one move one job, engine turns smile into right click and pucker into scroll). Screenshots of the click page, missions, bubble game, scroll hunt, web missions.
**I still need to check on Windows with my camera:** each new move fires and talking does not; scroll in Chrome; practice dot; Start Nohands after practice.

## 2026-12-11 · Windows webcam test + cursor speed (v0.6.0)

**My Windows test (Ben, real webcam, `npm.cmd run desktop`):** face visible; no click move pre-selected; practice dot follows my head; my picked move clicks; talking for ~10 s did not click; Start Nohands after practice → countdown → real mouse follows. Problem: I had to turn my head too far to move the pointer.
**Fix (AI generated, my decision):** default `cursorSpeed` 0.8 → 1.2 in `src/core/settings.js` (about 1/3 less head turn to reach the screen edge; kinder to a tired neck). A saved profile keeps its own speed, so existing users change it in Settings.
**Checked by AI:** `npm.cmd test` → 207 passed (new in `tests/lowMovement.test.js`: with the default speed a 0.15 head turn reaches the screen edge, at the old 0.8 it does not). `npm.cmd run build` passes.
**I still need to check:** Settings → Cursor speed 1.2× feels right on my webcam; scroll move in Chrome (not tested yet).

## 2026-12-11 · Web: explain what "Hand gestures" does

**My finding (Ben, live web link):** the setup step shows "Hand gestures: on/off" but never says what a hand gesture is.
**Fix (AI generated):** `src/ui/screens/onboarding.js` (`optionLabels`) + `index.html`: the Dwell and Hand buttons now show a second line: "Keep the cursor still on a button for a moment (about 1 s) to click it." / "For people who can move a hand a little: show a fist to click, hold an open palm to pause." They also report on/off with `aria-pressed`.
**Checked by AI:** `npm.cmd test` → 208 passed (new test in `tests/onboarding.test.js`); `npm.cmd run build` passes; screenshot of the setup step in the browser.

## 2026-12-11 · Web: no default click move + name "Nohands"

**My rule (Ben):** no face move is the default click; the user picks it. The web try-out still started every new visitor on "open mouth" and showed "Touch-free Control" at the top.
**Fix (AI generated):**
- `src/main.js`: a new visitor starts with face click OFF (dwell still works, so every screen is usable). It turns on when they pick a move in step 3 or in Settings → "Click with" (`applySettingsPatch` in `src/core/settings.js`).
- `src/ui/screens/onboarding.js` (`howToPressText`): the hint names no face move until one is picked; step 3 shows nothing pre-selected.
- `index.html`, `src/core/debugLog.js`: visible name "Touch-free Control" → "Nohands".
**Checked by AI:** `npm.cmd test` → 212 passed (new tests in `tests/onboarding.test.js`, `tests/settings.test.js`); `npm.cmd run build` passes; in the browser as a new visitor: title/header "Nohands", hint names no move, no click card pre-selected.
**I still need to check:** on the live link, pick a move in step 3 and click with it.

## 2026-12-11 · Web: icons and plain meaning on "Choose how to click"

**My finding (Ben):** the five cards on the click step were hard to tell apart; I asked for pictures/emoji.
**Fix (AI generated):** `index.html`, `src/styles.css`, `src/ui/screens/onboarding.js`: each card gets a large emoji (😉 wink, 😮 open mouth, 🤨 eyebrows, ⏳ dwell, ✊🖐️ hand; `aria-hidden`, text still says everything). A line under the heading says "1. Pick one face move for clicking. 2. Below it, turn on extra ways to click". The two lower cards start with "Extra:".
**Checked by AI:** `npm.cmd test` → 212 passed (`tests/onboarding.test.js` updated); `npm.cmd run build` passes; browser screenshot of the step.

## 2026-12-11 · Face-only "close eyes, then open" click; hand gestures out of the main path

**My idea (Ben):** a fist click contradicts the purpose (my users cannot use their hands). I want a face-only way: move the pointer with the head, close the eyes to freeze it, open them to click.
**Design (AI proposed, I agreed by asking for it):** close both eyes 0.5–1.5 s → the pointer freezes at once, opening clicks there. Shorter = normal blink, ignored. Longer = no click; 2 s still pauses / rests, so pause keeps working. A long close is capped below the pause time, so one close never clicks AND pauses. No dwell while the eyes are shut (one click, not two).
**Built (AI generated):** `src/input/eyeClick.js` (pure state machine), `src/core/inputEngine.js` (pointer lock + click), `src/input/gestures.js` (`EYES_SHUT`), `src/core/settings.js` (`eyeClickMinMs`, `eyeClickMaxMs`, "Click with" option; hand-gesture setting relabelled "only if you can move a hand a little"), desktop card 😌 + meter (`src/desktop/app.js`, `src/desktop/meters.js`), web step 3 card 😌; the hand-gesture card is removed from web step 3 (still in Settings).
**Checked by AI:** `npm.cmd test` → 223 passed (new `tests/eyeClick.test.js`: blink ignored, 0.8 s close clicks once, pointer locked, 2 s close pauses without clicking, 10 s of looking around with blinks never clicks, meter/hint). `npm.cmd run build` passes. Web step 3 checked in a browser (pick card → hint explains the move).
**I still need to check with my camera:** the pointer stays put while my eyes are closed and the click lands there; normal blinking never clicks; 2 s close still pauses.

## 2026-12-11 · v0.6.1: fixes from usability test 1 (Yurim)

**Source:** my recorded 34-minute test with Yurim (Clova Note transcript). Findings and quotes: `docs/interview1-yurim.md`.
**Fix (AI generated, from my list of problems in the recording):**
- Calmer cursor: `src/core/settings.js` (speed 1.0, smoothing 0.65, `deadbandPx` 8, settings version 2 resets old twitchy values once), `src/input/smoothing.js` (`createDeadband`), `src/core/inputEngine.js`.
- Smaller nod to look down: `src/input/headPointer.js` (`scaleRange` `downEase`), setting `downEase` 0.75.
- Close-eyes click "open now" sound: `src/input/eyeClick.js` (`armed`, `armedNow`), engine action `eyeArmed`, `src/ui/feedback.js` (`beepPattern`: two high pings vs. slow low falling pause tones), `src/main.js`, `src/desktop/app.js`.
- Hold-still click is the safety net: removed from the guide, cannot be switched off with no face move (`canTurnOffDwell`).
- Confirm timeout 6 s → 10 s.
- Face moves: `src/input/gestures.js` (emoji, `minLevel`: big smile 0.8, pucker 0.6; mouth-to-side and lower-eyebrows hidden: `PICKABLE_GESTURES`; `fireLevel`, `moveChoices`, `movesSummary`), `src/core/gestureMap.js`, desktop lists and meters.
- One-screen move picker: `src/ui/moveMapper.js`, used in guide step 3, Settings and inside practice missions (`src/ui/missionBoard.js` `onAssign`). Practice missions open right after the guide.
- Settings: 1–5 scale buttons (`type: 'scale'`, `setLevel`, `levelIndex`), cursor speed and moves first (`src/ui/screens/settings.js`).
- Top bar: Back button (`src/ui/router.js` `back()`), "which move does what" line. Clear labels on scroll buttons and on the target task (`index.html`, `src/styles.css`).
**Checked by AI:** `npm.cmd test` → 247 passed (new `tests/interview1.test.js`, 24 tests; `tests/settings.test.js`, `tests/lowMovement.test.js`, `tests/restView.test.js`, `tests/desktop.test.js` updated). `npm.cmd run build` passes. In the browser (`?dev=1`, no camera): guide step 3 shows the move rows, Skip opens the missions, the right-click mission shows the inline picker and then the gift, Settings shows 1–5 buttons and saves, Back returns to the previous screen, no console errors.
**I still need to check with my camera:** cursor feels calmer and still reaches every edge; looking down is easier; the two pings come before I open my eyes and sound different from pause; a normal smile does not scroll; the move bars fill while I make a move.

## 2026-12-12 · v0.6.2: fixes from usability test 2 (Sayeong)

**Source:** my recorded 17-minute test with Sayeong (Clova Note transcript). Findings and quotes: `docs/interview2-sayeong.md`.
**Fix (AI generated, from the problems in the recording):**
- Sticky buttons: `src/core/inputEngine.js` (bigger dead zone while over a clickable thing), setting `stickyPx` 22 in `src/core/settings.js`.
- Smaller tilt up: `src/input/headPointer.js` (`scaleRange` `upEase`), setting `upEase` 0.85.
- Top bar really stays on top now: `src/styles.css` (`min-height` instead of `height` on html/body; the v0.6.1 sticky bar left with a one-screen-tall body).
- Calibration arrows: `src/input/calibration.js` (`arrow` per step), `src/main.js`, `index.html`, `src/desktop/app.js`.
- Guide text: hold-still click is on by default, posture tip, neck-rest explanation, close-eyes card explains the cursor freeze and ping (`index.html`); rest reminder adds the chin tip (`src/main.js`); "⏰ Neck rest" label.
- Big smile hidden, eyebrow hint mentions hair (`src/input/gestures.js`).
- Missions: bigger Skip button, "CLICK the cat", end screen with Home / Settings (`src/ui/missionBoard.js`, `src/ui/missions.css`, `src/core/missions.js`).
- Longer made-up news stories + Back button at the bottom (`src/ui/screens/news.js`, `index.html`).
**Checked by AI:** `npm.cmd test` → 255 passed (new `tests/interview2.test.js`; `tests/interview1.test.js`, `tests/settings.test.js` updated for the hidden smile). `npm.cmd run build` passes. Browser (`?dev=1`): after scrolling Settings 1776 px the top bar is still at the top.
**I still need to check with my camera:** the cursor holds on a button while I open my mouth; top corners are easier; calibration arrows show.

## 2026-12-12 · v0.6.3: fixes from usability test 3 (Sangyeol)

**Source:** my recorded 7-minute test with Sangyeol. Findings: `docs/interview3-sangyeol.md`.
**Fix (AI generated):**
- `src/input/faceClick.js`: `createEyeBaseline` (learns the user's open-eye score, puts the closed line 0.25 above it, 0.55–0.8) and `eyesClosedNow` (raised eyebrows never count as closed eyes).
- `src/core/inputEngine.js`: pause and the close-eyes click use the personal line.
- Wink removed from the pick lists: `src/core/settings.js`, `src/input/gestures.js` (`moveChoices`), `index.html`, `src/desktop/app.js`, `src/ui/missionBoard.js` text.
**Checked by AI:** `npm.cmd test` → 262 passed (new `tests/interview3.test.js`; the 0.6-open-eye test fails on the old fixed line). `npm.cmd run build` passes.
**I still need to check with my camera:** the 2-second pause still works for me; with narrow eyes (squint) it does not pause.

## 2026-12-13 · v0.6.4: new default face map (look and hold = click)

**Request (mine):** from the first run, in the web try-out and the desktop app: the default click is only
look-and-hold (dwell, the existing feature); pucker lips = right click; open mouth = scroll down; raise
eyebrows = scroll up. No face click by default; face clicks stay optional in Settings.
**Changed (AI generated):**
- `src/core/settings.js`: new defaults (`faceClickEnabled: false`, `faceClickGesture: ''`, `rightClickGesture: 'mouthPucker'`, `scrollDownGesture: 'jawOpen'`, `scrollUpGesture: 'browInnerUp'`, `scrollHoldMs: 300`); settings version 3 with a one-time migration (extra moves that were Off get the new default unless that move is my click move or already used; my own choices stay); "Look and hold" ('') as a click choice; the version-2 speed reset no longer runs again.
- `src/input/gestures.js`: "Look and hold (default)" in the click row; a disabled face click no longer blocks its move; status line says "look and hold".
- `src/core/gestureMap.js` + `src/core/inputEngine.js`: right click / scroll moves work without a face click; the cursor holds still while a scroll / right-click move is being made (open mouth nods the head); no dwell click while such a move is held; a scroll move must be held 300 ms (talking does not scroll). `src/input/dwell.js`: `restart()`.
- Desktop: `src/desktop/app.js`, `src/desktop/firstRun.js`, `src/desktop/meters.js`, `desktop.html`: look-and-hold works on the real desktop (any spot is a target while Nohands drives the mouse), pre-selected in setup step "Click gestures", face clicks marked optional, look-and-hold toggle + time in Settings. `electron/main.cjs`, `electron/preload.cjs`, new `electron/ring.html`, `electron/ring-preload.cjs`: a click-through ring around the real pointer shows the hold progress.
- Text: `index.html` (guide step 3), `src/ui/screens/onboarding.js`, `src/core/missions.js`, `src/ui/missionBoard.js`, `src/main.js` (status indicator), `README.md`.
**Checked by AI:** `npm.cmd test` → 282 passed (new `tests/defaultMap.test.js`: defaults, migration, pucker/mouth/eyebrow actions, talking never scrolls, cursor holds while the mouth opens, no dwell click while scrolling, desktop first run). Older mechanics tests now use `tests/helpers/v063Settings.js` (the old defaults) so they still test the same thing. `npm.cmd run build` passes.
**I still need to check with my camera:** look-and-hold on the real desktop (does it click too often while I read? is 1.2 s right?), the ring shows at the pointer and does not block the click, pucker right-clicks, open mouth scrolls without the cursor moving, eyebrows scroll up, talking does not scroll.

## 2026-12-13 · Rubric check: web-first docs, no-ship note

**Request (mine):** from now on update only the web version; do what the final-project rubric needs.
**Changed (AI generated):**
- `docs/rubric-checklist.md` (new): each rubric deliverable (A1–A11, B1–B10) → evidence in this repo, and what is missing. Slides, report and journal are mine to write.
- `docs/beta-scope.md`, `docs/how-it-works.md`, `docs/verification.md` (web-first manual check + privacy/security audit), `docs/demo-script.md` (Demo Day script + hands-on tasks), `README.md`, `docs/HANDOFF.md`: the browser version is the beta; v0.6.4 default moves; Windows app paused.
- No-ship decision written in `docs/beta-scope.md`: no personal k-NN classifier and no web "My insights" before Demo Day.
**Where I caught the AI being wrong:** it added a confirm to "Send reply" because an old comment in `src/core/sampleTask.js` said Send is high-risk. I had removed that confirm on purpose in PR #17 (testers got stuck). Reverted before merge; the stale comment is fixed.
**Checked by AI:** `npm.cmd test` → 282 passed; `npm.cmd run build` passes.
**I still need to check:** the docs describe only what I really did.

## 2026-12-13 · v0.6.7: mutation test (Stryker)

- What AI did: Claude set up Stryker (vitest runner) for the logic files and ran it.
- What I checked: the score table in `docs/mutation-test.md` comes from the real run (3,341 mutants, 67.1%). No app code changed; all 288 tests still pass.

## 2026-12-13 · v0.6.8: smoother cursor (Ben: "it keeps stuttering")

- Cause found: (1) the right-click/scroll "hold the cursor" lock switched on instantly, so every syllable while talking (jaw opens, brows lift) froze the cursor for a moment; (2) the cursor was only redrawn when a camera frame arrived (15–30 per second, uneven), so it moved in steps.
- Fix (Claude): the lock waits 200 ms, then puts the cursor back where the move began (the nod still does not drag it); the drawn cursor glides toward the newest position every screen refresh (45 ms time constant). Clicks and hover still use the engine position.
- What I checked: a new test of talking while the head moves fails on the old code and passes now; existing "mouth open does not drag" test still passes; 294 tests; page loads with no console errors. Needs a real camera check.

## 2026-12-13 · v0.6.9: "Yes, do it" always works; newsletter has no fixed answer

- Bug (Ben): in the form practice, "Yes, do it" did nothing. Cause: the confirm step rejected the same kind of signal as the first press (mouse then mouse, or look-and-hold then look-and-hold), which felt broken. Now any press on "Yes" confirms; the dialog itself is the safety step. Help text in the dialog says so.
- Ben: let users set the newsletter however they like. The fixed "Sports + Weekly" task is gone; any saved choice counts.
- Checked: controller tests updated (same signal now confirms), 295 tests pass, build OK.
