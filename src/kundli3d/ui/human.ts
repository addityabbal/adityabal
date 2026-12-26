// Cloudflare Turnstile, before a kundali opens or a report is made. The server confirms every pass and
// keeps it in a 30-minute cookie, shared by both astrology pages. No birth details are part of the check.
import { t } from "../content/en.ts";

declare global {
  interface Window { turnstile?: { render(el: HTMLElement, o: Record<string, unknown>): string; getResponse(id: string): string | undefined; reset(id: string): void; remove(id: string): void } }
}

/** A little less than the cookie lasts. */
const REMEMBER = 25 * 60000;
let passedAt = -Infinity;

async function ask(token?: string): Promise<"passed" | "needed" | "busy" | "failed"> {
  try {
    const res = await fetch("/api/astrology", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "check", ...(token ? { token } : {}) }) });
    if (res.ok) { passedAt = performance.now(); return "passed"; }
    return res.status === 403 ? "needed" : res.status === 429 ? "busy" : "failed";
  } catch { return "failed"; }
}

/** For when the server no longer accepts a pass, so the next try asks again. */
export const forgetPass = () => { passedAt = -Infinity; };

/** True when this visitor passed the check a short while ago, on either astrology page. */
export const alreadyPassed = async () => performance.now() - passedAt < REMEMBER || (await ask()) === "passed";

async function script() {
  for (let i = 0; i < 40 && !window.turnstile; i++) await new Promise((r) => setTimeout(r, 250));
  return window.turnstile;
}

/** Shows the check in `box`. Gives an empty string once passed, or else what to tell the visitor. */
export async function checkHuman(box: HTMLElement, say: (text: string) => void, stopped: AbortSignal): Promise<string> {
  say(t.human.checking);
  if (await alreadyPassed()) return "";
  const turnstile = await script();
  if (stopped.aborted) return "";
  if (!turnstile) return t.human.blocked;
  let widget: string | null = null;
  try {
    box.hidden = false;
    const token = await new Promise<string | null>((resolve) => {
      stopped.addEventListener("abort", () => resolve(null), { once: true });
      widget = turnstile.render(box, {
        sitekey: box.dataset.sitekey, action: "astrology", theme: box.dataset.theme ?? "auto", size: "flexible", retry: "never",
        callback: (value: string) => resolve(value),
        "error-callback": () => { resolve(null); return true; },
        "unsupported-callback": () => resolve(null),
        "before-interactive-callback": () => say(t.human.tick),
        "after-interactive-callback": () => say(t.human.checking),
      });
      box.scrollIntoView({ block: "nearest" });
    });
    if (stopped.aborted) return "";
    if (!token) return t.human.failed;
    const answer = await ask(token);
    return answer === "passed" ? "" : answer === "busy" ? t.human.busy : answer === "needed" ? t.human.failed : t.human.offline;
  } catch {
    return t.human.failed;
  } finally {
    if (widget !== null) turnstile.remove(widget);
    box.hidden = true;
  }
}
