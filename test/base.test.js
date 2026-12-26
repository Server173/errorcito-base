import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createCooldownLimiter } from "../lib/cooldown.js";
import menuCmd from "../commands/core/menu.js";
import pingCmd from "../commands/core/ping.js";
import infoCmd from "../commands/core/info.js";
import linkCmd from "../commands/admin/link.js";
import lockCmd from "../commands/admin/group-lock.js";

const hasDeps = fs.existsSync(path.resolve("node_modules/@whiskeysockets/baileys"));

test("createCooldownLimiter bloquea flood, notifica una vez y expira correctamente", () => {
  const limiter = createCooldownLimiter(3000);
  const t0 = 100000;

  assert.deepEqual(limiter.check("u1", "menu", t0), { allowed: true, remainingMs: 0, shouldNotify: false });

  const second = limiter.check("u1", "menu", t0 + 500);
  assert.equal(second.allowed, false);
  assert.equal(second.shouldNotify, true);
  assert.equal(second.remainingMs, 2500);

  const third = limiter.check("u1", "menu", t0 + 1000);
  assert.equal(third.allowed, false);
  assert.equal(third.shouldNotify, false);

  // Otro comando del mismo usuario sí pasa
  assert.equal(limiter.check("u1", "ping", t0 + 1000).allowed, true);

  // Tras expirar vuelve a permitirse
  assert.equal(limiter.check("u1", "menu", t0 + 3001).allowed, true);

  // Cooldown 0 desactiva el bloqueo
  assert.equal(limiter.check("u2", "menu", t0, 0).allowed, true);
  assert.equal(limiter.check("u2", "menu", t0 + 1, 0).allowed, true);
});

