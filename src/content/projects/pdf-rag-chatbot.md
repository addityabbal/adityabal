---
title: "PDF RAG Chatbot"
slug: "pdf-rag-chatbot"
shortSlug: "rag"
tagline: "Answers grounded in the source, with citations and an honest \"I don't know\"."
type: "ai"
status: "live"
year: "2026"
role: "Personal project"
stack: ["Cloudflare Workers AI", "Vectorize", "Llama 3.3 70B", "bge-base-en-v1.5", "Cloudflare D1", "Python", "Streamlit", "Claude API", "ChromaDB", "sentence-transformers"]
metrics:
  - value: "Top 5"
    label: "chunks retrieved per question"
  - value: "0.45"
    label: "minimum relevance score before an answer is flagged"
demoUrl: "/demos/pdf-rag"
repoUrl: "https://github.com/addityabbal/rag-pdf-chatbot"
order: 2
featured: true
buildNotes:
  endToEnd:
    - step: "Ahead of time, a script split the study guide into 1,000-character chunks with 150 overlap, put their embeddings in a Vectorize index and their text in D1 under the same ids."
      source: "scripts/rag-ingest.mjs, migrations/0002_rag.sql"
    - step: "A visitor asks a question of up to 400 characters, after the same guard as the other demos: origin check, per-IP limit, Turnstile, kill switch and daily cap."
      source: "src/pages/api/rag.ts, src/lib/demo-guard.ts"
    - step: "The question is embedded with bge-base-en-v1.5 on Workers AI, and Vectorize returns the 5 closest chunks."
      source: "src/pages/api/rag.ts"
    - step: "Their text and section headings are read from D1. If the best match scores below 0.45, the answer is flagged as low confidence."
      source: "src/pages/api/rag.ts"
    - step: "Llama 3.3 70B streams an answer that must cite the section behind every claim, with the sources and the confidence flag."
      source: "src/pages/api/rag.ts, page#architecture"
  stack:
    - layer: "Pipeline"
      choice: "Hand-rolled chunking, embedding, retrieval and prompting, no LangChain or LlamaIndex"
      why: "A framework would have shipped faster, but the point is to show I understand every step. Each stage is plain code I can explain line by line."
      source: "rag-pdf-chatbot: docs/architecture.md"
    - layer: "Open-source embeddings"
      choice: "Local MiniLM (all-MiniLM-L6-v2), not an embeddings API"
      why: "Zero cost, no rate limits, works offline. The trade-off is retrieval quality, and it's the first thing I'd revisit."
      source: "rag-pdf-chatbot: docs/architecture.md, src/embeddings.py"
    - layer: "Open-source answers"
      choice: "The Claude API in a Streamlit interface"
      why: "It's meant to be cloned and run on your own PDFs. Streamlit keeps the whole app in Python next to the pipeline, with no front end to build, and Claude answers from a strict 'only from context, cite every claim' prompt, which is the core of the product."
      source: "rag-pdf-chatbot: requirements.txt, src/generate.py"
    - layer: "Live demo"
      choice: "Workers AI for embeddings and answers"
      why: "The live demo runs on the same Cloudflare account as the site, so it needs no third-party key and shares the free 10,000 neurons a day with the other demos. Local MiniLM and Chroma can't run inside a Worker, so hosted pieces replaced them."
      source: "wrangler.jsonc"
  storage:
    - store: "Chroma (open source)"
      holds: "chunk embeddings, locally and persistently"
      why: "It's a single-user local demo; a hosted vector database adds infrastructure and cost with no benefit at this scale."
      source: "rag-pdf-chatbot: docs/architecture.md"
    - store: "Vectorize (live)"
      holds: "the embeddings of the study guide's chunks"
      why: "It sits next to Workers AI and D1 on the same account, reached through a binding with no extra service or key. For one fixed document, a hosted multi-tenant vector database would be cost and setup with no benefit."
      source: "wrangler.jsonc"
    - store: "D1 (live)"
      holds: "each chunk's text and section heading, keyed by the same id as its vector"
      why: "Vectorize holds vectors and small metadata, not full chunk text. One id joins the two, and D1 was already there for the demo guard."
      source: "migrations/0002_rag.sql"
  decisions:
    - decision: "Citations are mandatory"
      why: "Answers that can't be checked against the document aren't trustworthy enough to ship, even for a demo."
      source: "page#approach"
    - decision: "A relevance threshold that flags weak matches"
      why: "An honest 'I don't know' beats a fluent wrong answer."
      source: "page#approach"
    - decision: "One fixed document in the live demo, no uploads"
      why: "There is no upload surface to secure."
      source: "page#architecture"
    - decision: "Retrieval is evaluated separately from answers"
      why: "A low hit rate means fix chunking or embeddings; a high hit rate with bad answers means fix the prompt."
      source: "page#approach, rag-pdf-chatbot: eval/run_eval.py"
    - decision: "800-character chunks with 150 overlap in the open-source version"
      why: "MiniLM reads about 256 tokens, so 800 characters leaves headroom. It's a first guess, and the eval harness exists to replace it with data."
      source: "rag-pdf-chatbot: docs/architecture.md, src/ingest.py"
  aiVsMe: "Claude Code helped write the code. My calls were to hand-roll the pipeline so I can explain every step, to make citations and the 'I don't know' threshold non-negotiable, and to evaluate retrieval separately from answer quality."
  change:
    - text: "Swap local embeddings for a stronger hosted model once volume justifies it, and re-run the evaluation before and after."
      source: "page#learnings"
    - text: "Add an LLM-as-judge pass for faithfulness and relevance, not just retrieval hit rate."
      source: "page#learnings"
    - text: "Move to a hosted vector database with a namespace per tenant."
      source: "page#learnings"
    - text: "Add OCR for scanned PDFs with no text layer."
      source: "page#learnings"
