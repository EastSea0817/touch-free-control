# Beta scope (Demo Day)

Advice from the course and from hackathon judges says the same thing: pick one narrow, real problem,
build the happy path for it really well, and lead the demo with the problem, not the technology.

## The beta in one sentence

> Someone who can't use their hands opens one link, and uses a computer screen with their head and face only:
> they move the cursor by turning their head, click by looking at a button and holding still, right-click by
> puckering their lips, scroll by opening their mouth (down) or raising their eyebrows (up), and rest their neck
> when the app suggests it.

Since v0.6.4 (2026-12-13) the **browser version is the beta I submit and demo**. It opens from one HTTPS link
on any laptop with a webcam, which is what the course asks for (classmates try it during my session).
The Windows app (real mouse in every program) is paused and comes back later.

## Core flow (must work every time)

1. Open the link → start-up guide: privacy, camera check (face, distance, centre).
2. Step 3 "Choose how to click": **look and hold = click** is already on. Pucker / open mouth / raise eyebrows
   are already mapped to right click / scroll down / scroll up; I can try each one with a live bar.
3. Fit the cursor to my head range (calibrate: centre + 4 corners), or skip.
4. Do a short task with hands in lap: **★ 3-minute task** (reply to an email, rest the neck, hit 3 targets)
   or **🎮 Practice missions** (move, click, bubble game, right click, scroll hunt, rest).
5. A risky button (Delete my account, Reset) asks "Confirm?" and needs a second, different signal; a timeout cancels.
   (The practice email's Send has no confirm on purpose: testers got stuck on it, PR #17.)
6. Pause by closing both eyes for 2 s; nothing is clicked while paused. Same again to resume.

## Default face map (v0.6.4, my decision on 2026-12-13)

| Action | Move | Why |
| --- | --- | --- |
| Click | ⏳ look and hold (dwell, ~1.2 s) | No face move to learn. Test 3: the tester could not wink at all and gave up. |
| Right click | 😗 pucker lips | A distinct move; it fired a little too easily in test 1, so it needs a stricter level (0.6). |
| Scroll down | 😮 open mouth | A big move; the jaw goes down. Must be held 0.3 s so talking does not scroll (tested on synthetic talking frames, not yet on a real person). |
| Scroll up | 🤨 raise eyebrows | The brows go up. Test 2: hard to see with hair over the brows, so it can be changed in Settings. |
| Pause | 😌 close both eyes 2 s | Always one signal away. |

A face move for clicking (for example "close eyes, then open") is optional, in Settings.

## AI and data in the beta

- **On-device face model:** MediaPipe FaceLandmarker turns each camera frame into head pose and
  52 expression scores, in the browser. No image leaves the device.
- **My own decision logic on top:** scale-invariant head pose, One Euro smoothing, debounce + hysteresis +
  refractory time for each face move, a personal "eyes closed" line that learns my own open-eye score
  (test 3 fix), confirmation for risky actions.
- **Not shipped (my decision, 2026-12-13): the personal intent classifier** (k-NN in plain JS on my own short
  recordings, telling an intentional open mouth from talking or yawning) and **"My insights" in the browser**
  (usage analytics with a small decision tree; it exists only in the paused Windows app).
  *Why no-ship:* adding them would change the core click and scroll behaviour hours before Demo Day, with no time
  to test them on real people, and a wrong click is worse than a missed one. The beta uses measured rules
  instead (a 0.3 s hold before scrolling, debounce, hysteresis, a personal "eyes closed" line).
  *Next milestone:* build the classifier, record talking/yawning look-alikes, and compare false scrolls per
  10 minutes with and without it.

## Later (not for the beta)

- The Windows app (real mouse in every program), signed installer, Mac version
- The personal intent classifier, if it is not built for Demo Day
- An on-screen keyboard; voice typing (idea from test 1)
- A Korean version of the on-screen text; mobile / tablet
- Login, accounts, cloud sync: **not planned** (everything stays on the device)

## Demo checklist

- [ ] Start with the problem: who can't use a mouse, and what that costs them (one sentence + one quote).
- [ ] Demo the browser link with my hands in my lap.
- [ ] Classmates try the link: hands-on tasks in [demo-script.md](demo-script.md).
- [ ] Have a backup video in case the room light or camera fails.
- [ ] End with numbers from testing (neck rating, what failed) and what I changed because of it.
