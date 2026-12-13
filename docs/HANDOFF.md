# Handoff: Nohands v0.6.0 → Ben's local Claude Code (2026-12-10)

Branch: `claude/project-thread-d7vuzk` · PR #12 (includes PR #11 v0.5.2).
Demo Day: **Sun Dec 13, 17:00 PT** (Ben presents first). Canvas submission: **Sat Dec 12, 23:59 PT**.

## Update v0.6.4 (2026-12-13): new default face map
Default click = look and hold only (web and desktop, from the first run). Pucker = right click, open mouth = scroll down, raise eyebrows = scroll up. Saved profiles keep their choices (settings v3 migration). Desktop gets look-and-hold with a ring at the pointer. Tests: 282 pass.

## Update v0.6.3 (2026-12-12): fixes from usability test 3 (Sangyeol)
`docs/interview3-sangyeol.md`. Personal eyes-closed line (small eyes paused by themselves), raised brows never count as closed, wink out of the lists. Tests: 262 pass.

## Update v0.6.2 (2026-12-12): fixes from usability test 2 (Sayeong)
`docs/interview2-sayeong.md`. Sticky buttons (22 px), easier tilt up, top bar fix, calibration arrows, clearer guide text, big smile hidden, longer news. Tests: 255 pass.

## Update v0.6.1 (2026-12-11): fixes from usability test 1 (Yurim)
Findings, quotes and the change table: `docs/interview1-yurim.md`. Code list: `AI_USE_LOG.md` (last entry).
Calmer cursor + dead zone, smaller nod down, "open now" pings for the close-eyes click, hold-still click always on until a face move is picked,
one-screen move picker (guide, Settings, missions), 1-5 setting buttons, Back button, smile/pucker stricter, unreliable moves hidden. Tests: 247 pass.

## Rules (from Ben, do not break)
1. **Default click = look and hold (dwell) only** (changed 2026-12-13). No face move clicks by default; face clicks are optional in Settings. Default map: pucker = right click, open mouth = scroll down, raise eyebrows = scroll up.
1b. **Web version only for now** (2026-12-13). No Windows exe or desktop work until Ben asks.
2. **Never take over the mouse by surprise.** New users start with the normal mouse. "Start Nohands" opens practice first; the real mouse is taken over only after practice, with a 3-second countdown. No auto-start unless the user turns on "Start Nohands when the app opens".
3. **During practice the normal mouse stays normal.** The head moves only a dot inside the mission box.
4. **Design for Sora's neck, not for more features** (professor's appraisal). Rest is built in. Keep the scope small; Demo Day is in 2 days.
5. Deliverable text in English. Product name: **Nohands**. Author: Donghae Park.
6. Credit Google Project Gameface (Apache-2.0) for the gesture-to-action idea; do not copy its code. Log AI help in `AI_USE_LOG.md`.

## Done in v0.6.0
- Click gestures page: 7 face moves + wink, nothing pre-selected; Next disabled until a pick. `desktop.html`, `src/desktop/app.js` (`renderGestureCards`, `renderGestureChoice`), `src/desktop/firstRun.js` (`clickChoiceMade`).
- Gesture list: `src/input/gestures.js` (FACE_GESTURES, EXTRA_ACTIONS, `assignGesture`, `takenGestures`). Smile/frown = average of left+right blendshapes in `src/input/faceClick.js` (`blendshapeValue`).
- More actions (Gameface-style): right click / scroll down / scroll up. `src/core/gestureMap.js`, wired in `src/core/inputEngine.js` (step 3b). Settings keys `rightClickGesture`, `scrollDownGesture`, `scrollUpGesture`, `scrollRepeatMs` in `src/core/settings.js` (web Settings shows them automatically).
- Real mouse wheel: `electron/mouse.cjs` (`scroll`, `wheelData`), `electron/main.cjs` (`mouse:scroll`), `electron/preload.cjs` (`desktop.scroll`).
- Practice missions (shared desktop + web): `src/core/missions.js` (logic), `src/ui/missionBoard.js` + `src/ui/missions.css` (UI). Missions: look around, first clicks, bubble pop game (timed, best in localStorage), right click, scroll hunt, rest.
  - Desktop: Practice page; `openPractice`, `stepPractice`, `renderPractice`, `bindPractice` in `src/desktop/app.js`. Done flag: localStorage `nohands.practiceDone.v1`.
  - Web: screen `#screen-missions` in `index.html`, Home tile, `?missions=1`; wired in `src/main.js` (`render`, `scrollAt`).
- Tests: 206 pass (`tests/gestureMap.test.js`, `tests/missions.test.js`, `tests/firstRun.test.js`, `tests/desktop.test.js`, `tests/mouseAbsolute.test.js`, `tests/settings.test.js`).
- Windows build made in the cloud: `Nohands-0.6.0-windows.zip` (project files). **Not yet tested on real Windows with a camera.**

## Left to do (in order)
1. **Test on Windows with the camera** (most important): each move fires, talking does not click, scroll works in Chrome, practice dot follows the head, Start Nohands after practice → countdown → real mouse. Fix what breaks.
2. Merge PR #11 then PR #12 (or just #12, it contains #11) so GitHub Pages redeploys the web link. Check https://eastsea0817.github.io/touch-free-control/?missions=1 on another computer.
3. Web header still says "Touch-free Control" → rename visible text to "Nohands" (small).
4. Optional polish only if time: mission hint when the face is lost; sound for bubble pop.
5. Then stop coding: deck, backup video and neck-clock test have priority before Sat 23:59 PT.

## How to run
```powershell
npm.cmd install
npm.cmd test            # vitest, all tests must pass
npm.cmd run dev         # browser try-out (add ?missions=1 or ?dev=1)
npm.cmd run desktop     # build + open the desktop app (Electron)
npm.cmd run desktop:dist  # Windows portable exe in release/
```
(Use `npm.cmd`, not `npm`: PowerShell blocks npm.ps1 on Ben's PC.)
