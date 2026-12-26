import { downloadMediaMessage } from "@whiskeysockets/baileys";
import sharp from "sharp";
import { baileysLogger } from "../../lib/logger.js";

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

function findImageMessage(msg) {
  const unwrapped = unwrapMessage(msg?.message);
  if (unwrapped.imageMessage) {
    return { key: msg.key, message: unwrapped };
  }

  const contextInfo =
    unwrapped.extendedTextMessage?.contextInfo ||
    unwrapped.imageMessage?.contextInfo;
  const quotedRaw = contextInfo?.quotedMessage;
  if (quotedRaw) {
    const quoted = unwrapMessage(quotedRaw);
    if (quoted.imageMessage) {
      return {
        key: {
          remoteJid: msg.key.remoteJid,
          id: contextInfo.stanzaId,
          participant: contextInfo.participant,
        },
        message: quoted,
      };
    }
  }
  return null;
}

export default {
  name: "s",
  aliases: ["sticker", "st"],
  category: "Stickers",
  description: "Convierte una imagen (o foto citada) en sticker WebP.",
  async execute({ socket, msg, reply, config }) {
    const targetMsg = findImageMessage(msg);
    if (!targetMsg) {
      await reply(`Envía una imagen con \`${config.prefix}s\` o responde a una foto con \`${config.prefix}s\`.`);
      return;
    }

    const buffer = await downloadMediaMessage(
      targetMsg,
      "buffer",
      {},
      {
        logger: baileysLogger,
        reuploadRequest: socket.updateMediaMessage,
      },
    );

    const webpBuffer = await sharp(buffer)
      .rotate()
      .resize(512, 512, {
        fit: "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .webp({ quality: 82 })
      .toBuffer();

    await socket.sendMessage(
      msg.key.remoteJid,
      { sticker: webpBuffer },
      { quoted: msg },
    );
  },
};
