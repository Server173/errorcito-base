import {
  invalidateGroupMetadata,
  isOwner,
  participantMatchesJid,
  resolveTargetParticipant,
} from "../../lib/permissions.js";

export default {
  name: "demote",
  aliases: ["quitaradmin", "admin-"],
  category: "Administración",
  description: "Quita el rol de administrador al usuario mencionado o citado.",
  usage: "@usuario",
  groupOnly: true,
  adminOnly: true,
  async execute({ socket, msg, args, reply, groupJid, groupMeta, isBotAdmin, config }) {
    if (!isBotAdmin) {
      await reply("⚠️ Necesito ser *administrador* del grupo para quitar permisos de admin.");
      return;
    }

    const resolved = resolveTargetParticipant(msg, args, groupMeta);
    if (!resolved?.jid) {
      await reply(`Menciona o responde al administrador.\nUso: \`${config.prefix}demote @usuario\``);
      return;
    }

    const { jid, participant } = resolved;
    const botJids = [socket.user?.id, socket.user?.lid].filter(Boolean);
    if (participant && botJids.some((b) => participantMatchesJid(participant, b))) {
      await reply("No puedo quitarme el rol de administrador a mí mismo.");
      return;
    }
    if (participant?.admin === "superadmin" || (groupMeta?.owner && participantMatchesJid(participant || { id: jid }, groupMeta.owner))) {
      await reply("No se puede quitar el rol al creador del grupo.");
      return;
    }
    if (isOwner(jid, participant?.phoneNumber || "")) {
      await reply("No puedes degradar a un propietario del bot.");
      return;
    }
    if (participant && !participant.admin) {
      await reply("Ese usuario no es administrador.");
      return;
    }

    await socket.groupParticipantsUpdate(groupJid, [jid], "demote");
    invalidateGroupMetadata(groupJid);
    await socket.sendMessage(
      groupJid,
      { text: `✅ @${jid.split("@")[0]} dejó de ser administrador.`, mentions: [jid] },
      { quoted: msg },
    );
  },
};
