import {
  invalidateGroupMetadata,
  resolveTargetParticipant,
} from "../../lib/permissions.js";

export default {
  name: "promote",
  aliases: ["daradmin", "admin+"],
  category: "Administración",
  description: "Asciende a administrador al usuario mencionado o citado.",
  usage: "@usuario",
  groupOnly: true,
  adminOnly: true,
  async execute({ socket, msg, args, reply, groupJid, groupMeta, isBotAdmin, config }) {
    if (!isBotAdmin) {
      await reply("⚠️ Necesito ser *administrador* del grupo para dar permisos de admin.");
      return;
    }

    const resolved = resolveTargetParticipant(msg, args, groupMeta);
    if (!resolved?.jid) {
      await reply(`Menciona o responde al usuario.\nUso: \`${config.prefix}promote @usuario\``);
      return;
    }

    const { jid, participant } = resolved;
    if (participant?.admin === "admin" || participant?.admin === "superadmin") {
      await reply("Ese usuario ya es administrador del grupo.");
      return;
    }

    await socket.groupParticipantsUpdate(groupJid, [jid], "promote");
    invalidateGroupMetadata(groupJid);
    await socket.sendMessage(
      groupJid,
      { text: `✅ @${jid.split("@")[0]} ahora es administrador.`, mentions: [jid] },
      { quoted: msg },
    );
  },
};
