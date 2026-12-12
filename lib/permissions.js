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

export async function getGroupPermissions(socket, groupJid, senderJid, altSenderJid = "") {
  if (!isGroupJid(groupJid)) {
    return { metadata: null, isSenderAdmin: false, isBotAdmin: false };
  }

  const metadata = await socket.groupMetadata(groupJid);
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
