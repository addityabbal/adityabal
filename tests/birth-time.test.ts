import assert from "node:assert/strict";
import { test } from "node:test";
import { readTime, show12, threeDigits, to12, withColon } from "../src/scripts/birth-time.ts";

const type = (keys: string) => [...keys].reduce((text, k) => withColon(text + k), "");

test("the colon appears while typing", () => {
  for (const [keys, shown] of [["1845", "18:45"], ["0615", "06:15"], ["645", "6:45"], ["18", "18:"], ["1", "1"], ["2430", "2:43"], ["6:45", "6:45"], ["18:45", "18:45"], ["6.45", "6:45"], ["1:30", "1:30"], ["18456", "18:45"], ["a7b", "7:"]]) assert.equal(type(keys!), shown);
});
test("a pasted time is never cut short", () => { assert.equal(withColon("2575"), "25:75"); assert.equal(withColon("1845"), "18:45"); });
test("the colon can be erased", () => { assert.equal(withColon("18", true), "18"); assert.equal(withColon("6", true), "6"); assert.equal(withColon("184"), "18:4"); });
test("three digits mean a one-digit hour", () => { for (const [a, b] of [["13:0", "1:30"], ["12:5", "1:25"], ["18:4", "18:4"], ["18:45", "18:45"], ["18:", "18:"]]) assert.equal(threeDigits(a!), b); });
test("AM and PM", () => {
  for (const [text, period, time] of [["6:45", "am", "06:45"], ["6:45", "pm", "18:45"], ["12:00", "am", "00:00"], ["12:30", "pm", "12:30"], ["18:45", "", "18:45"], ["18:45", "am", "18:45"], ["00:05", "", "00:05"]] as const) assert.deepEqual(readTime(text, period), { time });
  assert.deepEqual(readTime("6:45", ""), { missing: "period" });
  for (const text of ["", "6:", "6:7", "25:00", "6:75", "18"]) assert.deepEqual(readTime(text, "am"), { missing: "time" });
});
test("only 12-hour times are shown", () => {
  for (const [text, shown, period] of [["18:45", "6:45", "pm"], ["13:00", "1:00", "pm"], ["00:05", "12:05", "am"], ["0:15", "12:15", "am"]]) assert.deepEqual(to12(text!), { text: shown, period });
  for (const text of ["6:45", "12:30", "18:4", "25:00", ""]) assert.equal(to12(text), null);
  for (const [time, shown] of [["18:45", "6:45 PM"], ["00:05", "12:05 AM"], ["12:30", "12:30 PM"], ["06:15", "6:15 AM"]]) assert.equal(show12(time!), shown);
});
