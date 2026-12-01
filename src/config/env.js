// Loads .env once and fails fast when a required key is missing.
require('dotenv').config({ quiet: true });

const databaseUrl = process.env.DATABASE_URL;

const REQUIRED = ['HUB_API_KEY', 'JWT_SECRET', 'CORS_ORIGINS'];
// With DATABASE_URL (Render) the five DB_ keys are not needed.
if (!databaseUrl) REQUIRED.push('DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD');

const missing = REQUIRED.filter((key) => !process.env[key]);
if (missing.length > 0) {
  throw new Error(
    `Missing required .env keys: ${missing.join(', ')}. ` +
      'Copy .env.example to .env and fill in your own values.'
  );
}

// postgres://user:password@host:port/name  ->  the same five settings
function dbFromUrl(url) {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: Number(u.port) || 5432,
    name: u.pathname.slice(1),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
  };
}

const db = databaseUrl
  ? dbFromUrl(databaseUrl)
  : {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      name: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    };

const isTest = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3001,
  hubApiKey: process.env.HUB_API_KEY,
  corsOrigins: process.env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
  // Under Jest the API uses its own database, <DB_NAME>_test, so tests never touch real data.
  db: { ...db, name: isTest ? `${db.name}_test` : db.name, ssl: process.env.DB_SSL === 'true' },
  // Week 12: password hashing and login tokens (read by src/security/).
  bcryptRounds: 10, // the bcrypt cost: 2^10 rounds
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
};