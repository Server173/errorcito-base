import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function walkJsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkJsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      results.push(full);
    }
  }
  return results.sort();
}

export async function loadCommands(commandsDir) {
  const byTrigger = new Map();
  const list = [];

  for (const filePath of walkJsFiles(commandsDir)) {
    const mod = await import(pathToFileURL(filePath).href);
    const cmd = mod.default;
    if (!cmd || typeof cmd.name !== "string" || typeof cmd.execute !== "function") {
      continue;
    }

    const primary = cmd.name.toLowerCase();
    const aliases = Array.isArray(cmd.aliases)
      ? cmd.aliases.map((a) => String(a).toLowerCase()).filter(Boolean)
      : [];

    const normalized = {
      name: primary,
      aliases,
      category: cmd.category || "General",
      description: cmd.description || "Sin descripción.",
      usage: cmd.usage || "",
      groupOnly: Boolean(cmd.groupOnly),
      adminOnly: Boolean(cmd.adminOnly),
      ownerOnly: Boolean(cmd.ownerOnly),
      cooldownMs: typeof cmd.cooldownMs === "number" ? cmd.cooldownMs : undefined,
      execute: cmd.execute,
    };

    list.push(normalized);
    byTrigger.set(primary, normalized);
    for (const alias of aliases) {
      if (!byTrigger.has(alias)) {
        byTrigger.set(alias, normalized);
      }
    }
  }

  return { byTrigger, list };
}
