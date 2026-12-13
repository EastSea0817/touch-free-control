# Mutation test (Stryker)

Why: tests that pass prove little if they would also pass on broken code. A mutation tool
plants small bugs ("mutants", e.g. `>` becomes `>=`) and checks whether a test fails.
Idea from Parth (supporter, SWE) and the professor's journal feedback.

Run: `npm run test:mutation` (about 6 minutes on 4 cores). Report: `reports/mutation/` (not committed).
Scope: logic only (`src/input`, `src/core`, `src/data`); UI and DOM files are left out.

## Result, 2026-12-13 (commit a86f68c, 288 tests)

Stryker planted 3,341 mutants. The tests killed 2,242 (plus 4 timeouts).

| Area | Mutation score |
|---|---|
| All logic files | **67.1%** (70.0% of covered code) |
| screenMapping.js | 95.5% |
| sampleTask.js | 90.0% |
| dwell.js (look to click) | 78.4% |
| restCoach.js | 73.3% |
| headPointer.js | 73.2% |
| faceClick.js | 72.8% |
| inputEngine.js | 53.1% |
| eyeClick.js (close-eyes click / pause) | 51.5% (weakest) |

What I take from it: the tests catch about 2 of 3 planted bugs. The weakest file, the eye
pause, is exactly where a real tester (interview 3) found a bug. Next: more tests for
`eyeClick.js` and `inputEngine.js` until both are above 70%.
