import pino from "pino";
import { config } from "../config.js";

export const baileysLogger = pino({
  level: config.logLevel,
});

function timestamp() {
  return new Date().toISOString().replace("T", " ").slice(0, 19);
}

export const log = {
  info: (...args) => console.log(`[${timestamp()}] [INFO]`, ...args),
  warn: (...args) => console.warn(`[${timestamp()}] [WARN]`, ...args),
  error: (...args) => console.error(`[${timestamp()}] [ERROR]`, ...args),
};
