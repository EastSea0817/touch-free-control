# Usability test 3: Sangyeol (2026-12-12, 9:40 pm)

Tester: Sangyeol, a friend (no motor impairment), first time using Nohands, browser try-out (the Demo Day version).
Length: about 7 minutes. The tester gave up after a few minutes. Version tested: v0.6.2.
Recording: Clova Note transcript (Korean), used with permission.

## What happened

- He could not wink at all: "I don't know how to wink."
- Nohands kept pausing by itself although his eyes were open: "Look, I didn't close my eyes and it says they are closed." My note: people with small eyes, or sitting far from the camera, can look "closed" to the face model.
- Raising the eyebrows was also read as "eyes closed".
- He got frustrated and stopped ("I'm not doing this"). A second friend (Minjae) tried the same 2-second pause and it worked for him, so the problem depends on the face.
- My own note after the test: "It works, but the UX of the 2-second eye pause is not good for everyone."

This was the most useful failure of the three tests: it showed that a fixed threshold that works for me and two testers can lock out another person completely.

## What I changed (v0.6.3)

| Problem | Change |
|---|---|
| Open but narrow eyes counted as closed, so Nohands paused itself | Personal eyes-closed line: Nohands learns the user's normal open-eye score in the first moments and puts the "closed" line 0.25 above it (between the user's setting and 0.8). A real close still pauses; a narrow open eye no longer does. |
| Raising the eyebrows counted as closed eyes | While the eyebrows are clearly raised, the eyes never count as closed (no pause, no close-eyes click). |
| Could not wink | Wink left the click lists (web guide, Settings, desktop app). People who already picked it keep it. |

Tests: `tests/interview3.test.js` (narrow open eyes for 10 s never pause; a real 2.5 s close still does; 3 s of raised eyebrows never pauses; wink not offered).

## Future plan

- A short "eye check" in the guide that measures open and closed eyes and sets the line directly.
- A pause signal that does not use the eyes at all (for example a long mouth hold or a dwell on the Pause button that also resumes).
