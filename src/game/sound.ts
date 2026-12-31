type Kind = "tap" | "buy" | "build" | "fuse" | "mission" | "rebirth" | "ui";

import { LEGACY_STORAGE } from "./legacyMigration";

const KEY = "tavren-forge-audio";
let ctx: AudioContext | null = null;
let musicOn = false;
let musicNodes: { stop: () => void } | null = null;
const settings = load();

function load() {
  try {
    let raw = localStorage.getItem(KEY);
    if (!raw) {
      const legacy = localStorage.getItem(LEGACY_STORAGE.audioKey);
      if (legacy) {
        raw = legacy;
        try { localStorage.setItem(KEY, legacy); } catch { /* ignore */ }
      }
    }
    if (raw) return { sfx: 0.7, music: 0.35, ...JSON.parse(raw) };
  } catch { /* ignore storage read error */ }
  return { sfx: 0.7, music: 0.35 };
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore storage write error */ }
}

function audio() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0) {
  const ac = audio();
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * settings.sfx), t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function unlockAudio() {
  audio();
  if (settings.music > 0) startMusic();
}

export function getAudioSettings() {
  return { ...settings };
}

export function setSfxVolume(v: number) {
  settings.sfx = Math.max(0, Math.min(1, v));
  save();
}

export function setMusicVolume(v: number) {
  settings.music = Math.max(0, Math.min(1, v));
  save();
  if (settings.music <= 0) stopMusic();
  else startMusic();
}

export function playSfx(kind: Kind) {
  if (settings.sfx <= 0) return;
  try {
    if (kind === "tap") tone(880, 0.08, "square", 0.08);
    else if (kind === "buy") { tone(660, 0.1, "triangle", 0.12); tone(990, 0.14, "triangle", 0.1, 0.08); }
    else if (kind === "build") { tone(523, 0.16, "sine", 0.12); tone(784, 0.22, "sine", 0.1, 0.1); }
    else if (kind === "fuse") { tone(392, 0.12, "sawtooth", 0.06); tone(523, 0.12, "sawtooth", 0.06, 0.1); tone(659, 0.2, "sawtooth", 0.07, 0.2); }
    else if (kind === "mission") { tone(440, 0.12, "triangle", 0.1); tone(554, 0.18, "triangle", 0.1, 0.1); }
    else if (kind === "rebirth") { tone(262, 0.18, "square", 0.06); tone(330, 0.18, "square", 0.06, 0.16); tone(392, 0.18, "square", 0.06, 0.32); tone(523, 0.32, "square", 0.08, 0.48); }
    else tone(520, 0.06, "sine", 0.06);
  } catch { /* ignore audio playback error */ }
}

export function startMusic() {
  if (musicOn || settings.music <= 0) return;
  try {
    const ac = audio();
    musicOn = true;
    const master = ac.createGain();
    master.gain.value = settings.music * 0.18;
    master.connect(ac.destination);
    const notes = [196, 247, 294, 330, 392, 330, 294, 247];
    let i = 0;
    const timers: number[] = [];
    const play = () => {
      if (!musicOn) return;
      master.gain.value = settings.music * 0.18;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sine";
      osc.frequency.value = notes[i % notes.length];
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.4, ac.currentTime + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 1.4);
      osc.connect(g);
      g.connect(master);
      osc.start();
      osc.stop(ac.currentTime + 1.5);
      i += 1;
      timers.push(window.setTimeout(play, 900));
    };
    play();
    musicNodes = { stop: () => timers.forEach((id) => window.clearTimeout(id)) };
  } catch {
    musicOn = false;
  }
}

export function stopMusic() {
  musicOn = false;
  musicNodes?.stop();
  musicNodes = null;
}
