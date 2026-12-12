export default {
  name: "info",
  aliases: ["bot"],
  category: "Principal",
  description: "Muestra información general de la base del bot.",
  async execute({ reply, config, commands }) {
    await reply(
      [
        `🤖 *${config.botName}*`,
        `• Motor: *@whiskeysockets/baileys v7*`,
        `• Node.js: *${process.version}*`,
        `• Prefijo: \`${config.prefix}\``,
        `• Comandos activos: *${commands.length}*`,
        "",
        `Usa \`${config.prefix}menu\` para ver todos los comandos.`,
      ].join("\n"),
    );
  },
};
