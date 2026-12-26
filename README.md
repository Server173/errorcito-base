# Errorcito Base (WhatsApp Bot Starter — Baileys v7)

[![CI](https://github.com/Server173/errorcito-base/actions/workflows/ci.yml/badge.svg)](https://github.com/Server173/errorcito-base/actions/workflows/ci.yml)

Base limpia, modular y lista para producción de un bot de WhatsApp construido sobre **`@whiskeysockets/baileys` v7** (ES Modules, Node.js >= 20).

Diseñada como punto de partida ordenado para aprender, extender con comandos propios o desplegar en VPS, PC, Docker o Termux sin exponer sesiones, bases de datos ni credenciales.

---

## Qué incluye esta base

- **Conexión moderna con Baileys v7:**
  - Vinculación por **código QR** en terminal (`AUTH_METHOD=qr`) o por **código de 8 dígitos** (`AUTH_METHOD=pairing`).
  - Reconexión automática con *backoff* progresivo, protección contra bucle `440` (`connectionReplaced`) y manejo seguro de `loggedOut`.
  - Caché TTL de `groupMetadata` (evita *rate-limits*), timeout de consultas y soporte completo para `@s.whatsapp.net` y `@lid`.
  - **Cooldown anti-flood** por usuario y comando (`COMMAND_COOLDOWN_MS`, con bypass para owners).
- **Carga automática de comandos (`commands/`):**
  - Agrega un archivo `.js` en `commands/<categoria>/` y el bot lo registra automáticamente (incluyendo alias y aparición en `.menu`).
- **Comandos incluidos (14 comandos base):**
  - **Principal:** `.menu` (dinámico), `.ping` (latencia, uptime y RAM), `.info` (datos del bot).
  - **Stickers:** `.s` / `.sticker` (fotos con auto-rotación EXIF, y videos/GIFs cortos a sticker WebP animado `512×512` `< 965 KB` vía `ffmpeg`, compatible con mensajes temporales) y `.toimg` (sticker citado → PNG).
  - **Administración de grupos:** `.grupo` (resumen), `.todos [mensaje]` (mención general), `.bienvenida on|off`, `.antilink on|off`, `.kick @usuario`, `.promote @usuario`, `.demote @usuario`, `.link` y `.chat abrir|cerrar` (o `.abrir` / `.cerrar`).
- **Calidad y despliegue incluidos:**
  - Tests unitarios nativos (`npm test` con `node --test`) + CI en GitHub Actions (Node 20 y 22).
  - Configuración lista para **PM2** (`ecosystem.config.cjs`) y **Docker** (`Dockerfile` con `ffmpeg`).
  - `.gitignore` blindado contra `.env`, `session/`, `data/`, `*.db`, `*.log` y respaldos.

---

## Estructura del proyecto

```text
errorcito-base/
├── index.js                 # Arranque Baileys v7, reconexión, caché y router
├── config.js                # Lectura centralizada de variables desde .env
├── lib/
│   ├── cooldown.js          # Limitador anti-flood por usuario y comando
│   ├── loader.js            # Autocargador de comandos y alias
│   ├── logger.js            # Logs con Pino + formato limpio en consola
│   ├── permissions.js       # Owner / Admin / Bot Admin (JID y LID) + caché TTL
│   └── storage.js           # Persistencia JSON atómica por grupo (./data/groups.json)
├── commands/
│   ├── core/                # menu.js, ping.js, info.js
│   ├── media/               # sticker.js (.s estático/animado), toimg.js (.toimg)
│   └── admin/               # group-info, tagall, welcome, antilink, kick, promote, demote, link, group-lock
├── scripts/check.js         # Verificador automático de sintaxis de todo el repo
├── test/base.test.js        # Suite de tests unitarios (node --test)
├── ecosystem.config.cjs     # Perfil PM2 (instancia única segura)
├── Dockerfile               # Imagen Alpine con Node 20 + ffmpeg
├── .github/workflows/ci.yml # Validación automática en GitHub Actions
├── .env.example             # Plantilla de variables sin secretos
└── package.json
```

---

## Instalación y uso rápido

1. **Instalar dependencias** (requiere Node.js 20+; `ffmpeg` opcional solo para stickers animados):
   ```bash
   npm install
   ```
2. **Crear configuración local:**
   ```bash
   cp .env.example .env
   ```
   Edita `.env` con tu `BOT_NAME`, `PREFIX`, `OWNER_NUMBERS`, `COMMAND_COOLDOWN_MS` y elige `AUTH_METHOD=qr` o `AUTH_METHOD=pairing` (con `PAIRING_NUMBER`).
3. **Verificar sintaxis, ejecutar tests y arrancar:**
   ```bash
   npm run check
   npm test
   npm start
   ```

---

## Despliegue en producción

### Con PM2 (VPS / PC / Termux)
```bash
npm install -g pm2
pm2 start ecosystem.config.cjs
pm2 logs errorcito-base
```

### Con Docker
```bash
docker build -t errorcito-base .
docker run -it --name errorcito-base \
  --env-file .env \
  -v "$(pwd)/session:/app/session" \
  -v "$(pwd)/data:/app/data" \
  errorcito-base
```

---

## Cómo agregar un nuevo comando

Crea cualquier archivo dentro de `commands/` (por ejemplo `commands/core/hola.js`):

```js
export default {
  name: "hola",
  aliases: ["hi"],
  category: "Principal",
  description: "Responde con un saludo.",
  groupOnly: false,
  adminOnly: false,
  ownerOnly: false,
  cooldownMs: 3000, // opcional: sobrescribe COMMAND_COOLDOWN_MS
  async execute({ reply }) {
    await reply("👋 ¡Hola desde Errorcito Base!");
  },
};
```

Reinicia el bot y el comando quedará activo y listado automáticamente en `.menu`.
