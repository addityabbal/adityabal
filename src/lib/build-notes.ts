// "How I built it" section: the questions, their anchors, and the production filter.
import type { Project } from "./projects";

export type BuildNotes = NonNullable<Project["data"]["buildNotes"]>;

/** Deep-link anchors. The section itself is #how-i-built-it. Never rename once live. */
export const BUILD_NOTES_ID = "how-i-built-it";
export const BUILD_NOTES_QUESTIONS = [
  { id: "end-to-end", title: "How does it work, end to end?" },
  { id: "stack", title: "Why this stack?" },
  { id: "database", title: "Which database, and why?" },
  { id: "decisions", title: "Why these design decisions?" },
  { id: "ai-vs-me", title: "What AI did, and what I decided" },
  { id: "what-id-change", title: "What I'd change" },
] as const;

const TODO = /TODO \(Aditya\)/;
const isTodo = (row: object) => Object.values(row).some((value) => typeof value === "string" && TODO.test(value));

/**
 * In production, drop every row that still holds a "TODO (Aditya)" note, so nothing
 * unwritten ships. In dev, keep everything so the TODOs show up highlighted.
 * Returns null when nothing is left to show.
 */
export function visibleBuildNotes(notes: BuildNotes | undefined, hideTodos: boolean): BuildNotes | null {
  if (!notes) return null;
  const keep = <T extends object>(rows: T[]) => (hideTodos ? rows.filter((row) => !isTodo(row)) : rows);
  const visible: BuildNotes = {
    endToEnd: keep(notes.endToEnd),
    stack: keep(notes.stack),
    storage: keep(notes.storage),
    decisions: keep(notes.decisions),
    aiVsMe: notes.aiVsMe && !(hideTodos && TODO.test(notes.aiVsMe)) ? notes.aiVsMe : undefined,
    change: keep(notes.change),
  };
  const empty =
    !visible.endToEnd.length &&
    !visible.stack.length &&
    !visible.storage.length &&
    !visible.decisions.length &&
    !visible.aiVsMe &&
    !visible.change.length;
  return empty ? null : visible;
}

export const hasTodo = (text: string) => TODO.test(text);
