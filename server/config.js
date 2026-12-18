// All settings come from environment variables (12-factor style), so the same code runs on a
// laptop and on a server, and no secret is ever written into the source.
// Locally, an optional .env file (never committed) is loaded; see .env.example.
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const int = (value, fallback, name) => {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new Error(`${name} must be a whole number, got "${value}"`);
  return n;
};

// Express "trust proxy": how many proxies sit in front of the app (Caddy = 1).
// Only then are X-Forwarded-For and X-Forwarded-Proto believed; otherwise anyone could fake their IP.
const proxy = (value) => {
  if (value === undefined || value === '' || value === 'false') return false;
  if (/^\d+$/.test(value)) return Number(value);
  return value; // e.g. "loopback" or a subnet such as "172.16.0.0/12"
};

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const config = Object.freeze({
    production,
    port: int(env.PORT, 3000, 'PORT'),
    dataDir: env.DATA_DIR || join(root, 'data'),
    // Signs admin logins. Empty means "no admin login"; required in production.
    adminKey: env.ADMIN_KEY || '',
    trustProxy: proxy(env.TRUST_PROXY),
    // The address people use, e.g. https://auction.example.com (shown in invites).
    publicUrl: (env.PUBLIC_URL || '').replace(/\/+$/, ''),
    // Delete auctions nobody touched for this many days (0 = never). Off on the laptop.
    idleDays: int(env.IDLE_DAYS, 0, 'IDLE_DAYS'),
    // The laptop running the app counts as admin, unless this is a server.
    localAdmin: !production,
    // Ranking through the OpenAI API spends the owner's credits, and on a public server any visitor
    // can host an auction. So it is laptop only; hosts online use the free ChatGPT copy and paste.
    apiJudge: !production,
    maxSessions: int(env.MAX_SESSIONS, 60, 'MAX_SESSIONS'),
  });
  if (production) {
    if (config.adminKey.length < 32) throw new Error('ADMIN_KEY must be set to at least 32 random characters in production');
    if (!config.publicUrl.startsWith('https://')) throw new Error('PUBLIC_URL must be the https:// address of the site in production');
  }
  return config;
}

// Loads ./.env for local runs. Real environment variables always win.
export function loadDotEnv(file = join(root, '.env')) {
  if (existsSync(file)) process.loadEnvFile(file);
}
