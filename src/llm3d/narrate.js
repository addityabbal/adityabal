// The Listen button: plays the recorded narration of each scene, then moves to the next scene.
// The recordings were made once in ElevenLabs, so the page needs no key and sends nothing anywhere.
const FOLDER = '/llm-3d/voice/';
// controls that move while a sentence about them is spoken: [second, selector, value], or no value for a click
const MOVES = {
  'attention-1': [[5.2, '.chips button:nth-child(1)']],
  'layers-1': [[0, '#floor', 4], [3.1, '#floor', 19], [6.7, '#floor', 28]],
  'sampling-1': [[3, '#temperature', .3], [7.6, '#temperature', 1.5]],
};
export function narrator({ button, credit, scene, last, next }) {
  const audio = new Audio(); let on = false, moves = [], wait = 0;
  const mark = v => { on = v; button.setAttribute('aria-pressed', v); button.textContent = v ? 'Pause' : 'Listen'; credit.hidden = !v; };
  const stop = () => { clearTimeout(wait); audio.pause(); mark(false); };
  const load = () => { clearTimeout(wait); const id = scene(); moves = [...(MOVES[id] || [])]; audio.dataset.scene = id; audio.src = FOLDER + id + '.mp3'; };
  const play = () => audio.play().catch(e => { if (e.name !== 'AbortError') stop(); });
  button.onclick = () => { if (on) return stop(); mark(true); if (audio.dataset.scene !== scene() || audio.ended) load(); play(); };
  audio.ontimeupdate = () => { while (on && moves.length && audio.currentTime >= moves[0][0]) { const [, sel, value] = moves.shift(), e = document.querySelector(sel); if (!e) continue; if (value === undefined) e.click(); else { e.value = value; e.dispatchEvent(new Event('input', { bubbles: true })); } } };
  audio.onended = () => { wait = setTimeout(() => last() ? stop() : next(), 700); };
  audio.onerror = () => on && stop();
  return { stop, scene: () => { if (on) { load(); play(); } } };
}
