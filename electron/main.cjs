const { app, BrowserWindow, Menu, shell, ipcMain, session } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

// One window only: two copies would overwrite each other's autosave.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let win = null;

function createWindow() {
  const preloadPath = path.resolve(__dirname, "preload.cjs");
  console.log("[save] preload exists:", fs.existsSync(preloadPath), preloadPath);
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: "Tavren Forge",
    backgroundColor: "#0a0a0b",
    icon: path.join(__dirname, "..", "build", "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      preload: preloadPath,
    },
  });

  Menu.setApplicationMenu(null);
  win.webContents.on("preload-error", (_event, preloadPath, error) => {
    console.error("[save] PRELOAD FAILED", preloadPath, error);
  });
  // v1.7.4: keep one save-pull interval per window; a reload used to add another one.
  let pullTimer = null;
  const stopPull = () => {
    if (pullTimer !== null) {
      clearInterval(pullTimer);
      pullTimer = null;
    }
  };
  win.webContents.on("did-finish-load", () => {
    const raw = readSave();
    const payload = JSON.stringify(raw || "");
    win.webContents.executeJavaScript(`window.__incomingSave = ${payload}; "ok"`).catch((err) => {
      console.error("[save] inject failed", err);
    });
    win.webContents.executeJavaScript("window.botSave ? 'bridge-ok' : 'bridge-missing'").then((status) => {
      console.log("[save] page loaded.", status);
    }).catch(() => {});
    const pull = () => {
      if (!win || win.isDestroyed()) return;
      win.webContents
        .executeJavaScript("window.__saveReady && window.__flushBotSave ? window.__flushBotSave() : ''")
        .then((data) => {
          if (data) {
            writeSave(data);
            win.setTitle("Tavren Forge · saved");
          }
        })
        .catch((err) => console.error("[save] pull failed", err));
    };
    setTimeout(pull, 1500);
    stopPull();
    pullTimer = setInterval(pull, 2000);
  });
  win.loadFile(path.join(__dirname, "..", "dist", "index.html"));

  // F11 toggles fullscreen (the menu that normally provides it is hidden).
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.key === "F11") {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });

  // The game never navigates away; send any web link to the default browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("file://")) event.preventDefault();
  });

  win.on("close", (event) => {
    if (win.__saving) return;
    event.preventDefault();
    win.__saving = true;
    // v1.7.4: the flush result and the 800 ms fallback can both call finish; run it once
    // and never touch a window that is already gone.
    let done = false;
    let timer = null;
    const finish = () => {
      if (done) return;
      done = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      stopPull();
      writeSave(latestSave);
      if (win && !win.isDestroyed()) win.destroy();
    };
    win.webContents
      .executeJavaScript("window.__flushBotSave && window.__flushBotSave()")
      .then((data) => {
        if (data) writeSave(data);
        finish();
      })
      .catch(finish);
    timer = setTimeout(finish, 800);
  });

  win.on("closed", () => {
    stopPull();
    win = null;
  });
}

app.on("second-instance", () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(() => {
  migrateLegacyElectronSave();
  for (const file of saveFiles()) {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file + ".alive", "electron can write here\n");
      console.log("[save] write test ok", file);
    } catch (err) {
      console.error("[save] write test failed", file, err);
    }
  }
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// Legacy Electron save paths checked during v1.7.0 migration (read-only fallback)
const LEGACY_ELECTRON_SAVE_DIRS = ["Droid Tycoon", "droid-tycoon"];
const LEGACY_ELECTRON_SAVE_FILE = "droid-tycoon-save.json";

function saveFiles() {
  return [path.join(app.getPath("userData"), "tavren-forge-save.json")];
}

function legacySaveFiles() {
  const out = [path.join(app.getPath("userData"), LEGACY_ELECTRON_SAVE_FILE)];
  try {
    const appData = app.getPath("appData");
    for (const dir of LEGACY_ELECTRON_SAVE_DIRS) {
      out.push(path.join(appData, dir, LEGACY_ELECTRON_SAVE_FILE));
    }
  } catch { /* ignore */ }
  return out;
}

function migrateLegacyElectronSave() {
  const target = saveFiles()[0];
  if (fs.existsSync(target)) return;
  let best = null;
  let bestWall = -1;
  let bestBak = null;
  for (const file of legacySaveFiles()) {
    try {
      if (fs.existsSync(file)) {
        const raw = fs.readFileSync(file, "utf8");
        if (isParseableSave(raw)) {
          const parsed = JSON.parse(raw);
          const wall = parsed.lastWall || 0;
          if (wall >= bestWall) {
            best = raw;
            bestWall = wall;
          }
        }
      }
      const bak = file + ".bak";
      if (!bestBak && fs.existsSync(bak)) {
        const rawBak = fs.readFileSync(bak, "utf8");
        if (isParseableSave(rawBak)) bestBak = rawBak;
      }
    } catch { /* ignore legacy read errors */ }
  }
  if (best) {
    try {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, best);
      if (bestBak) fs.writeFileSync(target + ".bak", bestBak);
      console.log("[save] migrated legacy save to", target);
    } catch (err) {
      console.error("[save] legacy migration failed", err);
    }
  }
}

