import { downloadMediaMessage } from "@whiskeysockets/baileys";
import sharp from "sharp";
import { baileysLogger } from "../../lib/logger.js";
import { unwrapMessage } from "./sticker.js";

export function findQuotedSticker(msg) {
  const unwrapped = unwrapMessage(msg?.message);
  const contextInfo = unwrapped.extendedTextMessage?.contextInfo;
  const quotedRaw = contextInfo?.quotedMessage;
  if (!quotedRaw) return null;

  const quoted = unwrapMessage(quotedRaw);
  if (!quoted.stickerMessage) return null;

  return {
    isAnimated: Boolean(quoted.stickerMessage.isAnimated),
    target: {
      key: {
        remoteJid: msg.key.remoteJid,
        id: contextInfo.stanzaId,
        participant: contextInfo.participant,
      },
      message: quoted,
    },
  };
}

export default {
  name: "toimg",
  aliases: ["img", "aimg"],
  category: "Stickers",
  description: "Convierte un sticker citado en imagen PNG.",
  async execute({ socket, msg, reply, config }) {
    const found = findQuotedSticker(msg);
    if (!found) {
      await reply(`Responde a un *sticker* con \`${config.prefix}toimg\` para convertirlo a imagen.`);
      return;
    }

    const buffer = await downloadMediaMessage(
      found.target,
      "buffer",
      {},
      {
        logger: baileysLogger,
        reuploadRequest: socket.updateMediaMessage,
      },
    );

    const pngBuffer = await sharp(buffer, { page: 0 }).png().toBuffer();

    await socket.sendMessage(
      msg.key.remoteJid,
      {
        image: pngBuffer,
        caption: found.isAnimated ? "🖼️ Primer fotograma del sticker animado." : "🖼️ Sticker convertido a imagen.",
      },
      { quoted: msg },
    );
  },
};
