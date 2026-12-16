// מתמיד - מצב מקומי: הכל נשמר במחשב הזה, בלי חשבון ובלי אינטרנט
"use strict";

const STORE = "matmid-local-v1";
const desktop = window.matmidDesktop || null;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- שמירה ----------
const DEFAULT = { hespekim: [], logs: [], notifs: [], settings: { behind: true, threshold: 20, daily: false, dailyHour: 20 } };
let db;
function load() {
  try { db = Object.assign(structuredClone(DEFAULT), JSON.parse(localStorage.getItem(STORE) || "{}")); }
  catch { db = structuredClone(DEFAULT); }
  db.settings = Object.assign({}, DEFAULT.settings, db.settings);
}
function save() { localStorage.setItem(STORE, JSON.stringify(db)); }

// ---------- חישובי התקדמות (כמו באתר) ----------
const PERIODS = { daily: "הספק יומי", weekly: "הספק שבועי", monthly: "הספק חודשי", open: "ללא הגבלת זמן" };
const PERIOD_WORDS = { daily: ["היום", "אתמול"], weekly: ["השבוע", "שבוע שעבר"], monthly: ["החודש", "חודש שעבר"] };
const GOAL_UNITS = { daf: "דפים", amud: "עמודים", siman: "סימנים" };
const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const segName = (seg) => (seg.key === MB_KEY ? "משנה ברורה" : MASECHET_BY_ID[seg.key]?.name ?? seg.key);
const unitLabel = (seg, v) => (seg.key === MB_KEY ? simanLabel(v) : `${segName(seg)} ${amudLabel(v)}`);
const total = (h) => h.segments.reduce((s, g) => s + (g.end - g.start + 1), 0);
const hasGoal = (h) => h.period !== "open" && h.goal_amount > 0;

function periodStart(mode, date = new Date()) {
  const d = startOfDay(date);
  if (mode === "weekly") return ymd(addDays(d, -d.getDay()));
  if (mode === "monthly") return ymd(new Date(d.getFullYear(), d.getMonth(), 1));
  return ymd(d);
}
function prevPeriodStart(mode) {
  const now = new Date();
  if (mode === "weekly") return periodStart(mode, addDays(now, -7));
  if (mode === "monthly") return periodStart(mode, new Date(now.getFullYear(), now.getMonth() - 1, 1));
  return periodStart(mode, addDays(now, -1));
}
function periodStats(h) {
  if (!hasGoal(h)) return null;
  const cur = periodStart(h.period), prev = prevPeriodStart(h.period);
  let done = 0, prevDone = 0;
  if (h.period_start === cur) { done = h.period_done || 0; prevDone = h.prev_start === prev ? h.prev_done || 0 : 0; }
  else if (h.period_start === prev) prevDone = h.period_done || 0;
  return { done, prevDone, goal: h.goal_amount };
}
function percent(h) {
  const s = periodStats(h);
  if (s) return Math.round((s.done / s.goal) * 100);
  return total(h) ? Math.round((h.completed / total(h)) * 100) : 0;
}
function unitAt(h, idx) {
  let i = idx;
  for (const seg of h.segments) {
    const n = seg.end - seg.start + 1;
    if (i < n) return { seg, v: seg.start + i };
    i -= n;
  }
  return null;
}
function countThrough(h, segIndex, v) {
  let c = 0;
  h.segments.forEach((seg, i) => {
    if (i < segIndex) c += seg.end - seg.start + 1;
    else if (i === segIndex) c += v - seg.start + 1;
  });
  return c;
}
function positionText(h) {
  if (!h.completed) return "טרם התחלת";
  if (h.completed >= total(h)) return "סיימת את כל הטווח";
  const u = unitAt(h, h.completed - 1);
  return `אוחז אחרי ${unitLabel(u.seg, u.v)}`;
}
function nextText(h) {
  const u = unitAt(h, h.completed);
  return u ? unitLabel(u.seg, u.v) : null;
}
function setProgress(h, completed) {
  completed = Math.max(0, Math.min(completed, total(h)));
  const before = h.completed;
  const delta = completed - before;
  if (hasGoal(h)) {
    const d = delta / (h.goal_unit === "daf" ? 2 : 1);
    const cur = periodStart(h.period);
    if (h.period_start === cur) h.period_done = Math.max(0, (h.period_done || 0) + d);
    else {
      const prev = prevPeriodStart(h.period);
      h.prev_done = h.period_start === prev ? h.period_done || 0 : 0;
      h.prev_start = prev;
      h.period_done = Math.max(0, d);
      h.period_start = cur;
    }
  }
  if (delta > 0) {
    const a = unitAt(h, before), b = unitAt(h, completed - 1);
    const label = a.seg === b.seg && a.v === b.v ? unitLabel(a.seg, a.v)
      : a.seg === b.seg ? `${unitLabel(a.seg, a.v)}–${a.seg.key === MB_KEY ? heb(b.v) : amudLabel(b.v)}`
      : `${unitLabel(a.seg, a.v)}–${unitLabel(b.seg, b.v)}`;
    db.logs.push({ id: uid(), hespek_id: h.id, hespek_title: h.title, kind: h.kind, date: ymd(new Date()), units: delta, label });
  }
  h.completed = completed;
  save();
  render();
}

