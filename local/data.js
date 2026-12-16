// נתוני הש"ס והמשנה ברורה, מספרים עבריים ולוח שנה עברי (זהה לאתר)
"use strict";

function heb(n) {
  const H = [[400, "ת"], [300, "ש"], [200, "ר"], [100, "ק"]];
  const T = "יכלמנסעפצ", U = "אבגדהוזחט";
  let r = n, out = "";
  for (const [v, c] of H) while (r >= v) { out += c; r -= v; }
  if (r === 15) return out + "טו";
  if (r === 16) return out + "טז";
  if (r >= 10) { out += T[Math.floor(r / 10) - 1]; r %= 10; }
  if (r > 0) out += U[r - 1];
  return out;
}
function hebNum(n) {
  const s = heb(n % 1000 || n);
  return s.length === 1 ? s + "׳" : s.slice(0, -1) + "״" + s.slice(-1);
}

const amudVal = (daf, b) => daf * 2 + (b ? 1 : 0);
const amudDaf = (v) => Math.floor(v / 2);
const amudIsB = (v) => v % 2 === 1;
const amudLabel = (v) => heb(amudDaf(v)) + (amudIsB(v) ? ":" : ".");
const amudLong = (v) => `דף ${heb(amudDaf(v))} עמוד ${amudIsB(v) ? "ב" : "א"}`;

const m = (id, name, seder, endDaf, endB, startDaf = 2, startB = false) =>
  ({ id, name, seder, start: amudVal(startDaf, startB), end: amudVal(endDaf, endB) });

const SEDARIM = ["זרעים", "מועד", "נשים", "נזיקין", "קדשים", "טהרות"];
const MASECHTOT = [
  m("berachot", "ברכות", "זרעים", 64, false),
  m("shabbat", "שבת", "מועד", 157, true), m("eruvin", "עירובין", "מועד", 105, false),
  m("pesachim", "פסחים", "מועד", 121, true), m("shekalim", "שקלים", "מועד", 22, true),
  m("yoma", "יומא", "מועד", 88, false), m("sukkah", "סוכה", "מועד", 56, true),
  m("beitzah", "ביצה", "מועד", 40, true), m("rosh_hashanah", "ראש השנה", "מועד", 35, false),
  m("taanit", "תענית", "מועד", 31, false), m("megillah", "מגילה", "מועד", 32, false),
  m("moed_katan", "מועד קטן", "מועד", 29, false), m("chagigah", "חגיגה", "מועד", 27, false),
  m("yevamot", "יבמות", "נשים", 122, true), m("ketubot", "כתובות", "נשים", 112, true),
  m("nedarim", "נדרים", "נשים", 91, true), m("nazir", "נזיר", "נשים", 66, true),
  m("sotah", "סוטה", "נשים", 49, true), m("gittin", "גיטין", "נשים", 90, true),
  m("kiddushin", "קידושין", "נשים", 82, true),
  m("bava_kamma", "בבא קמא", "נזיקין", 119, true), m("bava_metzia", "בבא מציעא", "נזיקין", 119, false),
  m("bava_batra", "בבא בתרא", "נזיקין", 176, true), m("sanhedrin", "סנהדרין", "נזיקין", 113, true),
  m("makkot", "מכות", "נזיקין", 24, true), m("shevuot", "שבועות", "נזיקין", 49, true),
  m("avodah_zarah", "עבודה זרה", "נזיקין", 76, true), m("horayot", "הוריות", "נזיקין", 14, false),
  m("zevachim", "זבחים", "קדשים", 120, true), m("menachot", "מנחות", "קדשים", 110, false),
  m("chullin", "חולין", "קדשים", 142, false), m("bechorot", "בכורות", "קדשים", 61, false),
  m("arachin", "ערכין", "קדשים", 34, false), m("temurah", "תמורה", "קדשים", 34, false),
  m("keritot", "כריתות", "קדשים", 28, true), m("meilah", "מעילה", "קדשים", 22, false),
  m("kinim", "קינים", "קדשים", 25, false, 22, false), m("tamid", "תמיד", "קדשים", 33, true, 25, true),
  m("middot", "מידות", "קדשים", 37, true, 34, false),
  m("niddah", "נדה", "טהרות", 73, false),
];
const MASECHET_BY_ID = Object.fromEntries(MASECHTOT.map((x) => [x.id, x]));

const MB_KEY = "mb";
const MB_MAX = 697;
const MB_CHALAKIM = [
  { id: 1, name: "חלק א", start: 1, end: 127 }, { id: 2, name: "חלק ב", start: 128, end: 241 },
  { id: 3, name: "חלק ג", start: 242, end: 344 }, { id: 4, name: "חלק ד", start: 345, end: 428 },
  { id: 5, name: "חלק ה", start: 429, end: 529 }, { id: 6, name: "חלק ו", start: 530, end: 697 },
];
const simanLabel = (n) => `סימן ${heb(n)}`;

// ---- לוח שנה עברי ----
const partsFmt = new Intl.DateTimeFormat("en-u-ca-hebrew", { day: "numeric", month: "long", year: "numeric" });
const monthNameFmt = new Intl.DateTimeFormat("he-u-ca-hebrew", { month: "long" });
const hparts = (d) => {
  const p = Object.fromEntries(partsFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: +p.day, key: `${p.year}-${p.month}`, year: +p.year };
};
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hebDay = (d) => hebNum(hparts(d).day);
const hebMonth = (d) => `${monthNameFmt.format(d)} ${hebNum(hparts(d).year)}`;
const hebDate = (d) => `${hebDay(d)} ${hebMonth(d)}`;
function hebMonthOf(d) {
  const key = hparts(d).key;
  let start = startOfDay(d), end = startOfDay(d);
  while (hparts(addDays(start, -1)).key === key) start = addDays(start, -1);
  while (hparts(addDays(end, 1)).key === key) end = addDays(end, 1);
  return { start, end };
}
const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
