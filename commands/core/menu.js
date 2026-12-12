export default {
  name: "menu",
  aliases: ["help", "ayuda"],
  category: "Principal",
  description: "Muestra la lista de comandos disponibles.",
  async execute({ reply, config, commands }) {
    const grouped = new Map();
    for (const cmd of commands) {
      if (!grouped.has(cmd.category)) grouped.set(cmd.category, []);
      grouped.get(cmd.category).push(cmd);
    }

    const lines = [
      `*${config.botName}*`,
      `Prefijo actual: \`${config.prefix}\``,
      "",
    ];

    for (const [category, items] of grouped.entries()) {
      lines.push(`*${category}*`);
      for (const item of items) {
        const usage = item.usage ? ` ${item.usage}` : "";
        const tag = item.ownerOnly ? " _(Owner)_" : item.adminOnly ? " _(Admin)_" : "";
        lines.push(`• \`${config.prefix}${item.name}${usage}\` — ${item.description}${tag}`);
      }
      lines.push("");
    }

    lines.push(`Total: ${commands.length} comandos cargados.`);
    await reply(lines.join("\n").trim());
  },
};
