# Development history

Skrivemaskin has been tracked in git since December 2026. The entries before that are reconstructed from my dated working notes, file dates and the app's own data, so they describe decisions and results rather than individual commits.

## May 18, 2026: First version

**Goal:** get exam-style feedback on every text I write, and see which mistakes keep coming back, instead of judging each text alone.

- One HTML page with all logic inline, plus a small Node/Express server that keeps the API key off the page.
- Each text is scored on the five official Norskprøven criteria, and errors are sorted into a fixed list of error codes.
- Next to the assessment, the app gives a corrected version of the text, a stronger C1 rewrite to compare against, and a chat to discuss the feedback.
- I then entered my older texts, going back to February 2026, so the history started with real data.

## May 19, 2026: Calibration fixed

**Problem:** to keep scores consistent, every assessment compares the text with example answers at each level. Those examples had been written by the AI itself, all on the same topic. The app was grading against its own idea of each level. I wrote the problem up in [calibration.md](calibration.md).

**Fix:**
- The examples are now real exam texts at B1, B2 and C1, rated by certified examiners (published by HK-dir).
- The descriptions of each criterion use the official assessment form's wording.
- The overall result follows the exam rule that it is never higher than the weakest criterion. It used to be an average.
- The second "examiner" pass no longer presents C2 as a possible result, because the exam doesn't award it.

## May 20, 2026: Dashboard, statistics and a review round

**Dashboard rebuilt** around one question, "how far am I from C1?", in six parts:
- current level, with the weakest criterion highlighted
- a trend line with a rolling average
- the weakest criteria as bars
- a forecast of when I reach C1, from a linear trend over recent texts
- the errors to work on first
- which text types I have covered

**Statistics page** in five parts:
- trends for each criterion
- a full error table with first and last appearance
- sentence complexity over time
- where the strict examiner disagrees with the main pass
- a C1 forecast for each criterion

**Review round:** a separate model audited the finished app, and I worked through its list:
- **Error tracking by code:** recurring ("fossilised") errors are now detected by error code across the last 8 texts, not by exact wording. The same mistake phrased differently used to slip through.
- **Error life cycle and resolution rate:** each error has a first and last appearance and a status, and each text type shows how many of its errors have been resolved.
- **Drill queue with spaced repetition:** an error comes back after 1, 2, 4, 7, 14 and then 30 days.
- **Stricter second opinion:** the examiner pass is told to assume the first score was too generous, so the gap between the two is a useful warning.
- **Lower running cost:** each task uses the smallest model that does it well, and a panel shows the cost of every call.
- **Data safety:** backup export and import with validation; a guard so a stale selection can't trigger a deletion; checks on settings input.
- **A 20th error code** for self-centred, informal framing in formal genres.
- **No more cut-off answers:** the main assessment sometimes stopped mid-answer. Its output limit went from 3,200 to 5,000 tokens, and a cut-off answer now gives a clear error instead of a broken result.

**Lesson:** that round was too big for one go, and the review afterwards found regressions. Since then, work has been planned in phases with bug fixes first.

## Late May 2026: Planning and the link with Vocab Machine

- **Roadmap:** one model proposed ideas and a second critiqued them, specified them and put them in order. The result is a four-phase plan. Two features (gap-fill exercises and a drill redesign) are deliberately on hold until there is enough data to justify them.
- **Shared word log:** each assessment records how I used specific words in a file shared with Vocab Machine, my vocabulary app. It held 179 observations from February to May 2026. Feeding these back into the word list is the main open integration.

## December 2026: Security, clean-up and tracking

- **Dec 7:** the server now listens on this computer only and rejects API requests from other websites. Before, it was reachable from the local network with an open endpoint that used my API key. I also put the project under git and wrote the README.
- **Dec 9:** a scare with data that seemed to be lost, because browser storage is tied to one browser and one address. Now every change is also written to a private, git-tracked data folder. An empty browser can no longer overwrite a full copy; instead the app offers to load the saved one.
