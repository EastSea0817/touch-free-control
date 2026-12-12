# Usability test 2: Sayeong (2026-12-11, 11:45 pm)

Tester: Sayeong, a classmate (no motor impairment), first time using Nohands, browser try-out on my laptop.
Length: about 17 minutes (kept short because the tester had a cold). Version tested: v0.6.1 (after test 1 fixes).
Recording: Clova Note transcript (Korean), used with permission.

## Neck clock (self-rated stiffness, 1 = fine, 5 = very stiff)

| Time | Rating |
|---|---|
| ~11 min | about 1 ("nothing yet"), but "about 3 if I had to use it all day" |
| end (~16 min) | the chin hurt when reaching the top-left and top-right corners |

## Key quotes (translated)

- "Opening the mouth is definitely easier." Both testers picked open mouth as the click: it feels intuitive.
- "The clickable parts could pull the cursor in a bit more." (the cursor kept moving while clicking)
- "I didn't pick close-eyes because with my eyes shut I can't check the screen."
- "What is 'Neck'?" (the neck clock bar was not explained)
- Calibration: "Quite uncomfortable." It was not clear where exactly to look.
- "Having many things I can control is helpful for a user." (keep the detailed Settings)
- "It would be best if it worked well without posture reminders; but if they appear, I can fix my posture."
- Summary: "A good product from a good idea. The two biggest problems: buttons at the edges need a big head turn, and the cursor keeps moving when I try to click."

## What I changed (v0.6.2)

| Problem seen in the test | Change |
|---|---|
| Cursor slides off a button while clicking | Sticky buttons: over anything clickable the dead zone grows from 8 to 22 px, so small head moves do not move the cursor off it. A real head turn still leaves. |
| Close-eyes click not picked: "I can't see the screen" | Its card now says it freezes the cursor so it cannot drift, and a ping says when to open. |
| Top corners hurt the chin | A 15% smaller upward tilt reaches the top (`upEase`), on top of the easier downward nod from test 1. |
| Top bar scrolled away on long pages (test 1 fix did not work) | Real cause found: the page body was exactly one screen tall, so the sticky bar left with it. Fixed in CSS. |
| Calibration: unclear where to look | Big arrows (↖ ↗ ↘ ↙ ⊙) and "look straight at the circle", in the browser and the desktop app. |
| "What is Neck?" | Bar renamed "⏰ Neck rest" with a tooltip; the guide explains that a rest is suggested after about 4 minutes of head work. |
| Hold-still click being the default was not explained | Guide says "Hold-still click is on by default". |
| Leaning forward / chin out | Posture tip in the guide ("sit back, tuck your chin in a little") and in every rest reminder. |
| Eyebrows hard to see with small eyes or hair; big smile not recognised from a normal distance | Big smile hidden from the lists; the eyebrow hint says to pick another move if hair covers the brows. |
| "Skip this one" too small | Now a full-size button (at least 64 px tall). |
| Scroll hunt: unclear that the cat must be clicked | Task text says "then CLICK the cat". |
| What to do after the missions | The last screen says what to try next, with Home and Settings buttons. |
| News articles too short to practise scrolling | Each article is now a full, made-up news story, with a Back button at the bottom too. |

## Not changed

- Settings stay detailed: the tester said many controls help (test 1 asked to simplify the look, which v0.6.1 did with 1–5 buttons).
- Dwell on real websites (YouTube etc.) would click things by accident: that is why the face click and close-eyes click exist. A future Chrome extension should start with dwell off.
