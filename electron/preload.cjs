const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("botSave", {
  load: () => ipcRenderer.invoke("load-save"),
  save: (data) => ipcRenderer.send("save-now", data),
  loadBackup: () => ipcRenderer.invoke("load-backup"),
  saveBackup: (data) => ipcRenderer.send("save-backup", data),
  path: () => ipcRenderer.invoke("save-path"),
});

console.log("[save] preload loaded");
