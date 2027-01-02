// Marathi words for the report page and PDF. English text goes in, Marathi comes out.
// The readings themselves are translated in the private rule table; this file only holds the page's own text,
// chart names and the "Why?" notes built in facts.ts. tests/astrology-marathi.test.ts fails if any is missing.
import { TIPS, TIP_LABEL } from "./tips.ts";
const list = (en: string, mr: string) => { const b = mr.split(","); return en.split(",").map((w, i) => [w, b[i]!] as const); };
const PLANETS = Object.fromEntries(list("Sun,Moon,Mars,Mercury,Jupiter,Venus,Saturn,Rahu,Ketu", "रवी,चंद्र,मंगळ,बुध,गुरू,शुक्र,शनी,राहू,केतू"));
const SIGNS = Object.fromEntries(list("Aries,Taurus,Gemini,Cancer,Leo,Virgo,Libra,Scorpio,Sagittarius,Capricorn,Aquarius,Pisces", "मेष,वृषभ,मिथुन,कर्क,सिंह,कन्या,तूळ,वृश्चिक,धनु,मकर,कुंभ,मीन"));
const STARS = Object.fromEntries(list("Ashwini,Bharani,Krittika,Rohini,Mrigashira,Ardra,Punarvasu,Pushya,Ashlesha,Magha,Purva Phalguni,Uttara Phalguni,Hasta,Chitra,Swati,Vishakha,Anuradha,Jyeshtha,Mula,Purva Ashadha,Uttara Ashadha,Shravana,Dhanishta,Shatabhisha,Purva Bhadrapada,Uttara Bhadrapada,Revati",
  "अश्विनी,भरणी,कृत्तिका,रोहिणी,मृगशीर्ष,आर्द्रा,पुनर्वसू,पुष्य,आश्लेषा,मघा,पूर्वा फाल्गुनी,उत्तरा फाल्गुनी,हस्त,चित्रा,स्वाती,विशाखा,अनुराधा,ज्येष्ठा,मूळ,पूर्वाषाढा,उत्तराषाढा,श्रवण,धनिष्ठा,शततारका,पूर्वा भाद्रपदा,उत्तरा भाद्रपदा,रेवती"));
/** "in your Nth house", so the ending is the one used before "स्थानात" and "स्थानाचा". */
const ORDINALS = ["", "पहिल्या", "दुसऱ्या", "तिसऱ्या", "चौथ्या", "पाचव्या", "सहाव्या", "सातव्या", "आठव्या", "नवव्या", "दहाव्या", "अकराव्या", "बाराव्या"];
const digits = (s: string) => s.replace(/\d/g, (d) => "०१२३४५६७८९"[Number(d)]!);

