# Errorcito Base (WhatsApp Bot Starter — Baileys v7)

Base limpia, modular y lista para ejecutar de un bot de WhatsApp construido sobre **`@whiskeysockets/baileys` v7** (ES Modules, Node.js >= 20).

Diseñada como punto de partida ordenado para aprender, extender con comandos propios o compartir sin exponer sesiones, bases de datos ni módulos privados.

---

## Qué incluye esta base

- **Conexión moderna con Baileys v7.1.1:**
  - Vinculación por **código QR** en terminal (`AUTH_METHOD=qr`) o por **código de 8 dígitos** (`AUTH_METHOD=pairing`).
  - Reconexión automática con *backoff* progresivo y manejo seguro de `loggedOut`.
  - Soporte compatible con identificadores `@s.whatsapp.net` y `@lid` para permisos de propietario y administradores.
- **Carga automática de comandos (`commands/`):**
  - Agrega un archivo `.js` en `commands/<categoria>/` y el bot lo registra automáticamente (incluyendo alias y aparición en `.menu`).
- **Comandos incluidos (8 comandos base):**
  - **Principal:** `.menu` (dinámico), `.ping` (latencia, uptime y RAM), `.info` (datos del bot).
  - **Stickers:** `.s` / `.sticker` (convierte fotos enviadas o citadas a sticker WebP `512×512` con `sharp`).
  - **Administración de grupos:** `.grupo` (resumen), `.todos [mensaje]` (mención general), `.bienvenida on|off` y `.antilink on|off` (persistidos en `./data/groups.json`).
- **Higiene y seguridad por defecto:**
  - `.gitignore` blindado contra `.env`, `session/`, `data/`, `*.db`, `*.log` y respaldos.
  - Cero credenciales, claves o números personales embebidos en el código.

---

## Estructura del proyecto

```text
errorcito-base/
├── index.js                 # Arranque Baileys v7, reconexión y router de eventos
├── config.js                # Lectura centralizada de variables desde .env
├── lib/
│   ├── loader.js            # Autocargador de comandos y alias
│   ├── logger.js            # Logs con Pino + formato limpio en consola
│   ├── permissions.js       # Control de Owner / Admin / Bot Admin (JID y LID)
│   └── storage.js           # Persistencia JSON atómica por grupo (./data/groups.json)
├── commands/
│   ├── core/                # menu.js, ping.js, info.js
│   ├── media/               # sticker.js (.s)
│   └── admin/               # group-info.js, tagall.js, welcome.js, antilink.js
├── .env.example             # Plantilla de variables sin secretos
├── .gitignore               # Reglas de exclusión para Git/GitHub
└── package.json
```

---

## Instalación y uso rápido

1. **Instalar dependencias** (requiere Node.js 20+):
   ```bash
   npm install
   ```
2. **Crear configuración local:**
   ```bash
   cp .env.example .env
   ```
   Edita `.env` con tu `BOT_NAME`, `PREFIX`, `OWNER_NUMBERS` y elige `AUTH_METHOD=qr` o `AUTH_METHOD=pairing` (con `PAIRING_NUMBER`).
3. **Verificar sintaxis y arrancar:**
   ```bash
   npm run check
   npm start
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
  async execute({ reply }) {
    await reply("👋 ¡Hola desde Errorcito Base!");
  },
};
```

Reinicia el bot y el comando quedará activo y listado automáticamente en `.menu`.
