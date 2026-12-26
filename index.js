import path from "node:path";
import { fileURLToPath } from "node:url";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestWaWebVersion,
  makeCacheableSignalKeyStore,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";

import { config } from "./config.js";
import { createCooldownLimiter } from "./lib/cooldown.js";
import { baileysLogger, log } from "./lib/logger.js";
import { loadCommands } from "./lib/loader.js";
import {
  getAltSenderJid,
  getCachedGroupMetadata,
  getGroupPermissions,
  getSenderJid,
  invalidateGroupMetadata,
  isGroupJid,
  isOwner,
} from "./lib/permissions.js";
import { getGroupSettings } from "./lib/storage.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const COMMANDS_DIR = path.join(__dirname, "commands");
const FALLBACK_WA_VERSION = [2, 3000, 1034074495];
const WA_INVITE_REGEX = /(?:https?:\/\/)?chat\.whatsapp\.com\/[A-Za-z0-9]{10,}/i;

let activeSocket = null;
let reconnectAttempt = 0;
let reconnectTimer = null;
let shuttingDown = false;
let pairingRequested = false;
const cooldownLimiter = createCooldownLimiter(config.commandCooldownMs);

function unwrapMessage(message) {
  let current = message;
  while (current) {
    if (current.ephemeralMessage?.message) {
      current = current.ephemeralMessage.message;
    } else if (current.viewOnceMessage?.message) {
      current = current.viewOnceMessage.message;
    } else if (current.viewOnceMessageV2?.message) {
      current = current.viewOnceMessageV2.message;
    } else if (current.viewOnceMessageV2Extension?.message) {
      current = current.viewOnceMessageV2Extension.message;
    } else {
      break;
    }
  }
  return current || {};
}

function extractText(msg) {
  const m = unwrapMessage(msg?.message);
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    ""
  ).trim();
}

async function resolveWaVersion() {
  try {
    const res = await fetchLatestWaWebVersion();
    const version = Array.isArray(res?.version) ? res.version : res;
    return Array.isArray(version) ? version : FALLBACK_WA_VERSION;
  } catch {
    return FALLBACK_WA_VERSION;
  }
}

