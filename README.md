# Nohands

**Use a computer with your head and face: turn your head to move the cursor, look and hold to click, pucker to right-click, open your mouth or raise your eyebrows to scroll. No hands, just a webcam.**

> Formerly called **Touch-free Control**. The repository address stays `touch-free-control` for now so existing links keep working.

A free, open-source (Apache-2.0) tool for people who can't easily use their hands, for example after a spinal cord
injury, with ALS or with a strong tremor. I am building it as my individual project for DA200 (Fall 2026).

<!-- Demo GIF: record a 10-second screen capture of the desktop app (hands in lap) and save it as docs/images/demo.gif, then show it here:
![Nohands demo](docs/images/demo.gif) -->

| | How |
| --- | --- |
| 🖱️ **Move** | Turn your head. The cursor follows (in the browser version, inside its own pages). |
| 👉 **Click** | Look and hold: keep the pointer still on a spot for about 1 s (a ring fills), and it clicks there. This is the default click; a face click (for example close eyes, then open) is optional in Settings. |
| 😗 **Right click** | Pucker your lips (like a kiss) and hold a moment. |
| 😮 🤨 **Scroll** | Open your mouth (the jaw goes down) = scroll down. Raise your eyebrows = scroll up. Held, it keeps scrolling; quick talking does not scroll. |
| ⏸️ **Pause** | Close both eyes for 2 s (or Ctrl+Alt+P). Nothing is clicked while paused. |
| 🎯 **Click lock** | While you make a face move (pucker, open mouth, eyebrows, or a face click), the pointer stays still, so it does not drift. |
| 🔒 **Privacy** | Camera frames are processed on your computer only. Nothing is stored or sent. |

## Try it

