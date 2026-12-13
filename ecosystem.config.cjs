// Hetzner'да: karavan-ihlas.com, funds-db.karavan-ihlas.com жана meldesh-test.karavan-ihlas.com
// nginx аркылуу ушул 5002-портко келет (5000, 5001, 5003, 5004 — сервердеги башка долбоорлор).
const env = {
  NODE_ENV: 'production',
  PORT: 5002,
};

module.exports = {
  apps: [
    {
      name: 'karavan-server',
      script: './server/index.js',
      exec_mode: 'cluster',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env,
      env_production: env,
    },
  ],
};
