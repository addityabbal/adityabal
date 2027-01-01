---
title: "Vedic Astrology Report"
slug: "astrology"
shortSlug: "astro"
tagline: "Birth details in. A chart, a report for today and a life report out."
type: "ai"
status: "live"
year: "2026"
role: "Personal project"
stack: ["TypeScript", "Astronomy Engine", "Cloudflare Workers AI", "Llama 3.3 70B", "Astro", "Cloudflare D1", "Turnstile", "Three.js", "Blender"]
metrics:
  - value: "10"
    label: "sections in the life report"
  - value: "5"
    label: "charts checked against AstroSage"
demoUrl: "/astrology/3d"
order: -1
featured: true
buildNotes:
  endToEnd:
    - step: "You pick your birthplace from a town list. The list gives its latitude, longitude and time zone, and the search runs in your browser."
      source: "src/scripts/astrology.ts, public/places"
    - step: "Your birth time is converted to universal time in your browser, using the clock rules in force there on that date."
      source: "src/lib/astrology/time.ts"
    - step: "Code on the server calculates the planet positions, rising sign, houses and life periods. No AI estimates them."
      source: "src/lib/astrology/chart.ts"
    - step: "The chart is turned into plain facts, and each rule whose facts are all true is matched. The rules come from astrology books and are written in fresh words."
      source: "src/lib/astrology/facts.ts, src/lib/astrology/report.ts"
    - step: "AI rewords the matched rules. It never sees your name, birth details or birthplace. Code drops any sentence that doesn't match the rules it points to, and the plain wording is shown if a section fails."
      source: "src/lib/astrology/wording.ts, src/pages/api/astrology.ts"
    - step: "If you ask for a PDF, your own browser makes the file."
      source: "src/scripts/astrology-pdf.ts"
  stack:
    - layer: "Planet positions"
      choice: "Astronomy Engine, not Swiss Ephemeris"
      why: "It has a free MIT licence. Swiss Ephemeris needs the whole project under AGPL, or a paid licence."
      source: "package.json"
    - layer: "Website"
      choice: "Astro on Cloudflare Workers"
      why: "The rest of this site already runs on it."
      source: "astro.config.mjs, wrangler.jsonc"
    - layer: "AI wording"
      choice: "Llama 3.3 70B on Workers AI, limited to the matched rules"
      why: "TODO (Aditya): why AI wording instead of the fixed wording of each rule?"
      source: "src/pages/api/astrology.ts"
  storage:
    - store: "D1 (adityabal-demos)"
      holds: "the rules, a daily limit on AI wording, a count of uses and an anonymous request log"
      why: "The rules stay private and can be corrected without redeploying the site."
      source: "migrations/0003_astrology.sql"
    - store: "Static files"
      holds: "town names with latitude, longitude and time zone"
      why: "The text you type into the birthplace box is not sent to a place-search company or to this site."
      source: "public/places, scripts/astrology-places.py"
  decisions:
    - decision: "Birth details are used once, then dropped"
      why: "There is no store of private details to protect. Your name never leaves your browser."
      source: "src/pages/api/astrology.ts"
    - decision: "The PDF is made in your browser"
      why: "No copy of your report is left on a server."
      source: "src/scripts/astrology-pdf.ts"
    - decision: "Every point has a Why? that shows the chart position behind it"
      why: "A reader can check what a statement is based on."
      source: "src/lib/astrology/facts.ts"
    - decision: "Lahiri ayanamsa and whole-sign houses"
      why: "TODO (Aditya): why these settings over other Vedic settings or Western astrology?"
      source: "src/lib/astrology/chart.ts"
    - decision: "Ten life sections, with luck and without hobbies"
      why: "TODO (Aditya): why did you leave hobbies out?"
      source: "src/lib/astrology/report.ts"
  aiVsMe: "TODO (Aditya): what AI did, and what you decided."
  change:
    - text: "TODO (Aditya): what would you change after launch?"
      source: "src/pages/astrology/index.astro"
---

## Overview

Enter your name, birth date, birth time and birthplace. The app works out your Vedic birth chart, then shows a report for today and a ten-part life report. You can download it all as a PDF.

There is also a [3D kundli](/astrology/3d): the birth chart as a sky you can look around in, which folds into a flat North Indian chart. Its artwork was [made in Blender](/astrology/how-i-built-this#3d-kundli).

## Problem

> **TODO (Aditya):** Write the problem statement. Who is this for, and what do they use today?

## Approach

- **Code calculates, AI only words.** Planet positions, houses and life periods come from code. AI never estimates them.
- **Every statement has a rule behind it.** Rules come from astrology books, written in fresh words. Each point shows the chart position it is based on. Where the books give no advice, a short general tip is added and labelled as not from the books.
- **Careful by design.** It does not predict death, illness or disaster, and it does not give medical, legal or financial advice.
- **Honest gaps.** Without a birth time, the parts that need one say so.

## Architecture

- **Interface:** an Astro page. The town search, birth time conversion and PDF run in the browser.
- **API:** one server route calculates the chart and matches the rules stored in Cloudflare D1.
- **Model:** Llama 3.3 70B on Cloudflare Workers AI rewords the matched rules. A check then drops any sentence that strays from them.
- **Protection:** origin check, per-IP rate limit, Cloudflare Turnstile before a 3D kundli opens or a report is made, and a daily limit on AI wording.
- **Privacy:** birth details are used for one answer and not stored or logged. The name never leaves the browser.

More detail is on the [How I built this](/astrology/how-i-built-this) page.

## Demo

[Create a report you can download as a PDF](/astrology). It is for guidance and entertainment.

## Results

Five public birth charts were compared with AstroSage on the same settings. Every planet landed in the same sign and the same quarter of its birth star.

## Learnings

> **TODO (Aditya):** Add what you learned building and shipping this.
