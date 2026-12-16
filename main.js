// מתמיד - לוח הספקים: תוכנה למחשב
// פותחת את האתר בחלון משלה, יושבת ליד השעון, נפתחת עם ווינדוס,
// ומציגה התראות ווינדוס ומספר התראות על האייקון בשורת המשימות.
const { app, BrowserWindow, Tray, Menu, Notification, nativeImage, ipcMain, shell, session } = require("electron");
const path = require("path");
const fs = require("fs");

const APP_URL = "https://matmid-track-hub.base44.app";
const APP_HOST = new URL(APP_URL).host;
// דומיינים שמותר לפתוח בתוך החלון (התחברות)
const INSIDE_HOSTS = [APP_HOST, "base44.app", "base44.com", "accounts.google.com", "accounts.youtube.com"];
const STARTED_HIDDEN = process.argv.includes("--hidden");

let win = null;
let tray = null;
let quitting = false;
let unread = 0;

const asset = (...p) => path.join(__dirname, "assets", ...p);
const settingsFile = () => path.join(app.getPath("userData"), "desktop-settings.json");
const readSettings = () => {
  try { return JSON.parse(fs.readFileSync(settingsFile(), "utf8")); } catch { return {}; }
};
const writeSettings = (s) => {
  try { fs.writeFileSync(settingsFile(), JSON.stringify(s)); } catch {}
};

app.setAppUserModelId("com.superarie.matmid");
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => showWindow());

const isInside = (url) => {
  try {
    const h = new URL(url).host;
    return INSIDE_HOSTS.some((x) => h === x || h.endsWith("." + x));
  } catch { return false; }
};

// מצב עבודה: "online" = האתר עם גוגל, "local" = במחשב בלבד, undefined = עוד לא נבחר
const getMode = () => readSettings().mode;
function loadMode(mode = getMode()) {
  if (!win) return;
  if (mode === "online") win.loadURL(APP_URL);
  else if (mode === "local") win.loadFile(path.join(__dirname, "local", "index.html"));
  else win.loadFile(path.join(__dirname, "welcome.html"));
}
function setMode(mode) {
  const s = readSettings();
  s.mode = mode;
  writeSettings(s);
  setBadge(0);
  loadMode(mode);
  if (tray) tray.setContextMenu(buildTrayMenu());
}

function showWindow(link) {
  if (!win) return;
  if (link && getMode() === "online") win.loadURL(new URL(link, APP_URL).toString());
  win.show();
  if (win.isMinimized()) win.restore();
  win.focus();
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 420,
    minHeight: 500,
    show: false,
    title: "מתמיד - לוח הספקים",
    icon: asset("icon.png"),
    autoHideMenuBar: true,
    backgroundColor: "#f7f4ee",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      // הבדיקות של ההתראות ממשיכות לרוץ גם כשהחלון מוסתר
      backgroundThrottling: false,
    },
  });

  // דפדפן רגיל, כדי שההתחברות עם גוגל לא תיחסם
  const ua = win.webContents.getUserAgent().replace(/\s?Electron\/\S+/i, "").replace(/\s?matmid-desktop\/\S+/i, "");
  win.webContents.setUserAgent(ua);

  loadMode();
  win.once("ready-to-show", () => { if (!STARTED_HIDDEN || !getMode()) win.show(); });

  // אין אינטרנט / האתר חסום ואין עותק שמור: דף שמנסה שוב לבד או עובר למצב מקומי
  win.webContents.on("did-fail-load", (_e, code, _desc, url, isMain) => {
    if (!isMain || code === -3 || String(url).startsWith("file:")) return; // -3 = ניווט שבוטל
    win.loadFile(path.join(__dirname, "offline.html"), { query: { target: url || APP_URL } });
  });

  // קישורים חיצוניים נפתחים בדפדפן הרגיל
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isInside(url)) return { action: "allow" };
    shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (url.startsWith("file:") || isInside(url)) return;
    e.preventDefault();
    shell.openExternal(url);
  });

  // סגירה = מזעור ליד השעון
  win.on("close", (e) => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
    const s = readSettings();
    if (!s.trayHintShown) {
      s.trayHintShown = true;
      writeSettings(s);
      new Notification({
        title: "מתמיד ממשיך לעבוד ברקע",
        body: "התוכנה נמצאת ליד השעון ותמשיך לשלוח התראות. ליציאה: קליק ימני על האייקון ← יציאה.",
        icon: asset("icon.png"),
      }).show();
    }
  });
}

function openAtLogin() {
  return app.getLoginItemSettings({ args: ["--hidden"] }).openAtLogin;
}
function setOpenAtLogin(on) {
  app.setLoginItemSettings({ openAtLogin: on, args: ["--hidden"] });
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: "פתח את מתמיד", click: () => showWindow() },
    { label: unread ? `התראות שלא נקראו: ${unread}` : "אין התראות חדשות", enabled: false },
    { type: "separator" },
    { label: "מצב מקוון (התחברות עם גוגל)", type: "radio", checked: getMode() === "online", click: () => { setMode("online"); showWindow(); } },
    { label: "מצב מקומי (בלי חשבון, אופליין)", type: "radio", checked: getMode() === "local", click: () => { setMode("local"); showWindow(); } },
    { type: "separator" },
    { label: "הפעל עם הדלקת המחשב", type: "checkbox", checked: openAtLogin(), click: (i) => setOpenAtLogin(i.checked) },
    { type: "separator" },
    { label: "יציאה", click: () => { quitting = true; app.quit(); } },
  ]);
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(asset("tray.png")).resize({ width: 16, height: 16 }));
  tray.setToolTip("מתמיד - לוח הספקים");
  tray.setContextMenu(buildTrayMenu());
  tray.on("click", () => showWindow());
}

function setBadge(n) {
  unread = Math.max(0, Number(n) || 0);
  if (win) {
    if (unread) {
      const img = nativeImage.createFromPath(asset("badges", unread > 9 ? "more.png" : `${unread}.png`));
      win.setOverlayIcon(img, `${unread} התראות שלא נקראו`);
    } else {
      win.setOverlayIcon(null, "");
    }
  }
  if (tray) {
    tray.setToolTip(unread ? `מתמיד - ${unread} התראות שלא נקראו` : "מתמיד - לוח הספקים");
    tray.setContextMenu(buildTrayMenu());
  }
}

ipcMain.on("matmid:notify", (_e, { title, body, link } = {}) => {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: String(title || "מתמיד"), body: String(body || ""), icon: asset("icon.png") });
  n.on("click", () => showWindow(link));
  n.show();
});
ipcMain.on("matmid:badge", (_e, n) => setBadge(n));
ipcMain.on("matmid:show", () => showWindow());
ipcMain.on("matmid:setMode", (_e, mode) => { if (["online", "local"].includes(mode)) setMode(mode); });
ipcMain.on("matmid:getMode", (e) => { e.returnValue = getMode() || null; });

app.whenReady().then(() => {
  // הרשאת התראות לאתר בלי לשאול
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
    cb(["notifications", "clipboard-sanitized-write", "fullscreen"].includes(permission) && isInside(wc.getURL() || APP_URL));
  });

  // בהפעלה הראשונה: להפעיל עם ווינדוס
  const s = readSettings();
  if (!s.firstRunDone) {
    s.firstRunDone = true;
    writeSettings(s);
    setOpenAtLogin(true);
  }

  createWindow();
  createTray();
});

app.on("before-quit", () => { quitting = true; });
app.on("window-all-closed", (e) => e.preventDefault());
