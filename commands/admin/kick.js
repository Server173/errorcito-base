import {
  invalidateGroupMetadata,
  isOwner,
  participantMatchesJid,
  resolveTargetParticipant,
} from "../../lib/permissions.js";

export default {
  name: "kick",
  aliases: ["ban", "expulsar"],
  category: "Administración",
  description: "Expulsa a un miembro mencionado o citado del grupo.",
  usage: "@usuario",
  groupOnly: true,
  adminOnly: true,
  async execute({ socket, msg, args, reply, groupJid, groupMeta, isBotAdmin, config }) {
    if (!isBotAdmin) {
      await reply("⚠️ Necesito ser *administrador* del grupo para expulsar miembros.");
      return;
    }

    const resolved = resolveTargetParticipant(msg, args, groupMeta);
    if (!resolved?.jid) {
      await reply(`Menciona o responde al mensaje del usuario.\nUso: \`${config.prefix}kick @usuario\``);
      return;
    }

    const { jid, participant } = resolved;
    const botJids = [socket.user?.id, socket.user?.lid].filter(Boolean);
    if (participant && botJids.some((b) => participantMatchesJid(participant, b))) {
      await reply("No puedo expulsarme a mí mismo.");
      return;
    }
    if (participant?.admin === "superadmin" || (groupMeta?.owner && participantMatchesJid(participant || { id: jid }, groupMeta.owner))) {
      await reply("No puedes expulsar al creador del grupo.");
      return;
    }
    if (isOwner(jid, participant?.phoneNumber || "")) {
      await reply("No puedes expulsar a un propietario del bot.");
      return;
    }

    await socket.groupParticipantsUpdate(groupJid, [jid], "remove");
    invalidateGroupMetadata(groupJid);
    await socket.sendMessage(
      groupJid,
      { text: `✅ @${jid.split("@")[0]} fue expulsado del grupo.`, mentions: [jid] },
      { quoted: msg },
    );
  },
};
