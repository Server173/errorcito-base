export default {
  name: "chat",
  aliases: ["cerrar", "abrir"],
  category: "Administración",
  description: "Cierra o abre el chat del grupo (solo admins / todos).",
  usage: "abrir|cerrar",
  groupOnly: true,
  adminOnly: true,
  async execute({ socket, reply, args, commandName, groupJid, isBotAdmin, config }) {
    if (!isBotAdmin) {
      await reply("⚠️ Necesito ser *administrador* del grupo para cambiar la configuración del chat.");
      return;
    }

    let action = (args[0] || "").toLowerCase();
    if (!action && (commandName === "cerrar" || commandName === "abrir")) {
      action = commandName;
    }

    if (action !== "abrir" && action !== "cerrar") {
      await reply(
        `Uso: \`${config.prefix}chat cerrar\` (solo admins) o \`${config.prefix}chat abrir\` (todos).\nTambién puedes usar \`${config.prefix}cerrar\` o \`${config.prefix}abrir\`.`,
      );
      return;
    }

    const setting = action === "cerrar" ? "announcement" : "not_announcement";
    await socket.groupSettingUpdate(groupJid, setting);
    await reply(
      action === "cerrar"
        ? "🔒 Chat *cerrado*: ahora solo los administradores pueden enviar mensajes."
        : "🔓 Chat *abierto*: todos los miembros pueden enviar mensajes.",
    );
  },
};
