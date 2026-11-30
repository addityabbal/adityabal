// Prints a project's "How I built it" answers as Markdown for its GitHub README, from the same
// `buildNotes` front matter the website renders. Rows still marked "TODO (Aditya)" are left out,
// exactly as on the live site. Paste the output between the README's
// <!-- how-i-built-it:start --> and <!-- how-i-built-it:end --> markers.
//
//   node scripts/build-notes-readme.mjs solar-rooftop-finder
import { readFileSync } from "node:fs";
import yaml from "js-yaml";

const slug = process.argv[2];
if (!slug) {
  console.error("Usage: node scripts/build-notes-readme.mjs <project-slug>");
  process.exit(1);
}

const file = readFileSync(new URL(`../src/content/projects/${slug}.md`, import.meta.url), "utf8");
const frontMatter = file.match(/^---\n([\s\S]*?)\n---\n/);
if (!frontMatter) throw new Error(`${slug}.md has no front matter`);
const data = yaml.load(frontMatter[1]);
const notes = data.buildNotes;
if (!notes) throw new Error(`${slug}.md has no buildNotes`);

const ready = (text) => !/TODO \(Aditya\)/.test(text);
const rows = (list, text) => (list ?? []).filter((row) => ready(Object.values(row).join(" "))).map(text);

const sections = [
  ["How does it work, end to end?", rows(notes.endToEnd, (row, i) => `${i + 1}. ${row.step}`)],
  ["Why this stack?", rows(notes.stack, (row) => `- **${row.layer}: ${row.choice}.** ${row.why}`)],
  ["Which database, and why?", rows(notes.storage, (row) => `- **${row.store}** holds ${row.holds}. ${row.why}`)],
  ["Why these design decisions?", rows(notes.decisions, (row) => `- **${row.decision}.** ${row.why}`)],
  ["What AI did, and what I decided", notes.aiVsMe && ready(notes.aiVsMe) ? [notes.aiVsMe] : []],
  ["What I'd change", rows(notes.change, (row) => `- ${row.text}`)],
];

const pageUrl = `https://adityabal.com/projects/${data.slug}#how-i-built-it`;
const out = [
  "<!-- how-i-built-it:start -->",
  "## How I built it",
  "",
  `The questions I'd expect with the laptop closed, answered. Also on [adityabal.com](${pageUrl}).`,
];
for (const [title, lines] of sections) {
  if (!lines.length) continue;
  out.push("", `### ${title}`, "", ...lines);
}
out.push("<!-- how-i-built-it:end -->");
console.log(out.join("\n"));