test("storage.js persiste y lee ajustes por grupo de forma atómica", async () => {
  const prevCwd = process.cwd();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "eb-storage-test-"));
  try {
    process.chdir(tmpDir);
    const storageUrl = new URL(`../lib/storage.js?t=${Date.now()}`, import.meta.url);
    const { getGroupSettings, updateGroupSettings } = await import(storageUrl.href);

    const gid = "120363000000001@g.us";
    assert.deepEqual(getGroupSettings(gid), { welcome: false, antilink: false });

    updateGroupSettings(gid, { welcome: true });
    assert.deepEqual(getGroupSettings(gid), { welcome: true, antilink: false });

    updateGroupSettings(gid, { antilink: true });
    assert.deepEqual(getGroupSettings(gid), { welcome: true, antilink: true });

    const persisted = JSON.parse(fs.readFileSync(path.join(tmpDir, "data", "groups.json"), "utf8"));
    assert.deepEqual(persisted[gid], { welcome: true, antilink: true });
  } finally {
    process.chdir(prevCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("comandos core (menu, ping, info) responden con formato válido", async () => {
  const replies = [];
  const reply = async (txt) => replies.push(txt);
  const cfg = { botName: "Errorcito Test", prefix: "." };
  const commands = [
    { name: "menu", category: "Principal", description: "Lista", usage: "", ownerOnly: false, adminOnly: false },
    { name: "kick", category: "Administración", description: "Expulsa", usage: "@u", ownerOnly: false, adminOnly: true },
  ];

  await menuCmd.execute({ reply, config: cfg, commands });
  assert.match(replies.at(-1), /Errorcito Test/);
  assert.match(replies.at(-1), /\.kick @u/);

  await pingCmd.execute({ reply, receivedAt: Date.now() - 12 });
  assert.match(replies.at(-1), /Pong!/);

  await infoCmd.execute({ reply, config: cfg, commands });
  assert.match(replies.at(-1), /Comandos activos: \*2\*/);
});

test("comandos admin (.link y .chat abrir/cerrar) respetan permisos del bot", async () => {
  const replies = [];
  const reply = async (txt) => replies.push(txt);
  const settingsCalls = [];
  const socket = {
    groupInviteCode: async () => "TESTCODE123",
    groupSettingUpdate: async (jid, setting) => settingsCalls.push({ jid, setting }),
  };

  await linkCmd.execute({ socket, reply, groupJid: "1@g.us", groupMeta: { subject: "Mi Grupo" }, isBotAdmin: false });
  assert.match(replies.at(-1), /Necesito ser \*administrador\*/);

  await linkCmd.execute({ socket, reply, groupJid: "1@g.us", groupMeta: { subject: "Mi Grupo" }, isBotAdmin: true });
  assert.match(replies.at(-1), /https:\/\/chat\.whatsapp\.com\/TESTCODE123/);

  await lockCmd.execute({ socket, reply, args: [], commandName: "cerrar", groupJid: "1@g.us", isBotAdmin: true, config: { prefix: "." } });
  assert.deepEqual(settingsCalls.at(-1), { jid: "1@g.us", setting: "announcement" });

  await lockCmd.execute({ socket, reply, args: ["abrir"], commandName: "chat", groupJid: "1@g.us", isBotAdmin: true, config: { prefix: "." } });
  assert.deepEqual(settingsCalls.at(-1), { jid: "1@g.us", setting: "not_announcement" });
});

test("loader, permissions LID y sticker unwrap funcionan con dependencias instaladas", { skip: !hasDeps }, async () => {
  const { loadCommands } = await import("../lib/loader.js");
  const { getCachedGroupMetadata, invalidateGroupMetadata, resolveTargetParticipant } = await import("../lib/permissions.js");
  const { findStickerSource, imageBufferToWebpSticker } = await import("../commands/media/sticker.js");
  const { default: sharp } = await import("sharp");

  const registry = await loadCommands(path.resolve("commands"));
  assert.ok(registry.list.length >= 14, `Esperados >=14 comandos, encontrados ${registry.list.length}`);
  assert.ok(registry.byTrigger.has("menu"));
  assert.ok(registry.byTrigger.has("s"));
  assert.ok(registry.byTrigger.has("toimg"));
  assert.ok(registry.byTrigger.has("kick"));
  assert.ok(registry.byTrigger.has("promote"));
  assert.ok(registry.byTrigger.has("demote"));
  assert.ok(registry.byTrigger.has("link"));
  assert.ok(registry.byTrigger.has("cerrar"));
  assert.ok(registry.byTrigger.has("abrir"));

  // Caché de groupMetadata
  let calls = 0;
  const fakeSocket = {
    groupMetadata: async (jid) => {
      calls += 1;
      return {
        id: jid,
        subject: "Test",
        participants: [{ id: "111@lid", phoneNumber: "51999999999@s.whatsapp.net", admin: "admin" }],
      };
    },
  };
  await getCachedGroupMetadata(fakeSocket, "999@g.us");
  const meta2 = await getCachedGroupMetadata(fakeSocket, "999@g.us");
  assert.equal(calls, 1);
  invalidateGroupMetadata("999@g.us");
  await getCachedGroupMetadata(fakeSocket, "999@g.us");
  assert.equal(calls, 2);

  // Resolución LID + ephemeral
  const target = resolveTargetParticipant(
    { message: { ephemeralMessage: { message: { extendedTextMessage: { contextInfo: { mentionedJid: ["51999999999@s.whatsapp.net"] } } } } } },
    [],
    meta2,
  );
  assert.equal(target?.jid, "111@lid");

  // Sticker unwrap de ephemeral + conversión WebP 512x512 < 965 KB
  const ephemeralImg = {
    key: { remoteJid: "999@g.us", id: "abc" },
    message: { ephemeralMessage: { message: { imageMessage: { mimetype: "image/png" } } } },
  };
  const src = findStickerSource(ephemeralImg);
  assert.equal(src?.kind, "image");

  const samplePng = await sharp({ create: { width: 100, height: 150, channels: 3, background: { r: 20, g: 120, b: 220 } } }).png().toBuffer();
  const webp = await imageBufferToWebpSticker(samplePng);
  const webpMeta = await sharp(webp).metadata();
  assert.equal(webpMeta.format, "webp");
  assert.equal(webpMeta.width, 512);
  assert.equal(webpMeta.height, 512);
  assert.ok(webp.length < 965 * 1024);
});