// ---------- התראות ----------
function addNotif(n) {
  if (db.notifs.some((x) => x.key === n.key)) return;
  db.notifs.unshift({ id: uid(), read: false, created: new Date().toISOString(), ...n });
  db.notifs = db.notifs.slice(0, 100);
  save();
  if (desktop) desktop.notify({ title: n.title, body: n.body });
  else if ("Notification" in window && Notification.permission === "granted") new Notification(n.title, { body: n.body });
}
const unreadCount = () => db.notifs.filter((n) => !n.read).length;
function elapsedFraction(period) {
  const start = new Date(periodStart(period) + "T00:00:00");
  const days = period === "weekly" ? 7 : period === "monthly" ? new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate() : 1;
  return Math.min((Date.now() - start) / (days * 86400000), 1);
}
function runChecks() {
  const s = db.settings;
  if (s.behind) {
    db.hespekim.filter(hasGoal).forEach((h) => {
      const st = periodStats(h);
      const frac = elapsedFraction(h.period);
      const gap = ((st.goal * frac - st.done) / st.goal) * 100;
      if (gap >= s.threshold) {
        addNotif({
          key: `behind:${h.id}:${periodStart(h.period)}`,
          title: `פיגור בהספק "${h.title}"`,
          body: `עשית ${fmt(st.done)} מתוך ${fmt(st.goal)} ${GOAL_UNITS[h.goal_unit]}, וכבר עברו ${Math.round(frac * 100)}% מהתקופה.`,
        });
      }
    });
  }
  const today = ymd(new Date());
  if (s.daily && new Date().getHours() >= s.dailyHour && !db.logs.some((l) => l.date === today) && db.hespekim.length) {
    addNotif({ key: `daily:${today}`, title: "תזכורת יומית", body: "עוד לא סימנת לימוד היום." });
  }
  updateBadge();
}
function updateBadge() {
  const n = unreadCount();
  if (desktop) desktop.setBadge(n);
  const b = $("#bellCount");
  if (b) { b.textContent = n > 9 ? "9+" : n; b.hidden = !n; }
}

// ---------- תצוגה ----------
let calMonth = hebMonthOf(new Date());
const COLORS = ["#5b7bb0", "#c8963e", "#5f9a7d", "#b56a6a", "#8a74b0", "#4f9a9a"];

function ring(pct) {
  const r = 30, c = 2 * Math.PI * r, p = Math.min(pct, 100);
  return `<svg class="ring" viewBox="0 0 76 76"><circle cx="38" cy="38" r="${r}" class="ring-bg"/>
    <circle cx="38" cy="38" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}"/>
    <text x="38" y="43" text-anchor="middle">${pct}%</text></svg>`;
}

