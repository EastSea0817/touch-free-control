# Rubric checklist (DA200-2 Final Project Guide)

Where the evidence for each deliverable is in this repository, and what is still missing.
Source: *DA200-2 Final Project Guide (Fall 2026)* (the version I downloaded on Oct 22). Dates in that PDF:
slides + beta link + repo + backup video **Mon Dec 14, 23:59 PT**; Demo Day **Dec 15 / Dec 17**;
final report **Sat Dec 19, 23:59 PT**. I check Canvas for any change to these dates.

Legend: ✅ in the repo · 🟡 partly · ❌ missing · ✍️ I write it myself (slides / report / journal)

## A. Demo & presentation (30%)

| # | Deliverable | Evidence in the repo | Status |
| --- | --- | --- | --- |
| A1 | Problem & users | README (who it is for); 3 usability tests: `docs/interview1-yurim.md`, `interview2-sayeong.md`, `interview3-sangyeol.md` | 🟡 testers have no motor impairment; say so honestly, plus who the real users are |
| A2 | Research synthesis | Persona "Sora" is mentioned in `docs/HANDOFF.md`; no persona / journey map file | ❌ ✍️ persona + journey map in slides; label synthetic personas |
| A3 | Design-to-build process | `AI_USE_LOG.md` (every build step), version history v0.5 → v0.6.4, PRs on GitHub, `docs/beta-scope.md` | 🟡 ✍️ one slide: spec → sprints → test fixes |
| A4 | Service design | `docs/how-it-works.md` (technical blueprint, mermaid diagram) | 🟡 ✍️ value proposition + service blueprint |
| A5 | Working beta | GitHub Pages link; hands-on tasks in `docs/demo-script.md`; 282 tests | ✅ after PR #21 is merged and deployed; ✍️ backup video |
| A6 | Technical walkthrough | `docs/how-it-works.md`, README "How it works", folder structure | ✅ |
| A7 | Verifying AI code | `docs/verification.md` (rules, manual checklist, privacy/security audit), `AI_USE_LOG.md`, tests, CI | ✅ ✍️ run the audit once before sharing the link |
| A8 | Responsible design & impact | Privacy rules (no frames stored/sent), confirmation for risky actions, pause, neck rest, look-and-hold for people who cannot wink; **no-ship decision** in `docs/beta-scope.md` | ✅ ✍️ |
| A9 | Evaluation & next steps | 3 test write-ups with "what I changed"; `docs/beta-scope.md` "Later" | ✅ ✍️ bug bash (Lesson 27) findings are not in the repo |
| A10 | Supporter group | nothing in the repo | ✍️ from my journal |
| A11 | Submission | slides PDF, beta link, repo link (shared with the instructor), backup video, AI-use note at the end of the slides | ✍️ |

## B. Final report (30%)

| # | Section | Where to take it from | Status |
| --- | --- | --- | --- |
| B1 | Executive summary | README first lines, `docs/beta-scope.md` "in one sentence" | ✍️ |
| B2 | Problem & users | interview files; who is affected differently (small eyes paused by themselves in test 3; hair over brows in test 2; people who cannot wink) | ✍️ |
| B3 | Design-to-build | `AI_USE_LOG.md`, PR history, decisions with alternatives (wink → look and hold; Windows app → web beta) | ✍️ |
| B4 | Implementation & AI/data concepts | `docs/how-it-works.md`; concepts: face landmark model, blendshapes, scale-invariant features, One Euro filter, debounce/hysteresis, personal baseline for "eyes closed"; the k-NN no-ship decision | ✍️ |
| B5 | Verifying AI code | `docs/verification.md`, `AI_USE_LOG.md`, tests per change, where the AI was wrong (for example: on 2026-12-13 the AI re-added a confirm to "Send reply" because an old code comment said Send is high-risk, but I had removed it on purpose in PR #17 after testers got stuck; I caught it and reverted it, and fixed the stale comment) | ✅ ✍️ |
| B6 | Ethical & societal | privacy on device, no accounts, inclusion (no-wink users, small eyes), neck strain, not a medical device | ✍️ |
| B7 | Evaluation & improvement | 3 tests + fixes; bug bash | ✍️ |
| B8 / B9 | Supporter group; reflection | journal | ✍️ |
| B10 | References, AI-use note, repo link | Gameface credit (README), MediaPipe docs, `AI_USE_LOG.md` | ✍️ |

## Gaps in the beta itself

1. **Decided: no-ship** (2026-12-13) for the personal k-NN intent classifier and for "My insights" in the
   browser: too risky to change the core click and scroll behaviour hours before Demo Day. Reason and next
   milestone: `docs/beta-scope.md`. In the slides (Trust / A8) and report (B4, B6), explain the decision and
   the measured rules the beta uses instead.
2. **The new default moves are not tested on a real person yet** (look and hold, pucker, mouth scroll,
   eyebrow scroll, talking). One short test with a classmate before Demo Day gives real numbers for A9 / B7.
