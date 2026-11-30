# Notes for Claude Code

## "How I built it" (`buildNotes` in src/content/projects/*.md)

Each AI project answers, in Aditya's words: how it works end to end, why this stack, which
database and why, why these design decisions, what AI did versus what he decided, and what
he'd change. Rendered by src/components/BuildNotes.astro at /projects/<slug>#how-i-built-it.

- Write a fact only when a file proves it (package files, wrangler config, migrations, API
  routes, workflows, eval files, docs/decisions.md) or the published page says it. Put that
  path in the row's `source`.
- Never invent a reason, a rejected alternative or a trade-off. Write `TODO (Aditya): …`
  instead. Rows with a TODO show in `npm run dev` and are dropped from production builds.
- If the code and the page disagree, don't pick one: add a TODO quoting both.
- Jio projects (type "platform"): public facts only. No internal architecture, vendors,
  pricing, metrics or plans.
- The seven body headings and their check in src/pages/projects/[slug].astro stay as they are.
- Project repo READMEs carry the same answers: `node scripts/build-notes-readme.mjs <slug>`,
  pasted between the `how-i-built-it` markers.
- Pushing to `main` deploys the live site. Don't push to `main` without Aditya's yes.
