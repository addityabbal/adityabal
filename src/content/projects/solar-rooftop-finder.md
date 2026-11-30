---
title: "Solar Rooftop Finder"
slug: "solar-rooftop-finder"
shortSlug: "solar"
tagline: "One pincode in. The rooftops worth a solar site visit out. Built to run at ₹0 a month."
type: "ai"
status: "live"
year: "2026"
role: "Personal project"
stack: ["Python", "DuckDB spatial", "Overture Maps", "NASA POWER", "Cloudflare Pages Functions", "Workers KV", "D1", "Workers AI · Llama 3.3 70B", "GitHub Actions", "MapLibre"]
metrics:
  - value: "₹0"
    label: "monthly infrastructure, all on free tiers"
  - value: "8,827"
    label: "buildings scored in one pincode (400709)"
  - value: "100%"
    label: "number faithfulness on 30 AI summary eval cases"
demoUrl: "https://solar.adityabal.com"
repoUrl: "https://github.com/addityabbal/solar-rooftop-finder"
order: 0
featured: true
buildNotes:
  endToEnd:
    - step: "An installer types a 6-digit pincode on solar.adityabal.com, a plain HTML and JavaScript page on Cloudflare Pages."
      source: "web/"
    - step: "A Pages Function looks the pincode up in Workers KV. If it has been built, the ranked roofs come back in one read."
      source: "functions/api/pincode/[pin].ts"
    - step: "If not, the Function logs the request in D1 and, while under the cap of 25 builds a day, starts the build-pincode GitHub Actions workflow."
      source: "functions/api/pincode/[pin].ts, wrangler.toml"
    - step: "The Python pipeline finds the pincode's centre, and DuckDB reads only the matching slices of Overture's buildings, places and roads from public S3."
      source: "pipeline/build_pincode.py, page#architecture"
    - step: "It adds NASA POWER sunlight, does the solar maths and scores every roof 0 to 100 (area 40, sunlight 20, public contact 20, commercial 10, payback 10)."
      source: "page#architecture, docs/decisions.md"
    - step: "One Workers AI call (Llama 3.3 70B) turns the computed numbers into an English and Hindi summary. Code checks every number, retries once, then falls back to a template."
      source: "pipeline/lib/ai_summary.py, page#architecture"
    - step: "The top 500 roofs are written to KV through Cloudflare's API. The page polls a status Function until they're ready, then draws the map (MapLibre) and the ranked table."
      source: "pipeline/lib/publish.py, functions/api/status/[pin].ts"
  stack:
    - layer: "Pipeline"
      choice: "Python and DuckDB spatial, run in GitHub Actions"
      why: "It runs at ₹0 on free tiers, and the live site only ever reads KV."
      source: "docs/decisions.md"
    - layer: "Building data"
      choice: "Overture Maps footprints, not a model of my own"
      why: "Roof detection is already done upstream, for free. My own model would cost imagery licences and months."
      source: "docs/decisions.md"
    - layer: "Front end"
      choice: "Plain HTML and JavaScript on Cloudflare Pages, MapLibre on OpenFreeMap tiles"
      why: "Code a reviewer can follow without a framework. An earlier Next.js version is kept under a git tag."
      source: "docs/decisions.md"
    - layer: "Summary model"
      choice: "Llama 3.3 70B on Workers AI, not 8B"
      why: "Hindi quality matters, and it's one call per pincode, roughly 150 to 300 neurons, well inside the free 10,000 a day."
      source: "docs/decisions.md"
  storage:
    - store: "Workers KV"
      holds: "one JSON result per pincode, the top 500 roofs, about 270 KB each"
      why: "Every visit is a single key read, which keeps traffic inside the free tier however many people come."
      source: "docs/decisions.md, page#results"
    - store: "D1 (solar-db)"
      holds: "the build log (pincode, status, error) and opt-in quote requests, each stored with the exact consent text the person agreed to"
      why: "The build log has to answer questions KV can't: is this pincode already queued, and how many builds ran today against the cap of 25. Leads need a row each, with the consent text beside them. KV stays for what it does best, one fast read per visit."
      source: "migrations/0001_init.sql, functions/api/pincode/[pin].ts"
  decisions:
    - decision: "Precompute once per pincode, never per visitor"
      why: "It keeps Workers AI, KV and CPU inside free limits however many people visit. A daily cap keeps it there."
      source: "docs/decisions.md, page#learnings"
    - decision: "An opt-in quote form instead of collecting residents' contacts"
      why: "Under the DPDP Act 2023, personal data needs consent. Only public business listings are shown."
      source: "docs/decisions.md"
    - decision: "Nearest named road plus a Plus Code instead of reverse geocoding"
      why: "Free geocoders allow about one request a second, and a pincode can hold 20,000 buildings."
      source: "docs/decisions.md"
    - decision: "Check the official pincode centre against one OpenStreetMap lookup per build"
      why: "The directory has bad rows: 600132 sits 618 km away in Telangana."
      source: "docs/decisions.md"
    - decision: "The AI writes words, never numbers"
      why: "Every number in a summary must match the computed input within 1%, and the pitch may not name a business, after the model once invented that a business already used solar."
      source: "page#architecture, page#results"
  aiVsMe: "Claude Code wrote most of the code, and every commit is co-authored with it. My part was the brief: an installer as the user, ₹0 a month, no residents' personal data, every number traceable. I made the calls in the decisions log, including keeping the score weights after seeing they favour businesses, and I own the evals that check the AI's numbers."
  change:
    - text: "Revisit the lead-score weights after installer feedback, because businesses get 30 points no home can earn and crowd homes out of the top 500."
      source: "docs/decisions.md"
    - text: "Enter each state's tariff order by hand instead of national approximate tariffs."
      source: "docs/decisions.md"
    - text: "At 10 times the pincodes, precompute still holds, but the 25-builds-a-day cap and free Actions minutes become the limit, so I'd pre-build pincodes in batches where installers ask for them. With paying installers, I'd let them mark leads as visited and retune the score from what converts, not from my starting weights."
      source: "wrangler.toml, docs/decisions.md"