---

## Overview

A retrieval-augmented chatbot that answers questions grounded in a source document, with citations and a built-in confidence guardrail against hallucination. Built to demonstrate applied AI product thinking, not just API integration.

There are two versions. The open-source project on GitHub lets you upload your own PDFs. The live demo on this site answers questions about one fixed document.

## Problem

"Chat with your PDF" demos are everywhere, and most of them share the same failure mode: they answer confidently even when the source document does not contain the answer, and they do not tell you where an answer came from. A chatbot nobody can verify is not a product, it is a toy. This project treats those two failure modes as the actual problem to solve, not an afterthought.

## Approach

- **Citations are mandatory, not optional.** The system prompt requires every claim to cite its source. Answers that cannot be verified against the document are not trustworthy enough to ship, even for a demo.
- **A guardrail against hallucination.** The retriever flags when the top retrieved chunk's relevance score falls below a threshold, and the interface tells the user instead of hiding it. An honest "I don't know" beats a fluent wrong answer.
- **Hand-rolled pipeline instead of a framework.** Every stage (chunking, embedding, retrieval, prompting) is plain code that can be explained line by line.
- **Retrieval evaluation is separate from answer evaluation.** The open-source version includes a hit-rate@k harness: did the right page show up in the top-k retrieved chunks? A low hit rate means fix chunking or embeddings; a high hit rate with bad answers means fix the prompt.

## Architecture

### Live demo on this site

- **Knowledge base:** one fixed study guide, chunked (1,000 characters with 150 overlap) and embedded ahead of time. Visitors ask questions; they never upload files, so there is no upload surface to secure.
- **Retrieval:** the question is embedded with `bge-base-en-v1.5` on Cloudflare Workers AI, the top 5 chunks are fetched from a Cloudflare Vectorize index, and their text is read from Cloudflare D1.
- **Generation:** Llama 3.3 70B on Workers AI, with a strict grounded-answer prompt that cites the section each claim came from. The answer streams back with its sources and a confidence flag.
- **Protection:** origin check, per-IP rate limit, Cloudflare Turnstile human check, and a per-day request cap with a kill switch.

### Open-source version on GitHub

- **Ingest:** text extracted per page with pypdf, split into overlapping chunks (800 characters with 150 overlap).
- **Embeddings:** MiniLM sentence embeddings, run locally. Zero cost, no rate limits, works offline.
- **Vector store:** Chroma, local and persistent.
- **Generation:** Claude API with a grounded-answer prompt and page-level citations, in a Streamlit interface.

## Demo

[Try the live demo](/demos/pdf-rag). It asks for a quick human check before the AI runs.

## Results

> **TODO (Aditya):** Add measured results, for example hit-rate@k from the evaluation harness, and what the confidence guardrail caught.

## Learnings

What I would change for a production version:

- Swap local embeddings for a stronger hosted model once query volume justifies the cost, and re-run the evaluation before and after to quantify the lift.
- Add an LLM-as-judge pass over generated answers (faithfulness and relevance), not just retrieval hit rate.
- Move to a hosted vector database with multi-tenant document namespaces.
- Add OCR fallback for scanned PDFs with no extractable text layer.

> **TODO (Aditya):** Add what you learned porting this to Cloudflare Workers AI and Vectorize for the live demo.
