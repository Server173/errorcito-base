import { getGroupSettings, updateGroupSettings } from "../../lib/storage.js";

export default {
  name: "antilink",
  aliases: ["antienlace"],
  category: "Administración",
  description: "Elimina enlaces de invitación de WhatsApp enviados por no-admins.",
  usage: "on|off",
  groupOnly: true,
  adminOnly: true,
  async execute({ reply, args, groupJid, isBotAdmin, config }) {
    const action = (args[0] || "").toLowerCase();
    if (action !== "on" && action !== "off") {
      const current = getGroupSettings(groupJid).antilink;
      await reply(
        `Antilink está *${current ? "activado" : "desactivado"}*.\nUso: \`${config.prefix}antilink on\` o \`${config.prefix}antilink off\`.`,
      );
      return;
    }

    const enabled = action === "on";
    updateGroupSettings(groupJid, { antilink: enabled });

    const note =
      enabled && !isBotAdmin
        ? "\n⚠️ Recuerda dar permisos de *administrador* al bot para que pueda borrar mensajes con enlaces."
        : "";
    await reply(`✅ Antilink *${enabled ? "activado" : "desactivado"}* en este grupo.${note}`);
  },
};
