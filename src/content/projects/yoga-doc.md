---
title: "Yoga-Doc"
slug: "yoga-doc"
shortSlug: "yoga"
tagline: "Tap where it hurts. Get three yoga poses to ease the pain."
type: "ai"
status: "live"
year: "2026"
role: "Personal project"
stack: ["Cloudflare Workers AI", "Llama 3.3 70B", "Astro", "Cloudflare D1", "Turnstile", "JavaScript", "Vite"]
metrics:
  - value: "14"
    label: "body zones to choose from"
  - value: "3"
    label: "poses per suggestion"
demoUrl: "/demos/yoga-doc"
repoUrl: "https://github.com/addityabbal/Yoga-Doc"
order: 1
featured: true
buildNotes:
  endToEnd:
    - step: "A visitor taps one of 14 body zones on the live demo. The browser sends only the zone id."
      source: "src/pages/demos/yoga-doc.astro, src/pages/api/yoga.ts"
    - step: "The /api/yoga route checks the origin, a per-IP limit of 10 requests a minute, and a Turnstile human check that issues a 30-minute signed session cookie."
      source: "src/lib/demo-guard.ts, wrangler.jsonc"
    - step: "It checks the demo's kill switch and daily cap in D1, then builds the prompt on the server from the zone id."
      source: "src/lib/demo-guard.ts, src/pages/api/yoga.ts"
    - step: "Llama 3.3 70B on Workers AI streams three poses back as plain text. If the AI is unavailable or the cap is used up, the page shows sample poses and says so."
      source: "src/pages/api/yoga.ts, page#approach"
    - step: "One anonymous row goes into D1: the demo, the outcome and a salted hash of the IP. No prompt and no raw IP is stored."
      source: "src/lib/demo-guard.ts, migrations/0001_demos.sql"
  stack:
    - layer: "Live demo"
      choice: "An Astro route on Cloudflare Workers calling Llama 3.3 70B on Workers AI"
      why: "No third-party API key is involved."
      source: "page#architecture, wrangler.jsonc"
    - layer: "Open-source version"
      choice: "A Vite app that calls Claude Haiku 4.5 straight from the browser with the visitor's own Anthropic key, deployed to GitHub Pages"
      why: "It's a static site on GitHub Pages, so there's no server to hide a key on. Each visitor's own key stays in their browser, keeps mine out of the repo, and keeps the bill with the person using it."
      source: "Yoga-Doc: src/main.js, .github/workflows/deploy.yml"
  storage:
    - store: "D1 (adityabal-demos)"
      holds: "the kill switch and daily cap per demo, a count of requests per day, and the anonymous request log"
      why: "The cap and kill switch can be changed with one SQL command, without redeploying."
      source: "migrations/0001_demos.sql"
  decisions:
    - decision: "Fixed body zones, not free text"
      why: "The prompt is built on the server, so visitors can't inject instructions."
      source: "page#approach"
    - decision: "A daily cap of 70 requests"
      why: "The PDF RAG demo shares the same free 10,000 Workers AI neurons a day, so both were capped lower when it launched."
      source: "migrations/0002_rag.sql"
    - decision: "A body map and three poses per answer"
      why: "People in pain know where it hurts, not what to call it, so a tap is faster and more accurate than typing, and fixed zones keep the prompt on the server. Three poses gives a choice without turning quick relief into a routine to plan."
      source: "page#approach"
    - decision: "Beginner-only poses, a stop-if-sharp-pain line and a not-medical-advice note on every result"
      why: "It touches health, and the model can't examine anyone. Limiting it to beginner poses with a stop rule trades advanced guidance for a worst case of a gentle stretch."
      source: "page#approach"
  aiVsMe: "Claude Code wrote the code, and every commit is co-authored with it. My part was the problem, the fixed-zone design that blocks prompt injection, the safety rules, and the guards that keep a public AI demo inside a free budget."
  change:
    - text: "Measure whether it helps: a one-tap 'did this ease it?' after each answer, counted in the existing D1 log. I'd also have a yoga teacher review the poses per zone, and have the model pick from that reviewed set instead of writing poses freely."
      source: "migrations/0001_demos.sql"
---

## Overview

Describe your pain area and Yoga-Doc suggests yoga poses to ease muscles and reduce pain. Tap a zone on the body map and get three AI-suggested, beginner-friendly poses, each with instructions and a breathing note.

The project is open-sourced on GitHub, and a live version runs on this site.

## Problem

> **TODO (Aditya):** Write the problem statement. Who is this for, what do they do today when something hurts, and why is that not good enough?

## Approach

- **Fixed choices, not free text.** The visitor picks one of 14 body zones. The browser sends only a zone id; the prompt is built on the server, so visitors cannot inject instructions.
- **Safety-minded by default.** The model is instructed to suggest only beginner-friendly poses and to remind the user to stop if they feel sharp pain. Every result carries a "not medical advice" note.
- **Structured output.** Each suggestion follows one format: pose name, how to do it, and a breathing note.
- **Graceful fallback.** If the live AI is unavailable, rate limited, or the daily quota is used up, the app shows sample poses and says so.

> **TODO (Aditya):** Add the product decisions behind these choices: why a body map, why three poses, what you tried and dropped.

## Architecture

The open-source version is a JavaScript app built with Vite. The live demo on this site runs the same interface against Cloudflare Workers AI.

- **Interface:** a static app served from this site.
- **API:** a server-side route that maps the zone id to a prompt and streams the answer back as plain text.
- **Model:** Llama 3.3 70B on Cloudflare Workers AI. No third-party API key is involved.
- **Protection:** origin check, per-IP rate limit (10 requests a minute), Cloudflare Turnstile human check with a short-lived signed session, and a per-day request cap with a kill switch stored in Cloudflare D1.
- **Privacy:** the request log stores no prompts and no raw IP addresses, only a salted hash.

## Demo

[Try the live demo](/demos/yoga-doc). It asks for a quick human check before the AI runs.

## Results

> **TODO (Aditya):** Add results. For example usage numbers, feedback from people who tried it, or what you measured.

## Learnings

> **TODO (Aditya):** Add what you learned building and shipping this, and what you would do differently.
