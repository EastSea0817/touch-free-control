# Usability test 1: Yurim (2026-12-11)

Tester: Yurim, a classmate (no motor impairment), on my laptop's webcam, browser try-out.
Length: about 34 minutes, including about 15+ minutes of real head use.
Recording: Clova Note transcript (Korean/English), used with her permission.

## Neck clock (self-rated stiffness, 1 = fine, 5 = very stiff)

| Time into the session | Rating |
|---|---|
| ~10 min | 2–3 |
| ~18 min | 3 |
| ~32 min (15+ min of head use) | 4 |

Rest helped, but the neck still got stiffer over time. This supports the built-in rest and
my goal of designing for a tired neck rather than adding features.

## Key quotes (translated)

- "Recognition works well, except bending the head down." (looking down was the hardest move)
- "It's a bit too sensitive. One adjustment is too fine." (the cursor moved while she tried to click)
- "It would be good to start with it set lower." (default cursor speed)
- "When the close-eyes click is ready, I'd like a sound. I didn't know when to open my eyes."
- "A Home button so I don't have to scroll up."
- Biggest insight: "I only found the scroll and right-click settings, and which face moves can be
  used, after going into Settings. It would be good to test at the start which parts of my face
  can be linked to which function, and set it up then. That's probably the key."

## What I changed (v0.6.1)

| Problem seen in the test | Change |
|---|---|
| Cursor too sensitive, shaky while aiming | Default speed 1.2 -> 1.0, smoothing 0.5 -> 0.65, plus an 8 px dead zone: tiny head wobble no longer moves the cursor. Old saved profiles get the calmer values once. |
| Looking down strains the neck | A 25% smaller nod reaches the bottom of the screen (`downEase`). |
| Did not know when to open the eyes (close-eyes click) | Two high pings when the click is ready ("open now"). The pause/rest sound is now slow, low and falling, so the two are easy to tell apart. |
| Hold-still click switched off in the guide -> nothing could be clicked | Hold-still click is always on as a backup and cannot be switched off until a face click move is picked. |
| Confirm question disappeared before it could be read | 6 s -> 10 s. |
| Did not know right click / scroll moves existed | The start-up guide now maps click, right click, scroll down and scroll up on ONE screen, each with a live bar to try the move. Practice missions open right after the guide. |
| Practice jumped to the Settings screen | Right click and scroll moves are picked inside the mission box. |
| Right click did not work with "open mouth" | The mission explains that right click needs a different move (or Wink). |
| Small −/+ buttons, important settings at the bottom | Cursor speed, steadiness and hold-still time are 1–5 buttons in a row; cursor speed and face moves are at the top; every move has an emoji. |
| No easy way back | Back button in the top bar (the bar stays at the top). The bar also shows which move does what. |
| Unclear buttons | Scroll buttons say "Scroll up / Scroll down"; the target task says to press the target that lights up, numbers are not an order. |
| Smile fired from normal smiling; mouth-to-side and lower-eyebrows hardly recognised | Smile needs a big smile (0.8), pucker 0.6; mouth-to-side and lower-eyebrows are hidden from the lists. |

## Not changed (future plan)

- Voice typing (for example: a wink or pucker turns on dictation). Good idea, but too big before Demo Day.
- A full guided "find your moves" test that measures each face move and suggests a mapping.
- Bigger buttons on real websites (needs the Chrome extension).