function card(h) {
  const st = periodStats(h);
  const next = nextText(h);
  const w = PERIOD_WORDS[h.period];
  const sub = st
    ? `${w[0]}: ${fmt(st.done)} מתוך ${fmt(st.goal)} ${GOAL_UNITS[h.goal_unit]} · ${w[1]}: ${fmt(st.prevDone)}`
    : `${h.completed} מתוך ${total(h)} ${h.kind === "halacha" ? "סימנים" : "עמודים"}`;
  return `<article class="card" data-id="${h.id}">
    <div class="card-top">${ring(percent(h))}
      <div class="card-info"><h3>${esc(h.title)}</h3>
        <p class="pos">📍 ${positionText(h)}</p><p class="sub">${sub}</p>
        ${st ? `<p class="sub">סה״כ בטווח: ${h.completed} מתוך ${total(h)}</p>` : ""}
      </div>
      <button class="icon-btn danger" data-act="delete" title="מחיקה">✕</button>
    </div>
    <div class="chips"><span>${PERIODS[h.period]}</span>${st ? `<span>יעד: ${fmt(st.goal)} ${GOAL_UNITS[h.goal_unit]}</span>` : ""}</div>
    <div class="card-actions">
      <button class="btn" data-act="advance" ${next ? "" : "disabled"}>${next ? `✓ סיימתי ${next}` : "הושלם"}</button>
      <button class="btn ghost" data-act="position">עדכן מיקום</button>
    </div></article>`;
}

function section(kind, title, subtitle) {
  const items = db.hespekim.filter((h) => h.kind === kind);
  return `<section class="hsec ${kind === "halacha" ? "lower" : ""}">
    <div class="sec-head"><div><h2>${title}</h2><p>${subtitle}</p></div>
      <button class="btn" data-add="${kind}">+ הוסף הספק</button></div>
    ${items.length ? `<div class="grid">${items.map(card).join("")}</div>`
      : `<button class="empty" data-add="${kind}">${kind === "gemara" ? "עוד אין הספקי גמרא. לחץ כאן כדי להוסיף את הראשון." : "הוסף הספק בסימני המשנה ברורה"}</button>`}
  </section>`;
}

