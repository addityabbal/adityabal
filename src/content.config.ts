// Projects content collection. To add a project, add one markdown file to src/content/projects/.
// Everything else (index, project page, short link, sitemap, link-preview image) is derived from it.
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// "How I built it": answers to the questions an interviewer asks with the laptop closed.
// Every row names what proves it (`source`: a path in the project's repo, or `page#section`).
// A "why" not yet written is "TODO (Aditya): …"; such rows show in dev and are hidden in production.
const sourced = { source: z.string() };
const buildNotes = z.object({
  endToEnd: z.array(z.object({ step: z.string(), ...sourced })).default([]),
  stack: z.array(z.object({ layer: z.string(), choice: z.string(), why: z.string(), ...sourced })).default([]),
  storage: z.array(z.object({ store: z.string(), holds: z.string(), why: z.string(), ...sourced })).default([]),
  decisions: z.array(z.object({ decision: z.string(), why: z.string(), ...sourced })).default([]),
  aiVsMe: z.string().optional(),
  change: z.array(z.object({ text: z.string(), ...sourced })).default([]),
});

const projects = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/projects" }),
  schema: ({ image }) => z.object({
    title: z.string(),
    /** Canonical URL segment: /projects/<slug>. Never change once live. */
    slug: z.string().regex(slugPattern),
    /** Short link segment: /p/<shortSlug>. Never change once live. */
    shortSlug: z.string().regex(slugPattern),
    tagline: z.string(),
    type: z.enum(["ai", "platform"]),
    status: z.enum(["live", "shipped", "archived"]),
    year: z.string(),
    role: z.string(),
    stack: z.array(z.string()).default([]),
    metrics: z.array(z.object({ value: z.string(), label: z.string() })).default([]),
    demoUrl: z.string().optional(),
    repoUrl: z.url().optional(),
    pressUrl: z.url().optional(),
    pressLabel: z.string().optional(),
    /** Override for the generated 1200x630 link-preview image. */
    ogImage: z.string().optional(),
    /** Product logo, path relative to the markdown file. */
    logo: image().optional(),
    order: z.number(),
    featured: z.boolean().default(false),
    buildNotes: buildNotes.optional(),
  }),
});

export const collections = { projects };
