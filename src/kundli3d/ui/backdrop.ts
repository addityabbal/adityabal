// The visitor's own 3D sky, behind the written report. The same scene as /astrology/3d, only to look at.
import { kundli, type Birth } from "../astro/sky.ts";
import { createScene, type Scene } from "../scene/scene.ts";

const words = { planet: () => "", short: () => "", sign: () => "", house: () => "", rising: "", risingShort: "", compass: { N: "", E: "", S: "", W: "" } };
let scene: Scene | null = null;

/** Fills `box` with the sky at a birth. Throws when the browser has no 3D graphics. */
export function showSky(box: HTMLElement, birth: Birth) {
  scene ??= createScene(box.querySelector("canvas")!, box.querySelector("div")!, { onPlanet() {}, onHouse() {}, onOffScreen() {}, onReady: () => box.classList.add("is-ready"), labels: words });
  scene.setChart(kundli(birth));
}
