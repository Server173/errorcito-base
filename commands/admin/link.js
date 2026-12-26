export default {
  name: "link",
  aliases: ["enlace", "invitar"],
  category: "Administración",
  description: "Obtiene el enlace de invitación del grupo.",
  groupOnly: true,
  adminOnly: true,
  async execute({ socket, reply, groupJid, groupMeta, isBotAdmin }) {
    if (!isBotAdmin) {
      await reply("⚠️ Necesito ser *administrador* del grupo para obtener el enlace de invitación.");
      return;
    }

    const code = await socket.groupInviteCode(groupJid);
    const subject = groupMeta?.subject || "este grupo";
    await reply(`🔗 *Enlace de ${subject}:*\nhttps://chat.whatsapp.com/${code}`);
  },
};