---

## Overview

Type a 6-digit Indian pincode and get the roofs in that area ranked for solar: usable roof area in square feet, system size, yearly units, rupees saved after the PM Surya Ghar subsidy, payback, an address an installer can navigate to, and a public business phone or website where one exists. Each pincode also gets a plain-language summary in English and Hindi and a WhatsApp-length pitch.

Everything runs on free tiers. The heavy work happens once per pincode in GitHub Actions; every visit after that is a single read from Cloudflare KV.

## Problem

Small solar installers in tier-2 and tier-3 India find customers by door-knocking. PM Surya Ghar cut payback for homes sharply, but finding roofs worth a site visit is still manual, and a wasted visit costs a day.

Two shortcuts are off the table. Collecting residents' phone numbers without consent breaches India's Digital Personal Data Protection Act, 2023. Paying for satellite imagery and training a roof-detection model costs more than a small installer will ever pay for a tool.

## Approach

- **Use roofs someone already found.** Overture Maps merges Google's and Microsoft's AI-detected building footprints with OpenStreetMap, each with an area. No imagery, no model of our own.
- **Precompute per pincode, never per visitor.** A GitHub Actions run builds a pincode once and writes the result to KV. Visits are cheap reads, so traffic can't create a bill.
- **Opt-in contacts only.** Homes show an address and a Plus Code, never a person. Businesses show only their public listing. Homeowners who want a quote share their own details through a form that stores the exact consent text they agreed to.
- **Road + Plus Code instead of reverse geocoding.** Free geocoders allow about one request a second; a pincode can hold 20,000 buildings. The nearest named road plus a Plus Code gets an installer to the door without touching a rate limit.
- **Every number is named.** Usable share, roof space per kW, sunlight, performance ratio, tariff, cost and subsidy slabs live in one config file and in the app's "How we calculate" drawer.

## Architecture

- **Pipeline (Python, GitHub Actions):** pincode → centre and a 3 km square → DuckDB reads only the matching slices of Overture's buildings, places and roads on public S3 → NASA POWER sunlight → solar maths → a 0–100 lead score (area 40, sunlight 20, public contact 20, commercial 10, payback 10) → top 500 roofs → KV.
- **AI layer:** one Workers AI call per pincode turns the computed numbers into an English and Hindi summary and a pitch. The model never computes. Guardrails in code: the output must parse as JSON; every number must appear in the input (±1%); phone numbers are stripped; the pitch may not name a business. Any failure retries once, then falls back to a template.
- **Site (Cloudflare Pages):** plain HTML and JavaScript, no framework. MapLibre on OpenFreeMap tiles, a ranked table with filters and CSV export, roof cards with a Google Maps link. Three small Functions: read a pincode or queue a build (capped at 25 a day), report build status, save an opt-in lead behind a Turnstile check.

## Demo

[Open the live demo](https://solar.adityabal.com) and pick a ready pincode: [400703](https://solar.adityabal.com/?pin=400703) or [400709](https://solar.adityabal.com/?pin=400709) in Navi Mumbai, [380015](https://solar.adityabal.com/?pin=380015) in Ahmedabad, or [600132](https://solar.adityabal.com/?pin=600132) near Chennai. Click a roof for its numbers, switch the summary to Hindi, or download the list as CSV.

> **TODO (Aditya):** Add the 60-second screen recording (search → map → roof card → CSV).

## Results

- A new pincode builds in about 3 to 3.5 minutes on a laptop: 7,611 buildings, 6,316 places and 721 named roads for 400703; 8,827 buildings for 400709. Each result is about 270 KB.
- Every real summary so far passed the number check, and the eval suite shows the check catches all 18 planted mistakes (invented rupees, changed payback, unit conversions, invented Hindi counts). The AI did invent a non-numeric claim, that a named business "already" used solar, which no number check can catch; a rule now stops the pitch from naming any business.
- The pincode directory has bad rows: 600132 sits 618 km away in Telangana, and two others are 28 to 29 km off. One OpenStreetMap lookup per build catches them.
- Finding: with the planned weights, businesses get 30 points no home can earn, so the top 500 in Navi Mumbai are all businesses and institutions. Good for an installer who can call today; homes come in through the opt-in form.

> **TODO (Aditya):** Add roof-area accuracy (50 roofs measured by hand), Hindi ratings, and what two installers said about the top 20 leads.

## Learnings

- **Precompute is the cost model.** Moving all heavy work to one build per pincode is what makes ₹0 possible, and a daily cap is what keeps it there.
- **Guardrails need more than number checks.** A model can stay numerically faithful and still invent a fact. Narrow what each output is allowed to mention.
- **Open data needs checking too.** An official directory was hundreds of kilometres wrong for some pincodes; a second, independent source is cheap insurance.
- **Write the failures down.** Merged footprints in dense areas, malls with dozens of listings in one footprint, and score saturation are all in the evals write-up, because showing them is part of the work.
