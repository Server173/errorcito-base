import "dotenv/config";

function parseList(raw) {
  return String(raw || "")
    .split(",")
    .map((v) => v.replace(/\D/g, "").trim())
    .filter(Boolean);
}

function parseNonNegativeInt(raw, fallback) {
  const n = Number.parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export const config = Object.freeze({
  botName: (process.env.BOT_NAME || "Errorcito Base").trim(),
  prefix: (process.env.PREFIX || ".").trim() || ".",
  ownerNumbers: parseList(process.env.OWNER_NUMBERS),
  authMethod: (process.env.AUTH_METHOD || "qr").trim().toLowerCase() === "pairing" ? "pairing" : "qr",
  pairingNumber: String(process.env.PAIRING_NUMBER || "").replace(/\D/g, ""),
  sessionDir: (process.env.SESSION_DIR || "./session").trim(),
  logLevel: (process.env.LOG_LEVEL || "warn").trim(),
  commandCooldownMs: parseNonNegativeInt(process.env.COMMAND_COOLDOWN_MS, 3000),
});
