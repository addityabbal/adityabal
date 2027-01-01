// Every word on the 3D kundli page. To add Hindi, copy this file to hi.ts and translate the values.
// The meanings restate traditional ones in fresh words. Each has a source in the project's private notes.
import type { Planet } from "../astro/sky.ts";

export const planets: Record<Planet, { sanskrit: string; short: string; title: string; text: string }> = {
  Sun: { sanskrit: "Surya", short: "Su", title: "Self and vitality", text: "The Sun stands for your core self: vitality, confidence and the wish to do something that counts. It is also linked with your father, with people in charge, and with recognition." },
  Moon: { sanskrit: "Chandra", short: "Mo", title: "Mind and feelings", text: "The Moon stands for the mind: moods, memory of home and what helps you feel at peace. It is also linked with your mother. The dasha periods are counted from its position." },
  Mars: { sanskrit: "Mangala", short: "Ma", title: "Courage and drive", text: "Mars stands for energy, courage and taking the lead. It is also linked with younger brothers and sisters, land and property, and standing your ground." },
  Mercury: { sanskrit: "Budha", short: "Me", title: "Speech and learning", text: "Mercury stands for speech, logic and memory. It is linked with study, skilled work and getting along easily with many kinds of people." },
  Jupiter: { sanskrit: "Guru", short: "Ju", title: "Wisdom and growth", text: "Jupiter stands for knowledge, good judgement and happiness. It is linked with teachers, children, family wealth and faith." },
  Venus: { sanskrit: "Shukra", short: "Ve", title: "Love and beauty", text: "Venus stands for love, partnership and pleasure in beautiful things. It is linked with imagination, creative work, comfort and vehicles." },
  Saturn: { sanskrit: "Shani", short: "Sa", title: "Work and patience", text: "Saturn stands for hard work, service and time. It is linked with responsibility, and with the steadiness that comes from getting through slow or testing stretches." },
  Rahu: { sanskrit: "north node", short: "Ra", title: "The unfamiliar", text: "Rahu is not a planet. It marks where the Moon's path crosses the Sun's path going north, which is where eclipses happen. It is linked with foreign places, travel and hidden knowledge." },
  Ketu: { sanskrit: "south node", short: "Ke", title: "Letting go", text: "Ketu is the crossing point exactly opposite Rahu. It is linked with meditation, pilgrimage and hidden knowledge, and above all with moksha, or inner freedom." },
};

export const houses: { title: string; text: string }[] = [
  { title: "You", text: "The 1st house is about you: your body, appearance, energy and the way you meet the world. The rising sign always sits here." },
  { title: "Family and speech", text: "The 2nd house covers what you hold close: family, savings and possessions, along with your voice, your face and the food you enjoy." },
  { title: "Courage and communication", text: "The 3rd house covers courage, communication and making things. It also stands for younger brothers and sisters, close confidants and travel." },
  { title: "Home and peace of mind", text: "The 4th house covers home, land and vehicles, your mother, your childhood and schooling, and the comfort of feeling settled." },
  { title: "Children and creativity", text: "The 5th house covers children, learning and good judgement. It also holds affection, devotion and the merit that tradition says is carried from earlier lives." },
  { title: "Service and daily effort", text: "The 6th house covers daily work, service and looking after your health. It also shows how you handle rivals and disagreements." },
  { title: "Partnership", text: "The 7th house covers marriage and other close partnerships, business dealings and long journeys. It sits directly opposite you, in the 1st house." },
  { title: "Hidden things and change", text: "The 8th house covers what lies under the surface: secrets, research into the unseen, inheritance and unexpected gifts." },
  { title: "Fortune and teachers", text: "The 9th house covers good fortune, faith and principles. It also stands for your father, your teachers, higher study and travel abroad." },
  { title: "Work and reputation", text: "The 10th house covers your profession, your actions in the world, and the respect and recognition they bring." },
  { title: "Gains and friends", text: "The 11th house covers income, friends, elder brothers and sisters, and hopes coming true." },
  { title: "Rest and release", text: "The 12th house covers sleep, meditation, giving and spending. It also stands for living far from your birthplace, and for moksha, or inner freedom." },
];

