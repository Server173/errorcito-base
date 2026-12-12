export default {
  name: "todos",
  aliases: ["tagall", "invocar"],
  category: "Administración",
  description: "Menciona a todos los integrantes del grupo.",
  usage: "[mensaje]",
  groupOnly: true,
  adminOnly: true,
  async execute({ socket, msg, args, groupJid, groupMeta }) {
    const participants = Array.isArray(groupMeta?.participants) ? groupMeta.participants : [];
    const mentions = participants.map((p) => p.id).filter(Boolean);
    const customText = args.join(" ").trim();

    const header = customText ? `📢 *${customText}*\n\n` : "📢 *Atención a todos:*\n\n";
    const body = mentions.map((jid) => `@${jid.split("@")[0]}`).join(" ");

    await socket.sendMessage(
      groupJid,
      { text: `${header}${body}`, mentions },
      { quoted: msg },
    );
  },
};