const TEXT: Record<string, string> = {
  ...Object.fromEntries(Object.values(TIPS)), [TIP_LABEL]: "सर्वसाधारण सूचना, ज्योतिष ग्रंथांतील नाही",
  ...PLANETS, ...SIGNS, ...STARS,
  ...Object.fromEntries(list("Su,Mo,Ma,Me,Ju,Ve,Sa,Ra,Ke,Asc", "र,चं,मं,बु,गु,शु,श,रा,के,ल")),
  "Character": "स्वभाव", "Happiness and fulfilment": "आनंद आणि समाधान", "Lifestyle": "जीवनशैली", "Career": "करिअर", "Occupation": "व्यवसाय", "Health": "आरोग्य", "Luck": "नशीब", "Love": "प्रेम", "Finance": "आर्थिक स्थिती", "Education": "शिक्षण",
  "Today": "आज", "Today's report": "आजचा अहवाल", "Life report": "जीवन अहवाल", "Birth chart": "जन्मकुंडली", "Report": "अहवाल", "In the background": "पार्श्वभूमी", "Your current life phase": "जीवनाचा सध्याचा टप्पा", "Why?": "का?",
  "Sign": "रास", "Position": "अंश", "Birth star": "नक्षत्र", "House": "स्थान", "Rising": "लग्न", "Rising sign": "लग्न", "North Indian": "उत्तर भारतीय", "South Indian": "दक्षिण भारतीय", "Needs a time": "वेळ आवश्यक", "(R)": "(व)",
  "This part needs a birth time.": "या भागासाठी जन्मवेळ आवश्यक आहे.",
  "The Moon changed sign on your birth date, so today's report needs a birth time.": "तुमच्या जन्मतारखेला चंद्राने रास बदलली होती, त्यामुळे आजच्या अहवालासाठी जन्मवेळ आवश्यक आहे.",
  "The love section is shown only to adults.": "प्रेम हा विभाग फक्त प्रौढांना दाखवला जातो.",
  "These are traditional body links and tendencies, not a diagnosis or a prediction. For any pain or symptom, see a doctor.": "हे पारंपरिक शरीरसंबंध आणि प्रवृत्ती आहेत, निदान किंवा भाकीत नाही. वेदना किंवा लक्षण असल्यास डॉक्टरांना भेटा.",
  "This covers general tendencies only. It is not financial advice.": "यात फक्त सर्वसाधारण कल आहे. हा आर्थिक सल्ला नाही.",
  "This reading is for guidance and entertainment. It is not medical, legal or financial advice.": "हा अहवाल मार्गदर्शन आणि मनोरंजनासाठी आहे. हा वैद्यकीय, कायदेशीर किंवा आर्थिक सल्ला नाही.",
  "For guidance and entertainment. This is not medical, legal or financial advice.": "मार्गदर्शन आणि मनोरंजनासाठी. हा वैद्यकीय, कायदेशीर किंवा आर्थिक सल्ला नाही.",
  "Counted from your Moon sign, because there is no birth time.": "जन्मवेळ नसल्यामुळे चंद्रराशीपासून मोजले आहे.",
  "Without a birth time, positions are for midday and houses are left out.": "जन्मवेळ नसल्यामुळे ग्रहस्थिती दुपारची आहे आणि स्थाने दिलेली नाहीत.",
  "Sidereal zodiac, Lahiri ayanamsa, whole-sign houses. (R) means retrograde.": "निरयन राशिचक्र, लाहिरी अयनांश, राशीनुसार स्थाने. (व) म्हणजे वक्री.",
  "Asc is the rising sign (Lagna). Su Sun, Mo Moon, Ma Mars, Me Mercury, Ju Jupiter, Ve Venus, Sa Saturn, Ra Rahu, Ke Ketu. * means retrograde.": "ल लग्न, र रवी, चं चंद्र, मं मंगळ, बु बुध, गु गुरू, शु शुक्र, श शनी, रा राहू, के केतू. * म्हणजे वक्री.",
  [`Numbers are signs: ${Object.keys(SIGNS).map((s, i) => `${i + 1} ${s}`).join(", ")}.`]: `अंक म्हणजे राशी: ${Object.values(SIGNS).map((s, i) => `${i + 1} ${s}`).join(", ")}.`,
  "Your reading is ready. AI is now smoothing the wording…": "तुमचा अहवाल तयार आहे.", "AI worded parts of this reading from checked rules.": "",
  "The PDF can't print your name in that script, so it was left out.": "",
  "Your kundali": "तुमची कुंडली", "Open my birth chart": "माझी जन्मकुंडली उघडा",
  "See my chart in 3D": "माझी कुंडली थ्रीडीमध्ये पाहा", "Download report": "अहवाल डाउनलोड करा", "Making the PDF…": "PDF तयार होत आहे…", "The PDF couldn't be made. Please try again.": "PDF तयार करता आली नाही. कृपया पुन्हा प्रयत्न करा.",
  "Change the details": "माहिती बदला", "How I built this": "हे कसे बनवले (इंग्रजीत)", "Your astrology report": "तुमचा ज्योतिष अहवाल",
};