export const signs: { sanskrit: string; short: string; text: string }[] = [
  { sanskrit: "Mesha", short: "Ari", text: "enterprising and quick to act" },
  { sanskrit: "Vrishabha", short: "Tau", text: "steady, loyal and fond of comfort" },
  { sanskrit: "Mithuna", short: "Gem", text: "curious, sociable and good with words" },
  { sanskrit: "Karka", short: "Can", text: "caring, sensitive and deeply attached" },
  { sanskrit: "Simha", short: "Leo", text: "proud, regal and commanding" },
  { sanskrit: "Kanya", short: "Vir", text: "sharp, tactful and discerning" },
  { sanskrit: "Tula", short: "Lib", text: "balanced, wise and good at conversation" },
  { sanskrit: "Vrischika", short: "Sco", text: "private, intense and perceptive" },
  { sanskrit: "Dhanu", short: "Sag", text: "upright, honest and good-natured" },
  { sanskrit: "Makara", short: "Cap", text: "patient, practical and organised" },
  { sanskrit: "Kumbha", short: "Aqu", text: "hardworking, honest and philosophical" },
  { sanskrit: "Meena", short: "Pis", text: "intuitive, emotional and gentle" },
];

const nth = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

export const t = {
  yours: "Your chart",
  view: { sky: "Sky", kundli: "Kundali" },
  reports: { label: "Reports", today: "Today's report", life: "Life report", chart: "Birth chart", scroll: "Scroll down for today's report and life report", working: "Working out your reading…", offline: "We couldn't reach the server. Check your connection and try again.", failed: "Something went wrong. Please try again.", retry: "Try again", note: "This reading is for guidance and entertainment. It is not medical, legal or financial advice." },
  bornIn: (when: string, place: string) => `${when}, ${place}`,
  noTime: "time not known",
  hintSky: "Planets are all around you. Tap the arrows or drag to find them, and tap one to fly to it.",
  hintSkyNoTime: "Tap the arrows or drag to look around, and tap a planet to fly to it. Without a birth time, there is no horizon or houses.",
  hintKundli: "Tap a box or a planet to read about it. A small R means retrograde.",
  zodiacEast: "Rising", zodiacEastShort: "Asc",
  compass: { N: "N", E: "E", S: "S", W: "W" },
  look: { left: "Look left", right: "Look right", up: "Look up", down: "Look down" },
  back: "Back to the sky", close: "Close",
  house: (n: number) => `${nth(n)} house`,
  position: (sign: string, deg: number, min: number) => `${sign} ${deg}°${String(min).padStart(2, "0")}′`,
  star: (name: string, quarter: number) => `${name}, quarter ${quarter}`,
  retrograde: "retrograde", retrogradeMark: "ᴿ",
  retrogradeText: "It is retrograde here, which means it seems to move backwards against the stars as seen from Earth.",
  belowHorizon: "It was below the horizon at the moment of birth, so the ground fades to show it.",
  inSign: (planet: string, sign: string, text: string) => `${planet === "Sun" || planet === "Moon" ? "The " : ""}${planet} is in ${sign}, a sign described as ${text}.`,
  inHouse: (n: number, title: string) => `It falls in the ${nth(n)} house: ${title.charAt(0).toLowerCase()}${title.slice(1)}.`,
  readHouse: (n: number) => `Read about the ${nth(n)} house`,
  houseSign: (sign: string, text: string) => `${sign} fills this house. It is described as ${text}.`,
  signOnly: (sign: string, text: string) => `${sign} is described as ${text}. Houses need a birth time, so none are shown.`,
  houseHolds: (names: string[]) => (names.length ? `Here on this date: ${names.join(", ")}.` : "No planets are here on this date. The house still matters in a reading."),
  signHolds: (names: string[]) => (names.length ? `Here on this date: ${names.join(", ")}.` : "No planets are here on this date."),
  moonUnsure: "The Moon moves about 13° a day, so without a birth time its exact place is uncertain.",
  atBirth: "At birth",
  age: (n: number) => `Age ${n}`,
  play: "Play", pause: "Pause", toStart: "Birth", toToday: "Today",
  sliderLabel: "Time, from birth to age 90",
  dasha: (main: string, sub: string) => `${main} dasha, ${sub} sub-period`,
  dashaUntil: (when: string) => `until ${when}`,
  dashaNeedsTime: "Dasha periods need a birth time.",
  moved: "Houses stay as they were at birth. The planets move.",
  editForm: "Change details",
  positions: "All positions", about: "About",
  form: {
    title: "Your birth details", intro: "Enter them to see your kundali, your reports and the sky at your birth in 3D.", example: "Example only", exampleMore: "Yours will show the sky and kundali at your birth.",
    date: "Date of birth", time: "Birth time", unknown: "I don't know my birth time",
    place: "Birthplace", placeExample: "Start typing a town or city", placeHint: "If your town isn't listed, choose the nearest one.",
    twice: "The clocks went back that day, so this time happened twice. Which one?", first: "First time", second: "Second time",
    submit: "Show my kundali", private: "Your 3D chart is worked out in this browser. When you scroll down to your reports, your birth moment and birthplace coordinates are sent once to create them. Nothing is saved. Cloudflare checks that you're not a bot, and your birth details aren't part of that check. The town list is downloaded by the first two letters you type.",
    zone: (at: string, offset: string) => `${at} Clocks there were set to ${offset} on that date.`,
    errors: {
      date: "Choose the day, month and year. It must be a real date and not in the future.", time: "Enter the hour and minutes, such as 6:45.", period: "Choose AM or PM. If you typed a 24-hour time, choose 24-hour.",
      place: "Choose your birthplace from the list.", noMatch: "No match. Check the spelling or try the nearest larger town.",
      townList: "The town list didn't load. Check your connection and type again.",
      skipped: "The clocks jumped forward past this time that day. Check the birth time.", future: "This birth time is in the future.",
      polar: "Birthplaces this close to the poles aren't supported.",
    },
  },
  human: {
    checking: "Checking that you're human…", tick: "Tick the box to show you're human.",
    failed: "The human check didn't go through. Please try again.",
    blocked: "The human check didn't load. Turn off any ad blocker for this page, or check your connection, then try again.",
    busy: "That was a lot of tries in one minute. Please wait a minute and try again.",
    offline: "We couldn't confirm the human check. Check your connection and try again.",
  },
  aboutText: [
    "In the kundali, the shaded box is the 1st house and holds the rising sign, also called the ascendant (Asc). The numbers are signs, from 1 for Aries to 12 for Pisces, and a small R means retrograde.",
    "The planets are placed at their real positions among the stars for the date shown. They are drawn far larger than they look in the real sky, and the stars stay visible by day, so you can see them.",
    "The horizon is the one at the birthplace at the moment of birth. It stays fixed while the slider moves, so the planets drift through the signs instead of spinning around you once a day.",
    "Settings: sidereal zodiac, Lahiri ayanamsa, whole-sign houses, mean Rahu and Ketu, and a 365.25-day dasha year.",
    "The meanings are traditional ones, retold in plain words. They are for guidance and entertainment, not predictions or advice.",
  ],
  credits: "Star positions: d3-celestial by Olaf Frohn. Planets, Milky Way and landscape: made in Blender for this page.",
  report: "Get a written report",
  table: { planet: "Planet", sign: "Sign", position: "Position", star: "Birth star", house: "House", rising: "Rising sign" },
  loading: "Loading the sky…",
  noWebgl: "This browser can't show 3D graphics, so here are the positions as a table.",
  countedFromMoon: "Counted from the Moon's sign, because there is no birth time.",
  countedFromAries: "Counted from Aries, because there is no birth time.",
};
export type Strings = typeof t;

/** The parts that explain a planet, a house or a sign. mr.ts has them in Marathi. */
export interface Meanings {
  planets: Record<Planet, { sanskrit: string; short?: string; title: string; text: string }>;
  houses: { title: string; text: string }[];
  signs: { sanskrit: string; text: string }[];
  t: Pick<Strings, "house" | "position" | "star" | "retrograde" | "retrogradeMark" | "retrogradeText" | "inSign" | "inHouse" | "readHouse" | "houseSign" | "signOnly" | "houseHolds" | "signHolds" | "moonUnsure" | "hintKundli" | "zodiacEast" | "close" | "countedFromMoon" | "countedFromAries">;
}
export const meanings: Meanings = { planets, houses, signs, t };
