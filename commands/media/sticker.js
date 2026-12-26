import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { downloadMediaMessage } from "@whiskeysockets/baileys";
import sharp from "sharp";
import { baileysLogger } from "../../lib/logger.js";

const execFileAsync = promisify(execFile);
const MAX_STICKER_BYTES = 965 * 1024; // Límite seguro por debajo de 1 MB de WhatsApp

export function unwrapMessage(message) {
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

export function findStickerSource(msg) {
  const unwrapped = unwrapMessage(msg?.message);
  if (unwrapped.imageMessage) {
    return { kind: "image", target: { key: msg.key, message: unwrapped } };
  }
  if (unwrapped.videoMessage) {
    return { kind: "video", target: { key: msg.key, message: unwrapped } };
  }

  const contextInfo =
    unwrapped.extendedTextMessage?.contextInfo ||
    unwrapped.imageMessage?.contextInfo ||
    unwrapped.videoMessage?.contextInfo;
  const quotedRaw = contextInfo?.quotedMessage;
  if (quotedRaw) {
    const quoted = unwrapMessage(quotedRaw);
    const quotedKey = {
      remoteJid: msg.key.remoteJid,
      id: contextInfo.stanzaId,
      participant: contextInfo.participant,
    };
    if (quoted.imageMessage) {
      return { kind: "image", target: { key: quotedKey, message: quoted } };
    }
    if (quoted.videoMessage) {
      return { kind: "video", target: { key: quotedKey, message: quoted } };
    }
  }
  return null;
}

export async function imageBufferToWebpSticker(buffer) {
  for (const quality of [82, 68, 52]) {
    const webp = await sharp(buffer)
      .rotate()
      .resize(512, 512, {
        fit: "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .webp({ quality })
      .toBuffer();
    if (webp.length <= MAX_STICKER_BYTES) return webp;
  }
  return sharp(buffer)
    .rotate()
    .resize(384, 384, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .webp({ quality: 45 })
    .toBuffer();
}

async function videoBufferToAnimatedWebp(buffer) {
  const id = crypto.randomBytes(6).toString("hex");
  const inputPath = path.join(os.tmpdir(), `eb_stk_in_${id}.mp4`);
  const outputPath = path.join(os.tmpdir(), `eb_stk_out_${id}.webp`);

  const presets = [
    { size: 512, fps: 12, quality: 55, duration: 7 },
    { size: 384, fps: 10, quality: 42, duration: 6 },
    { size: 320, fps: 8, quality: 32, duration: 5 },
  ];

  try {
    await fs.writeFile(inputPath, buffer);
    let lastWebp = null;

    for (const p of presets) {
      const vf = `fps=${p.fps},scale=${p.size}:${p.size}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${p.size}:${p.size}:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba`;
      try {
        await execFileAsync(
          "ffmpeg",
          [
            "-y",
            "-i",
            inputPath,
            "-t",
            String(p.duration),
            "-vf",
            vf,
            "-vcodec",
            "libwebp",
            "-lossless",
            "0",
            "-compression_level",
            "4",
            "-q:v",
            String(p.quality),
            "-loop",
            "0",
            "-preset",
            "default",
            "-an",
            "-vsync",
            "0",
            outputPath,
          ],
          { timeout: 30000 },
        );
      } catch (err) {
        if (err?.code === "ENOENT") {
          throw new Error("Para stickers animados necesitas tener instalado `ffmpeg` en el servidor.");
        }
        throw err;
      }

      lastWebp = await fs.readFile(outputPath);
      if (lastWebp.length <= MAX_STICKER_BYTES) {
        return lastWebp;
      }
    }

    throw new Error("El video/GIF es demasiado pesado para un sticker animado (< 965 KB). Intenta con uno más corto.");
  } finally {
    await fs.unlink(inputPath).catch(() => {});
    await fs.unlink(outputPath).catch(() => {});
  }
}

export default {
  name: "s",
  aliases: ["sticker", "st"],
  category: "Stickers",
  description: "Convierte una foto, video o GIF corto (directo o citado) en sticker WebP.",
  async execute({ socket, msg, reply, config }) {
    const source = findStickerSource(msg);
    if (!source) {
      await reply(
        `Envía o responde a una *imagen, GIF o video corto* con \`${config.prefix}s\` para crear un sticker.`,
      );
      return;
    }

    const buffer = await downloadMediaMessage(
      source.target,
      "buffer",
      {},
      {
        logger: baileysLogger,
        reuploadRequest: socket.updateMediaMessage,
      },
    );

    const webpBuffer =
      source.kind === "video"
        ? await videoBufferToAnimatedWebp(buffer)
        : await imageBufferToWebpSticker(buffer);

    await socket.sendMessage(
      msg.key.remoteJid,
      { sticker: webpBuffer },
      { quoted: msg },
    );
  },
};