function isParseableSave(raw) {
  if (typeof raw !== "string" || !raw.trim()) return false;
  try {
    const parsed = JSON.parse(raw);
    return !!(parsed && typeof parsed === "object" && !Array.isArray(parsed) && (parsed.version === 5 || typeof parsed.credits === "number"));
  } catch {
    return false;
  }
}

let latestSave = null;

function writeSave(data) {
  if (!data) return;
  const next = String(data);
  if (!isParseableSave(next)) return;
  const incoming = JSON.parse(next);
  latestSave = next;
  for (const file of saveFiles()) {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      // Copy existing valid save to .bak before overwriting.
      if (fs.existsSync(file)) {
        try {
          const prev = fs.readFileSync(file, "utf8");
          if (isParseableSave(prev)) {
            fs.writeFileSync(file + ".bak", prev);
          }
        } catch (bakErr) {
          console.error("[save] .bak copy failed", file, bakErr);
        }
      }
      fs.writeFileSync(file, next);
      console.log("[save] wrote", incoming.credits, "credits", (incoming.bots?.length || incoming.droids?.length) || 0, "bots to", file);
    } catch (err) {
      console.error("[save] write failed", file, err);
    }
  }
}

function writeBackup(data) {
  if (!data) return;
  const next = String(data);
  if (!isParseableSave(next)) return;
  for (const file of saveFiles()) {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file + ".bak", next);
    } catch (err) {
      console.error("[save] backup write failed", file, err);
    }
  }
}

function readSave() {
  let best = null;
  let bestWall = -1;
  let fallbackCorrupt = null;
  for (const file of saveFiles()) {
    try {
      if (!fs.existsSync(file)) continue;
      const raw = fs.readFileSync(file, "utf8");
      if (!raw || !raw.trim()) continue;
      try {
        const parsed = JSON.parse(raw);
        const wall = parsed.lastWall || 0;
        if (wall >= bestWall) {
          best = raw;
          bestWall = wall;
        }
        console.log("[save] found", file, "credits", parsed.credits, "bots", (parsed.bots?.length || parsed.droids?.length) || 0);
      } catch (parseErr) {
        console.error("[save] corrupted save file", file, parseErr);
        fallbackCorrupt = raw;
      }
    } catch (err) {
      console.error("[save] read failed", file, err);
    }
  }
  // Return corrupted raw string if no valid save was found so bootGame enters recovery mode instead of overwriting.
  return best || fallbackCorrupt;
}

function readBackup() {
  for (const file of saveFiles()) {
    const bak = file + ".bak";
    try {
      if (!fs.existsSync(bak)) continue;
      const raw = fs.readFileSync(bak, "utf8");
      if (isParseableSave(raw)) return raw;
    } catch (err) {
      console.error("[save] backup read failed", bak, err);
    }
  }
  return null;
}

ipcMain.handle("load-save", () => readSave());
ipcMain.handle("load-backup", () => readBackup());
ipcMain.handle("save-path", () => saveFiles()[0]);
ipcMain.on("save-now", (_event, data) => writeSave(data));
ipcMain.on("save-backup", (_event, data) => writeBackup(data));

app.on("before-quit", () => {
  writeSave(latestSave);
  try { session.defaultSession.flushStorageData(); } catch { /* ignore flush error on quit */ }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
