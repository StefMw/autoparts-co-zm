// PM2 process definition for Imbra hosting (or any Node VPS).
// Usage: pm2 start ecosystem.config.cjs --env production
//        pm2 save && pm2 startup        (survive reboots)
module.exports = {
  apps: [
    {
      name: "autoparts",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      cwd: "/srv/autoparts",            // adjust to the app directory
      instances: 1,                     // 1 = safe: the worker bootstrap is per-process
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "768M",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
      error_file: "/var/log/autoparts/error.log",
      out_file: "/var/log/autoparts/out.log",
      merge_logs: true,
      time: true,
    },
  ],
};
