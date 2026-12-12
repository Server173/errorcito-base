import { getGroupSettings, updateGroupSettings } from "../../lib/storage.js";

export default {
  name: "bienvenida",
  aliases: ["welcome"],
  category: "Administración",
  description: "Activa o desactiva el mensaje de bienvenida del grupo.",
  usage: "on|off",
  groupOnly: true,
  adminOnly: true,
  async execute({ reply, args, groupJid, config }) {
    const action = (args[0] || "").toLowerCase();
    if (action !== "on" && action !== "off") {
      const current = getGroupSettings(groupJid).welcome;
      await reply(
        `Bienvenida está *${current ? "activada" : "desactivada"}*.\nUso: \`${config.prefix}bienvenida on\` o \`${config.prefix}bienvenida off\`.`,
      );
      return;
    }

    const enabled = action === "on";
    updateGroupSettings(groupJid, { welcome: enabled });
    await reply(`✅ Bienvenida *${enabled ? "activada" : "desactivada"}* en este grupo.`);
  },
};
