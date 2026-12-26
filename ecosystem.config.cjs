module.exports = {
  apps: [
    {
      name: "errorcito-base",
      script: "index.js",
      instances: 1, // WhatsApp no permite múltiples instancias compartiendo la misma sesión (error 440)
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "450M",
      min_uptime: "10s",
      restart_delay: 5000,
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
