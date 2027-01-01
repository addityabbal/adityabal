// General, everyday tips for places where the books describe a tendency but give no advice (Aditya, 2027-01-01).
// Claude wrote these: they come from no book and are not astrological rules, so the page always labels them (TIP_LABEL).
// Keep them practical. No medical, legal or financial advice, and no predictions.
export const TIP_LABEL = "General tip, not from the astrology books";
/** "section" is the usual tip. "section:house" and "section:condition" answer the first caution in that section. English, then Marathi. */
export const TIPS: Record<string, [string, string]> = {
  "character": ["Ask a close friend what they value in you.", "तुमच्यातले काय आवडते ते जवळच्या मित्राला विचारा."],
  "character:care": ["Count to ten before you reply when upset.", "राग आल्यावर उत्तर देण्यापूर्वी दहापर्यंत मोजा."],
  "happiness": ["Note one good thing each evening.", "रोज संध्याकाळी एक चांगली गोष्ट लिहून ठेवा."],
  "happiness:4": ["Plan one relaxed meal at home each week.", "आठवड्यातून एकदा घरी निवांत जेवणाचा बेत करा."],
  "happiness:9": ["Write down three things that matter most to you.", "तुमच्यासाठी सर्वांत महत्त्वाच्या तीन गोष्टी लिहा."],
  "happiness:5": ["Keep an hour a week for something you enjoy.", "आवडीच्या गोष्टीसाठी आठवड्यातून एक तास ठेवा."],
  "lifestyle": ["Keep one free evening a week.", "आठवड्यातून एक संध्याकाळ मोकळी ठेवा."],
  "lifestyle:4": ["Improve one corner of your home at a time.", "घराचा एकेक कोपरा टप्प्याने सुधारा."],
  "lifestyle:12": ["Put screens away half an hour before bed.", "झोपण्यापूर्वी अर्धा तास स्क्रीन बाजूला ठेवा."],
  "lifestyle:3": ["Start small: one short trip or new thing a month.", "लहान सुरुवात करा: महिन्यातून एक छोटा प्रवास किंवा नवी गोष्ट."],
  "career": ["Keep a short list of what you achieve.", "तुमच्या यशाची छोटी यादी ठेवा."],
  "career:10": ["Ask for feedback early, and act on one point.", "अभिप्राय लवकर मागा आणि त्यातील एका मुद्द्यावर काम करा."],
  "career:11": ["Break a big goal into monthly steps.", "मोठे ध्येय महिन्याच्या टप्प्यांत विभागा."],
  "career:care": ["Set one clear goal for each week.", "प्रत्येक आठवड्यासाठी एक स्पष्ट ध्येय ठरवा."],
  "occupation": ["Talk to someone already doing the work you like.", "आवडते काम आधीच करणाऱ्या व्यक्तीशी बोला."],
  "health": ["Keep regular sleep, daily movement and routine check-ups.", "नियमित झोप, रोज हालचाल आणि ठरावीक तपासण्या सुरू ठेवा."],
  "health:knocks": ["Warm up before exercise and wear protective gear.", "व्यायामापूर्वी शरीर सैल करा आणि संरक्षक साधने वापरा."],
  "health:back": ["Sit upright and stand up every hour.", "ताठ बसा आणि दर तासाला उभे राहा."],
  "health:digestion": ["Eat at regular times and without hurry.", "वेळेवर आणि सावकाश जेवा."],
  "health:mind": ["Keep a fixed bedtime and take short breaks.", "झोपेची वेळ ठरलेली ठेवा आणि छोटी विश्रांती घ्या."],
  "love": ["Set aside time together without phones.", "फोन बाजूला ठेवून एकत्र वेळ घालवा."],
  "love:7": ["Say what you need kindly, and listen first.", "आधी ऐका, मग तुमची गरज प्रेमाने सांगा."],
  "love:5": ["Small, regular gestures show that you care.", "छोट्या, नेहमीच्या कृतींतून काळजी दिसते."],
  "love:care": ["Talk things over when both of you are calm.", "दोघेही शांत असताना बोलून घ्या."],
  "finance": ["Write down what you spend for a month.", "महिनाभर केलेला खर्च लिहून ठेवा."],
  "finance:2": ["Set a small amount aside on payday.", "पगाराच्या दिवशी थोडी रक्कम बाजूला ठेवा."],
  "finance:11": ["Learn one skill that others need.", "इतरांना लागणारे एक कौशल्य शिका."],
  "education": ["Study in short sessions, and revise the next day.", "थोडा थोडा वेळ अभ्यास करा आणि दुसऱ्या दिवशी उजळणी करा."],
  "education:4": ["Ask for help early when a topic feels hard.", "विषय अवघड वाटल्यास लवकर मदत मागा."],
  "education:5": ["Explain what you learn in your own words.", "शिकलेले स्वतःच्या शब्दांत समजावून सांगा."],
  "education:9": ["Note entry needs and dates well ahead.", "प्रवेशाच्या अटी आणि तारखा आधीच नोंदवा."],
  "luck": ["Say yes to one new chance this month.", "या महिन्यात एका नव्या संधीला होकार द्या."],
  "luck:9": ["Prepare well, so you are ready for a chance.", "चांगली तयारी ठेवा, म्हणजे संधी आल्यावर तुम्ही तयार असाल."],
  "today": ["Finish the one task that matters most first.", "सर्वांत महत्त्वाचे काम आधी पूर्ण करा."],
  "today:care": ["Leave some free time between plans today.", "आज दोन कामांमध्ये थोडा मोकळा वेळ ठेवा."],
};
const HEALTH: [RegExp, string][] = [[/^(in|seen):Mars:/, "knocks"], [/^(in:Sun:|dignity:Sun:low)/, "back"], [/^in:Moon:6$/, "digestion"], [/^in:Moon:/, "mind"]];

/** The tip for one section: it answers the first caution shown there, or else it is the section's usual tip. Null when nothing is shown. */
export function tipFor(section: string, points: { tone: number; about: string }[]): string | null {
  if (!points.length) return null;
  const caution = points.find((p) => p.tone < 0)?.about;
  const key = caution && (section === "health" ? HEALTH.find(([re]) => re.test(caution))?.[1] : /^(?:sav|lord|lorddignity):(\d+):/.exec(caution)?.[1]);
  return (TIPS[`${section}:${key}`] ?? (caution ? TIPS[`${section}:care`] : undefined) ?? TIPS[section])?.[0] ?? null;
}
