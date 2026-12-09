# Skrivemaskin

A writing coach for the Norskprøven C1 exam. Paste in a Norwegian text and it is assessed the way an exam examiner would assess it. It shows what to fix, and tracks progress across every text you've written.

I built it to prepare for the exam myself, and the interface is in Norwegian.

![The dashboard](docs/screenshots/dashboard.png)
*The dashboard: current level and weakest criterion, the trend across all texts, a forecast to C1, and the errors to work on first.*

## What it does

**Assesses like the real exam.** Each text is scored on the five official Norskprøven criteria, in the language of the official assessment form.
- As in the exam, the overall result is never higher than the weakest criterion.
- A second, deliberately strict "examiner" pass scores the text again, and the app shows where the two disagree.

**Calibrated against real exam texts.** The first version compared texts with example answers the AI had written itself, so it was grading against its own idea of each level. I documented the problem ([docs/calibration.md](docs/calibration.md)) and replaced those examples with real exam texts rated by certified examiners (HK-dir).

**Finds patterns, not just mistakes.** Errors are sorted into a 20-code list. The app tracks which errors keep coming back (fossilised errors), which appear across different kinds of text, and which ones you have resolved.

**Shows the way to C1.** The dashboard covers five things:
- your current level and weakest criterion
- a trend line across all your texts
- a forecast of when you'll reach C1, based on your recent scores
- the errors to work on first
- which text types you have covered

A drill queue brings errors back at growing intervals until they stick.

**Helps while you write.** A live register check flags words that are too informal as you type, without any API calls. After assessment you get:
- a corrected version of your text
- a stronger C1 rewrite to compare against
- a chat to discuss the feedback

**Respects the budget.** Each task uses the smallest model that does it well, and a panel shows the cost of every call.

![Statistics](docs/screenshots/statistics.png)
*Statistics: trends for each of the five exam criteria, and every error code with its text types, first and last appearance, and recent trend. FOSSILISERT marks errors that keep coming back.*

## How it was built

The decisions behind it, with dates and measured results, are in [docs/HISTORY.md](docs/HISTORY.md).

## Built with

- Node.js and Express for a small local server that keeps the API key off the page.
- Plain HTML, CSS and JavaScript in a single file, with no build step.
- The Claude API.
- Developed with Claude Code.

## Run it

```bash
npm install
cp .env.example .env    # add your own Anthropic key
npm run dev             # then open http://localhost:3002
```

The server only accepts requests from your own machine.