async function startBot(registry) {
  const version = await resolveWaVersion();
  const { state, saveCreds } = await useMultiFileAuthState(config.sessionDir);

  const socket = makeWASocket({
    version,
    logger: baileysLogger,
    printQRInTerminal: false,
    browser: Browsers.macOS("Chrome"),
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, baileysLogger),
    },
    syncFullHistory: false,
    generateHighQualityLinkPreview: false,
    markOnlineOnConnect: true,
    keepAliveIntervalMs: 25000,
    connectTimeoutMs: 30000,
    defaultQueryTimeoutMs: 25000,
    cachedGroupMetadata: async (jid) => getCachedGroupMetadata(socket, jid).catch(() => undefined),
  });

  activeSocket = socket;
  socket.ev.on("creds.update", saveCreds);

  // Vinculación por código de 8 dígitos si AUTH_METHOD=pairing
  if (
    config.authMethod === "pairing" &&
    !state.creds.registered &&
    config.pairingNumber &&
    !pairingRequested
  ) {
    pairingRequested = true;
    setTimeout(async () => {
      try {
        const code = await socket.requestPairingCode(config.pairingNumber);
        log.info(`Código de vinculación (Pairing Code): ${code}`);
      } catch (err) {
        pairingRequested = false;
        log.error("No se pudo generar Pairing Code:", err.message);
      }
    }, 3000);
  }

  socket.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && config.authMethod === "qr") {
      log.info("Escanea este código QR desde WhatsApp → Dispositivos vinculados:");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      reconnectAttempt = 0;
      pairingRequested = false;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      log.info(`✅ ${config.botName} conectado y listo (${registry.list.length} comandos).`);
      return;
    }

    if (connection === "close") {
      if (shuttingDown) return;

      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      const replaced = statusCode === DisconnectReason.connectionReplaced;

      if (loggedOut) {
        log.error(
          `Sesión cerrada por WhatsApp (loggedOut). Borra la carpeta "${config.sessionDir}" y vuelve a vincular.`,
        );
        return;
      }

      if (replaced) {
        log.error(
          "Sesión reemplazada por otra instancia activa (código 440). Deteniendo reconexión para evitar conflicto.",
        );
        return;
      }

      if (reconnectTimer) return;
      reconnectAttempt += 1;
      const delayMs = Math.min(30000, 2000 * reconnectAttempt);
      log.warn(`Conexión cerrada (código ${statusCode ?? "desconocido"}). Reintentando en ${delayMs / 1000}s...`);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (!shuttingDown) startBot(registry);
      }, delayMs);
    }
  });

  // Bienvenida simple de texto en grupos donde esté activada
  socket.ev.on("group-participants.update", async (ev) => {
    try {
      if (ev.id) invalidateGroupMetadata(ev.id);
      if (ev.action !== "add" || !ev.id || !Array.isArray(ev.participants)) return;
      const settings = getGroupSettings(ev.id);
      if (!settings.welcome) return;

      const meta = await getCachedGroupMetadata(socket, ev.id).catch(() => null);
      const groupName = meta?.subject || "el grupo";
      const jids = ev.participants
        .map((p) => (typeof p === "string" ? p : p?.id))
        .filter(Boolean);
      if (!jids.length) return;

      const tags = jids.map((j) => `@${j.split("@")[0]}`).join(", ");
      await socket.sendMessage(ev.id, {
        text: `👋 ¡Bienvenido(a) ${tags} a *${groupName}*!\nUsa \`${config.prefix}menu\` para ver los comandos.`,
        mentions: jids,
      });
    } catch (err) {
      log.warn("Error en bienvenida:", err.message);
    }
  });

  // Router principal de mensajes y comandos
  socket.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      try {
        if (!msg?.message || msg.key?.fromMe) continue;
        const remoteJid = msg.key?.remoteJid || "";
        if (!remoteJid || remoteJid === "status@broadcast") continue;

        const receivedAt = Date.now();
        const text = extractText(msg);
        if (!text) continue;

        const inGroup = isGroupJid(remoteJid);
        const senderJid = getSenderJid(msg);
        const altSenderJid = getAltSenderJid(msg);
        const senderIsOwner = isOwner(senderJid, altSenderJid);

        // Protección Antilink básica en grupos
        if (inGroup && WA_INVITE_REGEX.test(text)) {
          const settings = getGroupSettings(remoteJid);
          if (settings.antilink && !senderIsOwner) {
            const perms = await getGroupPermissions(socket, remoteJid, senderJid, altSenderJid).catch(
              () => ({ isSenderAdmin: false, isBotAdmin: false }),
            );
            if (!perms.isSenderAdmin && perms.isBotAdmin) {
              await socket.sendMessage(remoteJid, { delete: msg.key }).catch(() => {});
              await socket.sendMessage(remoteJid, {
                text: `🛡️ @${senderJid.split("@")[0]}, los enlaces de invitación de WhatsApp están bloqueados en este grupo.`,
                mentions: [senderJid],
              });
              continue;
            }
          }
        }

        if (!text.startsWith(config.prefix)) continue;

        const withoutPrefix = text.slice(config.prefix.length).trim();
        if (!withoutPrefix) continue;

        const [rawCommand, ...args] = withoutPrefix.split(/\s+/);
        const commandName = rawCommand.toLowerCase();
        const cmd = registry.byTrigger.get(commandName);
        if (!cmd) continue;

        const reply = (body) =>
          socket.sendMessage(remoteJid, { text: String(body) }, { quoted: msg });

        if (!senderIsOwner) {
          const cd = cooldownLimiter.check(senderJid || remoteJid, cmd.name, Date.now(), cmd.cooldownMs ?? config.commandCooldownMs);
          if (!cd.allowed) {
            if (cd.shouldNotify) {
              const secs = Math.max(1, Math.ceil(cd.remainingMs / 1000));
              await reply(`⏳ Espera *${secs}s* antes de volver a usar \`${config.prefix}${cmd.name}\`.`);
            }
            continue;
          }
        }

        if (cmd.groupOnly && !inGroup) {
          await reply("Este comando solo funciona dentro de grupos.");
          continue;
        }

        if (cmd.ownerOnly && !senderIsOwner) {
          await reply("Solo los propietarios configurados en `OWNER_NUMBERS` pueden usar este comando.");
          continue;
        }

        let groupMeta = null;
        let isSenderAdmin = false;
        let isBotAdmin = false;

        if (inGroup && (cmd.adminOnly || cmd.groupOnly)) {
          const perms = await getGroupPermissions(socket, remoteJid, senderJid, altSenderJid);
          groupMeta = perms.metadata;
          isSenderAdmin = perms.isSenderAdmin;
          isBotAdmin = perms.isBotAdmin;
        }

        if (cmd.adminOnly && !isSenderAdmin && !senderIsOwner) {
          await reply("Necesitas ser administrador del grupo para usar este comando.");
          continue;
        }

        await cmd.execute({
          socket,
          msg,
          args,
          text,
          commandName,
          reply,
          config,
          commands: registry.list,
          receivedAt,
          groupJid: inGroup ? remoteJid : null,
          groupMeta,
          senderJid,
          isSenderOwner: senderIsOwner,
          isSenderAdmin,
          isBotAdmin,
        });
      } catch (err) {
        log.error("Error procesando mensaje:", err.message);
      }
    }
  });
}

async function main() {
  const registry = await loadCommands(COMMANDS_DIR);
  log.info(`Iniciando ${config.botName} con ${registry.list.length} comandos cargados...`);
  await startBot(registry);
}

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  log.info(`Recibido ${signal}. Cerrando ${config.botName}...`);
  try {
    activeSocket?.end(undefined);
  } catch {
    // ignore
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

main().catch((err) => {
  log.error("Error fatal iniciando el bot:", err);
  process.exit(1);
});
