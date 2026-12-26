import { jidNormalizedUser } from "@whiskeysockets/baileys";
import { config } from "../config.js";

export function isGroupJid(jid) {
  return typeof jid === "string" && jid.endsWith("@g.us");
}

export function extractDigits(jid) {
  if (!jid || typeof jid !== "string") return "";
  const normalized = jidNormalizedUser(jid);
  return normalized.split("@")[0].replace(/\D/g, "");
}

export function isOwner(senderJid, altSenderJid = "") {
  if (!config.ownerNumbers.length) return false;
  const candidates = [extractDigits(senderJid), extractDigits(altSenderJid)].filter(Boolean);
  return candidates.some((num) => config.ownerNumbers.includes(num));
}

export function getSenderJid(msg) {
  const remoteJid = msg?.key?.remoteJid || "";
  if (isGroupJid(remoteJid)) {
    return msg?.key?.participant || msg?.participant || "";
  }
  return remoteJid;
}

export function getAltSenderJid(msg) {
  return msg?.key?.participantAlt || msg?.key?.remoteJidAlt || "";
}

const GROUP_META_TTL_MS = 5 * 60 * 1000;
const GROUP_META_TIMEOUT_MS = 10000;
const groupMetaCache = new Map();

export function invalidateGroupMetadata(groupJid) {
  if (groupJid) groupMetaCache.delete(groupJid);
}

export async function getCachedGroupMetadata(socket, groupJid) {
  if (!isGroupJid(groupJid)) return null;
  const now = Date.now();
  const cached = groupMetaCache.get(groupJid);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  let timer;
  try {
    const metadata = await Promise.race([
      socket.groupMetadata(groupJid),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("groupMetadata timeout")), GROUP_META_TIMEOUT_MS);
      }),
    ]);
    if (metadata) {
      groupMetaCache.set(groupJid, { data: metadata, expiresAt: Date.now() + GROUP_META_TTL_MS });
    }
    return metadata;
  } catch (err) {
    if (cached?.data) return cached.data;
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function getGroupPermissions(socket, groupJid, senderJid, altSenderJid = "") {
  if (!isGroupJid(groupJid)) {
    return { metadata: null, isSenderAdmin: false, isBotAdmin: false };
  }

  const metadata = await getCachedGroupMetadata(socket, groupJid);
  const participants = Array.isArray(metadata?.participants) ? metadata.participants : [];

  const senderCandidates = new Set(
    [senderJid, altSenderJid]
      .filter(Boolean)
      .flatMap((j) => [jidNormalizedUser(j), extractDigits(j)])
      .filter(Boolean),
  );

  const botCandidates = new Set(
    [socket.user?.id, socket.user?.lid]
      .filter(Boolean)
      .flatMap((j) => [jidNormalizedUser(j), extractDigits(j)])
      .filter(Boolean),
  );

  let isSenderAdmin = false;
  let isBotAdmin = false;

  for (const p of participants) {
    const admin = p.admin === "admin" || p.admin === "superadmin";
    if (!admin) continue;

    const pIds = [p.id, p.phoneNumber, p.lid]
      .filter(Boolean)
      .flatMap((j) => [jidNormalizedUser(j), extractDigits(j)])
      .filter(Boolean);

    if (pIds.some((id) => senderCandidates.has(id))) isSenderAdmin = true;
    if (pIds.some((id) => botCandidates.has(id))) isBotAdmin = true;
  }

  return { metadata, isSenderAdmin, isBotAdmin };
}
