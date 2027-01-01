---
title: "How an LLM Works, in 3D"
slug: "how-an-llm-works"
shortSlug: "llm"
tagline: "Follow one sentence through a language model, step by step, in live 3D."
type: "ai"
status: "live"
year: "2026"
role: "Personal project (built with Claude)"
stack: ["Three.js", "Blender", "JavaScript", "Python", "Llama 3.2 3B", "Ollama", "Astro"]
metrics:
  - value: "12"
    label: "steps, from typed words to training"
  - value: "38"
    label: "animated 3D scenes"
  - value: "28"
    label: "model layers you can look inside"
demoUrl: "/LLM/3d"
repoUrl: "https://github.com/addityabbal/adityabal/tree/main/src/llm3d"
order: 4
featured: false
---

## Overview

An interactive 3D explainer of what happens when you type words into a large language model. It follows one sentence, "I want to learn how LLM works", from the moment it is typed until the model picks the next word.

- **Eight steps for the journey:** meeting the model, tokens, embeddings, attention, layers, probabilities, picking a word, and why it goes wrong.
- **Four steps for training:** collecting text, learning by guessing, learning from people, and freezing the finished model.
- **Two reading levels:** a short plain text on every scene, and a "Go deeper" panel for professionals.
- **Things to try:** pick a word to see where it looks, stop at any of the 28 layers to see the model's best guess so far, and change the temperature to reshape its choices.

## Problem

> **TODO (Aditya):** Write the problem statement. Who is this for, and what do they use today?

## Approach

- **One analogy throughout.** The model is an intern who has read millions of documents and continues whatever you give them.
- **One sentence throughout.** Each token keeps its colour from step to step, so you can follow a word from start to finish.
- **Real numbers.** Token IDs, attention strengths, the guess at each layer and the next-word probabilities come from running the sentence through Llama 3.2 3B.
- **Simplified parts say so.** Where a picture is only illustrative, such as the training error curve, "Go deeper" tells you.

## Architecture

- **Models:** a Python script builds the intern, blocks, tower and props in Blender and exports them as one file.
- **Numbers:** the sentence was run through Llama 3.2 3B once on a PC, and the results are saved with the page. No AI model runs while you use it.
- **Page:** Three.js draws the scenes live in your browser, inside an Astro page. Every step has its own file.
- **Access:** the explanations are normal page text, and visitors who prefer reduced motion get still scenes.

## Demo

[Open the 3D explainer](/LLM/3d) · [Code](https://github.com/addityabbal/adityabal/tree/main/src/llm3d)

![The 3D intern beside the sentence "I want to learn how LLM works", cut into eight coloured blocks](/llm-3d/share.jpg)

## Results

The next-word probabilities on the page were checked against the same model running in Ollama. Both give a new line about 29% and "and" about 15%.

## Learnings

> **TODO (Aditya):** Add what you learned building and shipping this.
