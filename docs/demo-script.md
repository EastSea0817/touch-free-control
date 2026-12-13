# Demo Day script (browser version, v0.6.4)

My hands stay in my lap the whole time. Link: https://eastsea0817.github.io/touch-free-control/

## My live demo (about 5 minutes)

1. **Privacy first.** Open the link. The guide says the camera is processed on this device only;
   "Camera on" and ACTIVE are always visible. I look at **Next** and hold still: the ring fills and it clicks.
2. **How to click.** Step 3: look and hold is already on. I try the other moves with their live bars:
   pucker = right click, open mouth = scroll down, raise eyebrows = scroll up.
3. **Task.** ★ 3-minute task: reply to the email and send it. Then in **Fill in a form**, **Delete my account**
   asks "Confirm?" and wants a *different* signal; I let the timer run out. *Point out: risky actions never run
   on one gesture. (Send in the practice task has no confirm on purpose: in testing, people got stuck on it, PR #17.)*
4. **Talking does not scroll.** I keep talking while I explain: the page does not move. Then I open my mouth
   and hold it: it scrolls, and the cursor stays where it was.
5. **Rest.** The neck clock suggests a rest; I close both eyes for 2 s: PAUSED, nothing clicks.

## Hands-on tasks for classmates (one or two, about 3 minutes each)

Sit about an arm's length from the laptop, face the light, hands in your lap.

- **Task A, Practice missions** (Home → 🎮 Practice missions, or open the link with `?missions=1`):
  touch the 4 stars, click 3 circles by looking and holding, pop the bubbles, right-click the gift with a pucker,
  scroll down to find the cat with your mouth open, then rest your eyes for 2 s.
- **Task B, 3-minute task** (Home → ★ Try it, or `?task=1`): reply to Mina's email, take the neck rest, hit 3 targets,
  then tell me how your neck feels (1 = fine, 5 = very stiff).

What I write down for each person: did they finish, how many wrong clicks or scrolls, neck rating, one quote.

---

# Interim demo script (Nov 3, older version with wink click)


I do everything with my head and face only. My hands stay in my lap.

1. **Start (privacy first).** Open the link. The start-up guide says the camera is processed on this
   device only. I hold the cursor still on **Next**. *Point out: "Camera on" and the ACTIVE badge are always visible.*
2. **Camera check and click style.** The three checks turn green. I choose **Wink** by holding still on it,
   then **Fit the cursor to me**: I turn my head to the centre and the four corners.
3. **Task (b): news.** From Home I open **Read the news** and wink to open the library article.
   *Point out: normal blinking and talking while I explain do not click (two eyes, under 0.3 s).*
4. **Safety.** In **Fill in a form** I choose any topic and how often and press Save. Then I wink on
   **Delete my account**: it does NOT delete; it asks "Confirm?" and wants a *different* signal.
   I let the timer run out, and nothing happens. *Point out: confirmation-gated high-risk actions.*
5. **Pause and settings.** I close both eyes for 2 seconds: PAUSED, and a wink does nothing.
   Close again to resume. Open **Settings** and show that wink hold time and dwell time are my own rules.

Close with what comes next: my personal intent classifier (k-NN on my own recordings) to cut false clicks,
measured as false clicks per 10 minutes, and then a desktop version that controls the real mouse.