- **Browser version (the beta, no install):** [eastsea0817.github.io/touch-free-control](https://eastsea0817.github.io/touch-free-control/)
  in Chrome with a webcam. A browser is not allowed to move the real mouse, so it moves a cursor
  **inside its own pages**: a start-up guide, a 3-minute task, practice missions, news and form pages.
  Short tasks for testers: [docs/demo-script.md](docs/demo-script.md).
- **Windows app (paused):** moves the real mouse in every program. I stopped updating it on 2026-12-13 to focus
  on the browser beta; older builds are on [Releases](https://github.com/EastSea0817/touch-free-control/releases).

**Status:** student beta. What the beta must do, and what waits for later: [docs/beta-scope.md](docs/beta-scope.md).

## How it works

```
webcam → face model (MediaPipe, on device) → head pose → my head range → smoothing → cursor
                                           → wink / eyes-closed detection → input controller → click · pause · confirm
```

The full picture, with the file for each step and where to look when something breaks:
[docs/how-it-works.md](docs/how-it-works.md).

## Desktop app (paused since 2026-12-13): controls the real Windows mouse

Not updated for now: the browser version is the beta. It runs on Windows (Electron) and moves and clicks the **real** mouse, so it works in every program:
the browser, Word, YouTube, games.

- **Layout:** a sidebar (Home, the three setup steps with done marks, Cursor & timing, Shortcuts & help, a small live camera view) and a top bar with the status, Pause and a Mouse control on/off switch. Light and dark mode follow Windows.
- **Setup once (5 steps):** how it works (move, click, pause, stop) → camera and light check (light, distance, position) → 5-point head range → choose how to click (open mouth by default) with a live meter → speed & **Start Nohands**. The normal mouse keeps working the whole time: Nohands takes over only after the user presses Start Nohands and a 3-second countdown. Later launches wait for the switch, unless "Start Nohands when the app opens" is turned on.
- **Click lock:** while a click gesture is being held, the cursor stays still, so the click lands where I aimed (opening the mouth or winking moves the face a little).
- **Pause:** close both eyes for 2 s, or Ctrl+Alt+P (for a caregiver). **Re-center:** Ctrl+Alt+C.
- **Neck rest (v0.5.0):** the same neck clock as the browser demo, now for the real mouse. It counts only minutes of real head movement; after 4 min a small card appears at the bottom of the screen **on top of every program** ("Rest now" / "Later", 64 px buttons the head mouse can hit). It never takes the keyboard focus and never pauses by itself. Rest = close both eyes for 2 s; the card counts down 20 s. **Low-movement mode** (1.8× gain) and the reminder minutes are on the **Neck rest** page. Logic: `src/core/restCoach.js` + `src/desktop/restView.js`.
- **My insights (opt-in):** the four types of data analytics on this computer only. *Descriptive:* clicks that were right, wrong clicks per 10 min, minutes used. *Diagnostic:* compares wrong clicks in dark rooms, with backlight, after 20 minutes, mouth vs wink. *Predictive:* a small decision tree rates the current session Low / Medium / High risk after 2 minutes. *Prescriptive:* suggestions with an Apply button, so nothing changes until I approve it. Mark a wrong click with Ctrl+Alt+W. Export CSV for Pandas. Only numbers are kept, never camera images or face data, and they can be deleted.
- The face model and MediaPipe wasm are bundled, so it starts without the internet; if missing it falls back to the CDN.

```bash
npm install
npm run desktop        # build and open the desktop app
npm run desktop:dist   # make a portable Windows .exe in release/
```

Credit: the sidebar layout, step-by-step setup and per-gesture sensitivity meter were inspired by
[Google Project Gameface](https://github.com/google/project-gameface) (Apache-2.0). No Gameface code is included;
the ideas were rebuilt in JavaScript.

## Something not working?

In the browser demo, open **Settings → Copy debug info** and paste the text into a
[bug report](https://github.com/EastSea0817/touch-free-control/issues/new?template=bug_report.md).
It lists the version, settings and the last clicks, pauses and errors. It never includes camera images or face data.
For the Windows app, describe what happened and which setting you changed (a debug button there is planned).

## Want to help?

Start with an issue labelled
[good first issue](https://github.com/EastSea0817/touch-free-control/labels/good%20first%20issue) and read
[CONTRIBUTING.md](CONTRIBUTING.md). Trying the app with your hands in your lap and telling me what was hard helps too.

## How I check AI-written code

Most of this code was written with an AI coding assistant, and I am responsible for it. Every change is small,
tested (`npm test`, also on GitHub for every pull request), run by me by hand, and logged in
[AI_USE_LOG.md](AI_USE_LOG.md). The checklist: [docs/verification.md](docs/verification.md).

## Browser demo (web version)

- **Move the cursor** by turning my head.
- **Click** by looking at a target and holding the cursor still for about 1 second (dwell). This is the default from the first run (v0.6.4). A face move for clicking (close eyes then open, open mouth, raise eyebrows, pucker) is optional in Settings.
- **Default face map (v0.6.4):** pucker lips = right click, open mouth = scroll down, raise eyebrows = scroll up. Each can be changed or switched off in Settings; one move never does two things.
- **Pause** by closing both eyes for 2 seconds. Nothing is clicked while paused.
- **Hand gestures** (optional, off by default): make a fist to click, hold an open palm for 1.5 s to pause.
- **Risky buttons** (marked `data-risk="high"`) ask "Confirm?" and need a second press on "Yes" (any signal). A timeout cancels.
- **Neck rest built in** ("5-minute neck": in all 3 test sessions the neck was stiff by minute 5):
  - A **Neck** meter in the top bar counts minutes of real head movement (a still head while reading does not count).
  - After 4 minutes of head work a **rest nudge** appears. It only suggests: "Rest now" or "Later". It never pauses by itself.
  - **Rest = pause.** Close both eyes for 2 s; a 20-second rest resets the neck clock (a shorter rest resets part of it).
  - **Low-movement mode** (Home, Settings or the task): small head turns move the cursor 1.8× further, with steadier smoothing.
  - All of this is adjustable in Settings (reminder on/off, minutes, rest length). Logic: `src/core/restCoach.js`.
- **★ 3-minute sample task** (Home, or open the link with `?task=1`): reply to a short email (Send needs a second signal),
  take a 20-second neck rest (or skip it, your choice), hit 3 targets, then say how your neck feels.
  The summary line (time, rest, misses, low-movement on/off) can be read out to me. Logic: `src/core/sampleTask.js`.

The browser cannot move the real mouse, so the web app moves a virtual cursor inside its own pages.
The only network requests load the MediaPipe model and wasm files.

### Screens (browser demo)

Start-up guide (privacy, camera check, click style, calibration) → Home → ★ 3-minute sample task with a neck rest,
low-movement mode, three practice tasks
(targets, mock news, mock form with a high-risk Delete button) and Settings. Every screen works with
the virtual cursor alone; long pages get big Up/Down scroll buttons. Demo steps: `docs/demo-script.md`.

## Run it locally

```bash
npm install
npm run dev      # open the printed http://localhost:5173 link in Chrome
npm test         # unit tests (Vitest)
npm run build    # production build into dist/
```

The camera only works on `https://` or `localhost`, not when opening the HTML file directly.

## Dev mode (`?dev=1`)

Open `http://localhost:5173/?dev=1`:
- the real mouse moves the cursor, **C** = click, **P** = pause/resume
- face landmarks are drawn on the preview
- **Replay sample** plays a synthetic recording (talking, a click with a tracking drop, pause, a blocked click, resume, a click)
- **Record 3 s** downloads my blendshape numbers (no images) as JSON; **Load recording** replays one

## Folder structure

```
src/vision/   MediaPipe only (camera, face tracker, hand tracker)
src/input/    head pointer, smoothing, dwell, face click trigger, hand gestures, calibration (pure)
src/core/     settings, input controller (ACTIVE/PAUSED/CONFIRMING), input engine, debug log (pure)
src/data/     profile store (localStorage)
src/desktop/  desktop app page: click lock, environment check, gesture meters
electron/     desktop shell: window, real mouse (user32 via koffi), shortcuts
src/ui/       cursor, detection indicator, feedback, screens
src/dev/      replay and recorder
tests/        Vitest tests + fixtures
```

## Publish with GitHub Pages

1. Push to the `main` branch.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` runs the tests, builds, and deploys.
4. The link appears in **Actions → the latest run → deploy**, like `https://<user>.github.io/<repo>/`.
