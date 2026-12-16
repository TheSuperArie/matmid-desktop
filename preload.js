// גשר בין האתר לתוכנה: האתר מזהה שהוא רץ בתוך התוכנה דרך window.matmidDesktop
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("matmidDesktop", {
  isDesktop: true,
  version: "1.0.0",
  notify: (n) => ipcRenderer.send("matmid:notify", { title: n?.title, body: n?.body, link: n?.link }),
  setBadge: (count) => ipcRenderer.send("matmid:badge", count),
  show: () => ipcRenderer.send("matmid:show"),
  setMode: (mode) => ipcRenderer.send("matmid:setMode", mode),
  getMode: () => ipcRenderer.sendSync("matmid:getMode"),
});