const P = `(${Object.keys(PLANETS).join("|")})`, S = `(${Object.keys(SIGNS).join("|")})`, H = "(\\d+)(?:st|nd|rd|th)", N = "(\\d+)";
/** {P} planet, {S} sign, {H} "4th", {N} number, {X} anything. In the Marathi, {1} is the first of them. */
const SHAPES = ([
  // Headings
  ["{X}'s report", "{1}: कुंडली अहवाल"], ["{X}'s astrology report", "{1}: कुंडली अहवाल"], ["Report for {X}", "{1}: आजचा अहवाल"], ["Born {X} at {X}, {X}", "जन्म: {1}, {2}, {3}"], ["Born {X}, {X}", "जन्म: {1}, {2}"],
  ["Page {N} of {N}", "पान {1} / {2}"], ["quarter {N}", "चरण {1}"],
  ["The Moon changes sign at {X} your time, so the day's mood may shift then.", "तुमच्या वेळेनुसार {1} ला चंद्र रास बदलतो, त्यामुळे तेव्हा दिवसाचा रंग बदलू शकतो."],
  ["Main period: {P}, until {X}. Shorter period: {P}, until {X}.", "महादशा: {1}, {2} पर्यंत. अंतर्दशा: {3}, {4} पर्यंत."],
  ["North Indian birth chart with {S} in the 1st house. The table below lists every position.", "उत्तर भारतीय जन्मकुंडली, पहिल्या स्थानात {1} रास. खालील तक्त्यात सर्व स्थिती दिल्या आहेत."],
  // Why?
  ["The Moon is in {S}", "चंद्र {1} राशीत आहे"], ["{P} is strong in {S}", "{1} {2} राशीत बलवान आहे"], ["{P} is in a testing position in {S}", "{1} {2} राशीत कसोटीच्या स्थितीत आहे"],
  ["Planets sit on both sides of the {P}", "{1} ग्रहाच्या दोन्ही बाजूंना ग्रह आहेत"], ["Planets sit just after the {P}", "{1} ग्रहाच्या लगेच पुढे ग्रह आहेत"], ["Planets sit just before the {P}", "{1} ग्रहाच्या लगेच मागे ग्रह आहेत"],
  ["The Sun and Mercury are together", "रवी आणि बुध एकत्र आहेत"], ["The Moon and Mars are together", "चंद्र आणि मंगळ एकत्र आहेत"], ["Jupiter and Mars are together", "गुरू आणि मंगळ एकत्र आहेत"], ["Jupiter and Mars are opposite each other", "गुरू आणि मंगळ समोरासमोर आहेत"],
  ["All seven planets are in movable signs", "सातही ग्रह चर राशींत आहेत"], ["All seven planets are in fixed signs", "सातही ग्रह स्थिर राशींत आहेत"], ["All seven planets are in dual signs", "सातही ग्रह द्विस्वभाव राशींत आहेत"], ["The seven planets are in seven different signs", "सात ग्रह सात वेगवेगळ्या राशींत आहेत"],
  ["A strong Jupiter stands in a key position from the Moon", "बलवान गुरू चंद्रापासून महत्त्वाच्या स्थानी आहे"], ["The Moon stands alone", "चंद्र एकटा आहे"],
  ["{P} and {P} are together in {S}", "{1} आणि {2} {3} राशीत एकत्र आहेत"], ["Your rising sign is {S}", "तुमचे लग्न {1} आहे"], ["Your 6th house, for health, is {S}", "तुमच्या आरोग्याच्या सहाव्या स्थानात {1} रास आहे"], ["Your 10th house, for work, is {S}", "तुमच्या कामाच्या दहाव्या स्थानात {1} रास आहे"],
  ["Your 5th house is in a fire sign", "तुमच्या पाचव्या स्थानात अग्नी तत्त्वाची रास आहे"], ["Your 5th house is in a earth sign", "तुमच्या पाचव्या स्थानात पृथ्वी तत्त्वाची रास आहे"], ["Your 5th house is in a air sign", "तुमच्या पाचव्या स्थानात वायू तत्त्वाची रास आहे"], ["Your 5th house is in a water sign", "तुमच्या पाचव्या स्थानात जल तत्त्वाची रास आहे"],
  ["{P} is in your {H} house", "{1} तुमच्या {2} स्थानात आहे"], ["{P} looks at your {H} house, which has no planets in it", "{1} तुमच्या {2} स्थानाकडे पाहतो; त्या स्थानात ग्रह नाहीत"],
  ["Your {H} house has {N} support points (28 is average)", "तुमच्या {1} स्थानाला {2} बिंदू आहेत (सरासरी 28)"], ["{P}, which rules your {H} house, is in your {H} house", "तुमच्या {2} स्थानाचा स्वामी {1} {3} स्थानात आहे"],
  ["{P}, which rules your {H} house, is strong in {S}", "तुमच्या {2} स्थानाचा स्वामी {1} {3} राशीत बलवान आहे"], ["{P}, which rules your {H} house, is in a testing position in {S}", "तुमच्या {2} स्थानाचा स्वामी {1} {3} राशीत कसोटीच्या स्थितीत आहे"],
  ["{P} rules your 10th house, for work", "{1} तुमच्या कामाच्या दहाव्या स्थानाचा स्वामी आहे"], ["{P} has {N} of 8 support points where it sits", "{1} जिथे आहे तिथे त्याला 8 पैकी {2} बिंदू आहेत"],
  ["{P} is strong in the finer chart for marriage", "विवाहाच्या सूक्ष्म कुंडलीत {1} बलवान आहे"], ["{P} is strong in the finer chart for career", "करिअरच्या सूक्ष्म कुंडलीत {1} बलवान आहे"], ["{P} is strong in the finer chart for comforts", "सुखसोयींच्या सूक्ष्म कुंडलीत {1} बलवान आहे"], ["{P} is strong in the finer chart for learning", "शिक्षणाच्या सूक्ष्म कुंडलीत {1} बलवान आहे"],
  ["{P} is strong in {S} and in a key house, your {H}", "{1} {2} राशीत बलवान आहे आणि तुमच्या महत्त्वाच्या {3} स्थानात आहे"], ["Helpful planets sit on both sides of your rising sign", "तुमच्या लग्नाच्या दोन्ही बाजूंना शुभ ग्रह आहेत"], ["Only helpful planets are in your 10th house", "तुमच्या दहाव्या स्थानात फक्त शुभ ग्रह आहेत"],
  ["Helpful planets fill three of your key houses", "तुमच्या तीन महत्त्वाच्या स्थानांत शुभ ग्रह आहेत"], ["All seven planets are in even-numbered houses", "सातही ग्रह सम क्रमांकाच्या स्थानांत आहेत"], ["{P} rules your 6th house and sits in it", "तुमच्या सहाव्या स्थानाचा स्वामी {1} त्याच स्थानात आहे"],
  ["The rulers of your 1st, 5th and 6th houses support one another", "तुमच्या पहिल्या, पाचव्या आणि सहाव्या स्थानांचे स्वामी एकमेकांना साथ देतात"], ["Jupiter, Venus and Mercury are all in houses that favour learning", "गुरू, शुक्र आणि बुध शिक्षणाला अनुकूल स्थानांत आहेत"],
  ["{P} and {P}, which rule key houses, are linked", "महत्त्वाच्या स्थानांचे स्वामी {1} आणि {2} एकमेकांशी जोडलेले आहेत"], ["{P} and {P}, which rule your {H} and {H} houses, are linked", "तुमच्या {3} आणि {4} स्थानांचे स्वामी {1} आणि {2} एकमेकांशी जोडलेले आहेत"],
  ["{P} is in your {H} house, where it is strong by direction", "{1} तुमच्या {2} स्थानात आहे, जिथे त्याला दिशाबल मिळते"], ["{P} is at its strongest in your 2nd house", "{1} तुमच्या दुसऱ्या स्थानात सर्वाधिक बलवान आहे"],
  ["Your houses {N}, {N} and {N} total {N} points, against {N} for houses {N}, {N} and {N}", "तुमच्या {1}, {2} आणि {3} या स्थानांचे एकूण {4} बिंदू आहेत, तर {6}, {7} आणि {8} या स्थानांचे {5}"], ["Your houses 6, 8 and 12 total {N} points (76 is the balance point)", "तुमच्या 6, 8 आणि 12 या स्थानांचे एकूण {1} बिंदू आहेत (समतोल 76)"],
  ["Your 11th house, for gains, has {N} points, more than your 10th and 12th", "तुमच्या लाभाच्या अकराव्या स्थानाला {1} बिंदू आहेत, दहाव्या आणि बाराव्या स्थानांपेक्षा जास्त"], ["Your six prosperity houses total {N} points (above 164 is favourable)", "तुमच्या समृद्धीच्या सहा स्थानांचे एकूण {1} बिंदू आहेत (164 पेक्षा जास्त अनुकूल)"],
  ["Your 10th house has {N} support points", "तुमच्या दहाव्या स्थानाला {1} बिंदू आहेत"], ["Your 1st house is strong, with planets in your 9th and 10th", "तुमचे पहिले स्थान बलवान आहे आणि नवव्या व दहाव्या स्थानांत ग्रह आहेत"], ["{P} is well placed in your {H} house", "{1} तुमच्या {2} स्थानात चांगल्या स्थितीत आहे"],
  ["{P}, {P} and {P} all connect with your 4th and 5th houses", "{1}, {2} आणि {3} यांचा तुमच्या चौथ्या आणि पाचव्या स्थानांशी संबंध आहे"], ["{P}, {P}, {P} and {P} all connect with your 4th and 5th houses", "{1}, {2}, {3} आणि {4} यांचा तुमच्या चौथ्या आणि पाचव्या स्थानांशी संबंध आहे"],
  ["You are in the main period of {P}, which sits in your {H} house", "सध्या {1} महादशा चालू आहे; हा ग्रह तुमच्या {2} स्थानात आहे"], ["You are in the shorter period of {P}, which sits in your {H} house", "सध्या {1} अंतर्दशा चालू आहे; हा ग्रह तुमच्या {2} स्थानात आहे"],
  ["You are under 35, the first stage of life in this method", "तुमचे वय 35 पेक्षा कमी आहे; या पद्धतीत हा जीवनाचा पहिला टप्पा आहे"], ["You are past 35, when this method also reads the Moon, which is in your {H} house", "तुमचे वय 35 पेक्षा जास्त आहे; या पद्धतीत आता चंद्रही पाहिला जातो, जो तुमच्या {1} स्थानात आहे"],
  ["{P} is passing through {S}, your Moon sign", "{1} तुमच्या चंद्रराशीतून, म्हणजे {2} राशीतून जात आहे"], ["{P} is passing through {S}, the {H} sign from your Moon", "{1} {2} राशीतून जात आहे, जी तुमच्या चंद्रापासून {3th} रास आहे"], ["{P} is passing through your {H} house", "{1} तुमच्या {2} स्थानातून जात आहे"],
  ["Today's Moon star is number {N} of 9 in the cycle from your birth star", "आजचे चंद्र नक्षत्र तुमच्या जन्मनक्षत्रापासूनच्या 9 च्या चक्रात {1} क्रमांकाचे आहे"], ["The Moon is in a sign with {N} support points in your chart (28 is average)", "चंद्र ज्या राशीत आहे तिला तुमच्या कुंडलीत {1} बिंदू आहेत (सरासरी 28)"],
] as [string, string][]).map(([en, mr]) => ({
  kinds: [...en.matchAll(/\{([PSHNX])\}/g)].map((m) => m[1]!), mr,
  re: new RegExp(`^${en.replace(/[.()?*+]/g, "\\$&").replace(/\{([PSHNX])\}/g, (_, k: string) => ({ P, S, H, N, X: "(.+?)" })[k]!)}$`),
}));
const NTH = ["", "पहिली", "दुसरी", "तिसरी", "चौथी", "पाचवी", "सहावी", "सातवी", "आठवी", "नववी", "दहावी", "अकरावी", "बारावी"];

/** The Marathi for one piece of page text, or null if there is none. */
export function find(en: string): string | null {
  if (TEXT[en] !== undefined) return digits(TEXT[en]!);
  if (/^[\d\s°′'.,:*–-]*$/.test(en)) return digits(en);
  for (const { re, kinds, mr } of SHAPES) {
    const hit = re.exec(en);
    // {3th} is the form used before "रास"; a plain {H} takes the form used before "स्थान".
    if (hit) return digits(mr.replace(/\{(\d)(th)?\}/g, (_, i: string, nth?: string) => {
      const word = hit[Number(i)]!, kind = kinds[Number(i) - 1];
      return kind === "H" ? (nth ? NTH : ORDINALS)[Number(word)]! : kind === "P" ? PLANETS[word]! : kind === "S" ? SIGNS[word]! : word;
    }));
  }
  return null;
}
export const MARATHI = { lang: "mr", locale: "mr-IN-u-nu-deva", t: (en: string) => find(en) ?? en };
