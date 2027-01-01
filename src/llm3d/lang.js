// Which language the page is in. English is the text in the chapters; Marathi lives in mr.js.
import { CHAPTERS, WORDS } from './mr.js';
export let lang = 'en';
export const use = l => { lang = l === 'mr' ? 'mr' : 'en'; };
/** One label or control. Anything without a translation, such as tokens and model output, stays as it is. */
export const tr = s => lang === 'mr' ? WORDS[s] ?? s : s;
export const nameOf = c => lang === 'mr' ? CHAPTERS[c.id].name : c.name;
export const partOf = c => lang === 'mr' ? c.part.replace(/Step (\d) of (\d)/, 'पायरी $1/$2').replace(/Training (\d) of (\d)/, 'प्रशिक्षण $1/$2') : c.part;
export const beatOf = (c, i) => { if (lang !== 'mr') return c.beats[i]; const [title, text, deep] = CHAPTERS[c.id].beats[i]; return { title, text, deep }; };
