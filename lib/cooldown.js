export function createCooldownLimiter(defaultMs = 3000) {
  const entries = new Map();

  function prune(now) {
    if (entries.size < 1000) return;
    for (const [key, item] of entries.entries()) {
      if (item.expiresAt <= now) {
        entries.delete(key);
      }
    }
  }

  function check(userKey, commandName, now = Date.now(), customMs = defaultMs) {
    const durationMs = Math.max(0, Number(customMs) || 0);
    if (!durationMs || !userKey) {
      return { allowed: true, remainingMs: 0, shouldNotify: false };
    }

    const key = `${userKey}:${commandName}`;
    const existing = entries.get(key);
    if (existing && existing.expiresAt > now) {
      const shouldNotify = !existing.notified;
      existing.notified = true;
      return {
        allowed: false,
        remainingMs: existing.expiresAt - now,
        shouldNotify,
      };
    }

    prune(now);
    entries.set(key, { expiresAt: now + durationMs, notified: false });
    return { allowed: true, remainingMs: 0, shouldNotify: false };
  }

  function clear() {
    entries.clear();
  }

  return { check, clear, size: () => entries.size };
}