function calendar() {
  const start = addDays(calMonth.start, -calMonth.start.getDay());
  const end = addDays(calMonth.end, 6 - calMonth.end.getDay());
  const colorOf = Object.fromEntries(db.hespekim.map((h, i) => [h.id, COLORS[i % COLORS.length]]));
  const today = ymd(new Date());
  let cells = "";
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const key = ymd(d);
    const logs = db.logs.filter((l) => l.date === key);
    const inMonth = d >= calMonth.start && d <= calMonth.end;
    cells += `<button class="day ${inMonth ? "" : "out"} ${key === today ? "today" : ""}" data-day="${key}">
      <div class="day-top"><b>${hebDay(d)}</b><small>${d.getDate()}.${d.getMonth() + 1}</small></div>
      ${logs.slice(0, 2).map((l) => `<span class="chip" style="background:${colorOf[l.hespek_id] || "#999"}22;color:${colorOf[l.hespek_id] || "#555"}">${esc(l.label)}</span>`).join("")}
      ${logs.length > 2 ? `<small class="more">+${logs.length - 2}</small>` : ""}</button>`;
  }
  return `<section class="cal">
    <div class="cal-head"><button class="icon-btn" data-cal="prev" title="חודש קודם">›</button>
      <div><h2>${hebMonth(calMonth.start)}</h2></div>
      <button class="icon-btn" data-cal="next" title="חודש הבא">‹</button></div>
    <div class="cal-grid names">${["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"].map((x) => `<div>${x}</div>`).join("")}</div>
    <div class="cal-grid">${cells}</div></section>`;
}

function hero() {
  const g = db.hespekim.filter((h) => h.kind === "gemara");
  const avg = g.length ? Math.round(g.reduce((s, h) => s + Math.min(percent(h), 100), 0) / g.length) : 0;
  const amudim = g.reduce((s, h) => s + h.completed, 0);
  return `<div class="hero"><p class="bsd">בס״ד</p><h1>שלום</h1>
    <p class="hero-sub">ההספקים שלך במבט אחד. במצב הזה הכל נשמר במחשב הזה בלבד, ועובד גם בלי אינטרנט.</p>
    <div class="stats"><div><b>${db.hespekim.length}</b><span>הספקים פעילים</span></div>
      <div><b>${avg}%</b><span>ממוצע התקדמות בגמרא</span></div>
      <div><b>${amudim}</b><span>עמודים שנלמדו</span></div></div></div>`;
}

function render() {
  $("#main").innerHTML = hero() + calendar()
    + section("gemara", "גמרא", "תלמוד בבלי · בחר מסכתות שלמות או טווח דפים")
    + section("halacha", "הלכה", "משנה ברורה · אורח חיים");
  updateBadge();
}

// ---------- חלונות ----------
function openDialog(html, onMount) {
  const d = $("#dialog");
  d.innerHTML = `<form method="dialog" class="dlg">${html}</form>`;
  d.showModal();
  onMount?.(d);
}
const closeDialog = () => $("#dialog").close();
const options = (arr, sel) => arr.map(([v, l]) => `<option value="${v}" ${String(v) === String(sel) ? "selected" : ""}>${l}</option>`).join("");
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

function addDialog(kind) {
  const gem = kind === "gemara";
  openDialog(`<h2>הספק חדש · ${gem ? "גמרא" : "הלכה"}</h2>
    <div class="tabs"><button type="button" class="tab on" data-mode="whole">${gem ? "מסכתות שלמות" : "חלק שלם"}</button>
      <button type="button" class="tab" data-mode="range">${gem ? "טווח דפים" : "טווח סימנים"}</button></div>
    <div id="pick"></div>
    <label>שם ההספק<input id="title" placeholder="(אוטומטי)"></label>
    <div class="row"><label>לכמה זמן<select id="period">${options(Object.entries(PERIODS), "weekly")}</select></label>
      <label id="goalWrap">יעד לתקופה<div class="row tight"><input id="goal" type="number" min="0.5" step="0.5" value="5">
        <select id="unit">${options(gem ? [["daf", "דפים"], ["amud", "עמודים"]] : [["siman", "סימנים"]], gem ? "daf" : "siman")}</select></div></label></div>
    <div class="dlg-actions"><button type="button" class="btn" id="ok">הוסף הספק</button><button class="btn ghost">ביטול</button></div>`, (d) => {
    let mode = "whole";
    const pick = $("#pick", d);
    const draw = () => {
      if (gem && mode === "whole") {
        pick.innerHTML = SEDARIM.map((s) => `<p class="seder">סדר ${s}</p><div class="mgrid">${MASECHTOT.filter((x) => x.seder === s)
          .map((x) => `<label class="mchk"><input type="checkbox" value="${x.id}">${x.name}</label>`).join("")}</div>`).join("");
      } else if (gem) {
        const ms = options(MASECHTOT.map((x) => [x.id, x.name]), "berachot");
        pick.innerHTML = `<label>מסכת<select id="mas">${ms}</select></label><div class="row"><label>מ־<select id="from"></select></label><label>עד (כולל)<select id="to"></select></label></div>`;
        const fill = () => {
          const mm = MASECHET_BY_ID[$("#mas", d).value];
          const opts = range(mm.start, mm.end).map((v) => [v, amudLong(v)]);
          $("#from", d).innerHTML = options(opts, mm.start);
          $("#to", d).innerHTML = options(opts, mm.end);
        };
        $("#mas", d).onchange = fill; fill();
      } else if (mode === "whole") {
        pick.innerHTML = `<div class="mgrid">${MB_CHALAKIM.map((c) => `<label class="mchk"><input type="radio" name="chelek" value="${c.id}" ${c.id === 1 ? "checked" : ""}>${c.name}<small>סימנים ${heb(c.start)}–${heb(c.end)}</small></label>`).join("")}</div>`;
      } else {
        const opts = range(1, MB_MAX).map((v) => [v, `${simanLabel(v)} (${v})`]);
        pick.innerHTML = `<div class="row"><label>מסימן<select id="from">${options(opts, 1)}</select></label><label>עד סימן (כולל)<select id="to">${options(opts, 25)}</select></label></div>`;
      }
    };
    d.querySelectorAll(".tab").forEach((t) => (t.onclick = () => {
      d.querySelectorAll(".tab").forEach((x) => x.classList.toggle("on", x === t));
      mode = t.dataset.mode; draw();
    }));
    const goalVis = () => ($("#goalWrap", d).style.visibility = $("#period", d).value === "open" ? "hidden" : "visible");
    $("#period", d).onchange = goalVis; goalVis(); draw();

    $("#ok", d).onclick = () => {
      let segments = [], auto = "";
      if (gem && mode === "whole") {
        const ids = [...d.querySelectorAll(".mchk input:checked")].map((i) => i.value);
        segments = ids.map((id) => ({ key: id, start: MASECHET_BY_ID[id].start, end: MASECHET_BY_ID[id].end }));
        auto = ids.length > 3 ? `${ids.length} מסכתות` : ids.map((id) => MASECHET_BY_ID[id].name).join(", ");
      } else if (gem) {
        const id = $("#mas", d).value, a = +$("#from", d).value, b = +$("#to", d).value;
        if (a <= b) segments = [{ key: id, start: a, end: b }];
        auto = `${MASECHET_BY_ID[id].name} ${amudLabel(a)}–${amudLabel(b)}`;
      } else if (mode === "whole") {
        const c = MB_CHALAKIM.find((x) => x.id === +d.querySelector("input[name=chelek]:checked").value);
        segments = [{ key: MB_KEY, start: c.start, end: c.end }];
        auto = `משנה ברורה ${c.name}`;
      } else {
        const a = +$("#from", d).value, b = +$("#to", d).value;
        if (a <= b) segments = [{ key: MB_KEY, start: a, end: b }];
        auto = `משנה ברורה סימנים ${heb(a)}–${heb(b)}`;
      }
      if (!segments.length) { alertBox("בחר מה ללמוד"); return; }
      const period = $("#period", d).value;
      const h = { id: uid(), kind, title: $("#title", d).value.trim() || auto, segments, completed: 0, period };
      if (period !== "open") Object.assign(h, { goal_amount: +$("#goal", d).value || 1, goal_unit: $("#unit", d).value, period_done: 0, period_start: periodStart(period) });
      db.hespekim.push(h); save(); closeDialog(); render();
    };
  });
}

function positionDialog(h) {
  const u = unitAt(h, Math.max(h.completed - 1, 0));
  let segIndex = h.segments.indexOf(u.seg);
  openDialog(`<h2>איפה אני אוחז?</h2><p class="muted">בחר את ה${h.kind === "halacha" ? "סימן" : "עמוד"} האחרון שסיימת ב״${esc(h.title)}״.</p>
    ${h.segments.length > 1 ? `<select id="seg">${options(h.segments.map((s, i) => [i, segName(s)]), segIndex)}</select>` : ""}
    <select id="unit"></select>
    <div class="dlg-actions"><button type="button" class="btn" id="ok">שמור מיקום</button>
      <button type="button" class="btn ghost" id="reset">אפס התקדמות</button></div>`, (d) => {
    const fill = (sel) => {
      const seg = h.segments[segIndex];
      const opts = range(seg.start, seg.end).map((v) => [v, seg.key === MB_KEY ? `${simanLabel(v)} (${v})` : amudLong(v)]);
      $("#unit", d).innerHTML = options(opts, sel ?? seg.start);
    };
    fill(u.v);
    if ($("#seg", d)) $("#seg", d).onchange = (e) => { segIndex = +e.target.value; fill(); };
    $("#ok", d).onclick = () => { closeDialog(); setProgress(h, countThrough(h, segIndex, +$("#unit", d).value)); };
    $("#reset", d).onclick = () => { closeDialog(); setProgress(h, 0); };
  });
}

function settingsDialog() {
  const s = db.settings;
  openDialog(`<h2>הגדרות התראות</h2>
    <label class="switch"><input type="checkbox" id="behind" ${s.behind ? "checked" : ""}> התראה כשאני מפגר ביעד</label>
    <label>סף פיגור<select id="thr">${options([10, 20, 30, 40, 50].map((x) => [x, x + "%"]), s.threshold)}</select></label>
    <label class="switch"><input type="checkbox" id="daily" ${s.daily ? "checked" : ""}> תזכורת יומית אם לא סימנתי כלום</label>
    <label>בשעה<select id="hour">${options(range(6, 23).map((x) => [x, `${x}:00`]), s.dailyHour)}</select></label>
    <div class="dlg-actions"><button type="button" class="btn" id="ok">שמור</button><button class="btn ghost">ביטול</button></div>`, (d) => {
    $("#ok", d).onclick = () => {
      Object.assign(db.settings, { behind: $("#behind", d).checked, threshold: +$("#thr", d).value, daily: $("#daily", d).checked, dailyHour: +$("#hour", d).value });
      save(); closeDialog(); runChecks();
    };
  });
}

function notifDialog() {
  const list = db.notifs.length ? db.notifs.map((n) => `<li class="${n.read ? "" : "unread"}"><b>${esc(n.title)}</b><p>${esc(n.body)}</p>
    <small>${hebDate(new Date(n.created))}</small></li>`).join("") : `<p class="muted">אין התראות.</p>`;
  openDialog(`<h2>התראות</h2><ul class="notifs">${list}</ul>
    <div class="dlg-actions"><button class="btn">סגור</button></div>`);
  db.notifs.forEach((n) => (n.read = true));
  save(); updateBadge();
}

function dayDialog(key) {
  const d = new Date(key + "T12:00:00");
  const logs = db.logs.filter((l) => l.date === key);
  openDialog(`<h2>יום ${DAY_NAMES[d.getDay()]}, ${hebDate(d)}</h2><p class="muted">${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}</p>
    ${logs.length ? `<ul class="notifs">${logs.map((l) => `<li><b>${esc(l.label)}</b><p>${esc(l.hespek_title)} · ${l.units} ${l.kind === "halacha" ? "סימנים" : "עמודים"}</p></li>`).join("")}</ul>` : `<p class="muted">לא סומן לימוד ביום זה.</p>`}
    <div class="dlg-actions"><button class="btn">סגור</button></div>`);
}

function alertBox(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(alertBox.t); alertBox.t = setTimeout(() => (t.hidden = true), 2500);
}

// ---------- אירועים ----------
document.addEventListener("click", (e) => {
  const t = e.target.closest("button");
  if (!t) return;
  if (t.dataset.add) return addDialog(t.dataset.add);
  if (t.dataset.cal) {
    calMonth = t.dataset.cal === "prev" ? hebMonthOf(addDays(calMonth.start, -1)) : hebMonthOf(addDays(calMonth.end, 1));
    return render();
  }
  if (t.dataset.day) return dayDialog(t.dataset.day);
  const cardEl = t.closest(".card");
  const h = cardEl && db.hespekim.find((x) => x.id === cardEl.dataset.id);
  if (h && t.dataset.act === "advance") setProgress(h, h.completed + 1);
  if (h && t.dataset.act === "position") positionDialog(h);
  if (h && t.dataset.act === "delete") {
    openDialog(`<h2>למחוק את "${esc(h.title)}"?</h2><p class="muted">ההתקדמות בהספק הזה תימחק.</p>
      <div class="dlg-actions"><button type="button" class="btn danger" id="ok">מחק</button><button class="btn ghost">ביטול</button></div>`, (d) => {
      $("#ok", d).onclick = () => { db.hespekim = db.hespekim.filter((x) => x !== h); save(); closeDialog(); render(); };
    });
  }
});
$("#bell").onclick = notifDialog;
$("#settings").onclick = settingsDialog;
$("#online").onclick = () => {
  openDialog(`<h2>מעבר למצב מקוון</h2><p class="muted">במצב המקוון מתחברים עם חשבון גוגל לאתר, ויש גם מבחנים, דיבוק חברים וסנכרון בין מחשבים. צריך אינטרנט, והאתר צריך להיות פתוח בנטפרי.</p>
    <p class="muted">ההספקים של המצב המקומי נשארים שמורים כאן, ואפשר לחזור אליהם מהתפריט ליד השעון.</p>
    <div class="dlg-actions"><button type="button" class="btn" id="ok">עבור למצב מקוון</button><button class="btn ghost">ביטול</button></div>`, (d) => {
    $("#ok", d).onclick = () => { closeDialog(); desktop ? desktop.setMode("online") : (location.href = "https://matmid-track-hub.base44.app"); };
  });
};

load();
render();
runChecks();
setInterval(runChecks, 15 * 60 * 1000);
// מעבר יום/שבוע: לרענן את האחוזים
setInterval(render, 10 * 60 * 1000);
if (!desktop && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
