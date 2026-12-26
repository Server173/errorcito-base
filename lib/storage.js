import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.resolve("./data");
const GROUPS_FILE = path.join(DATA_DIR, "groups.json");

const DEFAULT_GROUP_SETTINGS = Object.freeze({
  welcome: false,
  antilink: false,
});

let cache = null;

function ensureLoaded() {
  if (cache !== null) return cache;
  try {
    if (fs.existsSync(GROUPS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(GROUPS_FILE, "utf8"));
      cache = parsed && typeof parsed === "object" ? parsed : {};
    } else {
      cache = {};
    }
  } catch {
    cache = {};
  }
  return cache;
}

function persist() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const uniqueSuffix = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const tmpFile = `${GROUPS_FILE}.${uniqueSuffix}.tmp`;
  try {
    fs.writeFileSync(tmpFile, JSON.stringify(ensureLoaded(), null, 2), "utf8");
    fs.renameSync(tmpFile, GROUPS_FILE);
  } catch (err) {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {}
    throw err;
  }
}

export function getGroupSettings(groupJid) {
  const store = ensureLoaded();
  return {
    ...DEFAULT_GROUP_SETTINGS,
    ...(store[groupJid] || {}),
  };
}

export function updateGroupSettings(groupJid, patch) {
  const store = ensureLoaded();
  store[groupJid] = {
    ...DEFAULT_GROUP_SETTINGS,
    ...(store[groupJid] || {}),
    ...patch,
  };
  persist();
  return store[groupJid];
}
