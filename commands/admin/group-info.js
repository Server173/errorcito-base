import { getGroupSettings } from "../../lib/storage.js";

export default {
  name: "grupo",
  aliases: ["groupinfo", "infogrupo"],
  category: "Administración",
  description: "Muestra datos del grupo y estado de sus módulos.",
  groupOnly: true,
  async execute({ reply, groupJid, groupMeta }) {
    const participants = Array.isArray(groupMeta?.participants) ? groupMeta.participants : [];
    const admins = participants.filter((p) => p.admin === "admin" || p.admin === "superadmin").length;
    const settings = getGroupSettings(groupJid);

    await reply(
      [
        `👥 *${groupMeta?.subject || "Grupo"}*`,
        `• Miembros: *${participants.length}*`,
        `• Administradores: *${admins}*`,
        `• Bienvenida: *${settings.welcome ? "Activada" : "Desactivada"}*`,
        `• Antilink: *${settings.antilink ? "Activado" : "Desactivado"}*`,
      ].join("\n"),
    );
  },
};
