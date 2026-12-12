function formatUptime(seconds) {
  const s = Math.floor(seconds);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`, `${sec}s`].filter(Boolean).join(" ");
}

export default {
  name: "ping",
  aliases: ["p", "estado"],
  category: "Principal",
  description: "Verifica latencia, tiempo encendido y consumo de memoria.",
  async execute({ reply, receivedAt }) {
    const latencyMs = Math.max(1, Date.now() - receivedAt);
    const rssMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);

    await reply(
      [
        "🏓 *Pong!*",
        `• Latencia: *${latencyMs} ms*`,
        `• Uptime: *${formatUptime(process.uptime())}*`,
        `• Memoria RSS: *${rssMb} MB*`,
      ].join("\n"),
    );
  },
};
