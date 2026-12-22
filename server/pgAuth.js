import crypto from 'crypto';
import pg from 'pg';

const { Pool } = pg;

let pool = null;
let dbReady = false;
let lastDbError = null;

function getSecret() {
  return process.env.AUTH_SECRET || 'leadpulse_mailops_default_secret_key';
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, key] = stored.split(':');
  const hash = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (hash.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(hash, keyBuf);
}

export function signToken(payload) {
  const data = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyToken(token) {
  try {
    if (!token || !token.includes('.')) return null;
    const [data, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
    if (sig !== expected) return null;
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function initMailMarketingDb() {
  const connectionString = process.env.SUPABASE_DATABASE_URL || process.env.NEW_SUPABASE_DATABASE_URL;
  if (!connectionString) {
    lastDbError = 'SUPABASE_DATABASE_URL not configured';
    return false;
  }
  try {
    if (!pool) {
      pool = new Pool({
        connectionString,
        ssl: { rejectUnauthorized: false },
        max: 6,
        idleTimeoutMillis: 20000,
        connectionTimeoutMillis: 7000,
      });
    }
    // Completely isolated schema: never touches public or other projects
    await pool.query(`CREATE SCHEMA IF NOT EXISTS mail_marketing;`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mail_marketing.users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'owner',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mail_marketing.workspaces (
        id TEXT PRIMARY KEY,
        owner_id TEXT REFERENCES mail_marketing.users(id) ON DELETE SET NULL,
        name TEXT NOT NULL,
        data JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mail_marketing.portal_state (
        key TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    dbReady = true;
    lastDbError = null;
    console.log('[DB] Isolated Supabase schema "mail_marketing" ready.');
    return true;
  } catch (err) {
    dbReady = false;
    lastDbError = err.message;
    console.warn('[DB] Supabase init skipped/failed (using local fallback):', err.message);
    return false;
  }
}

export function getDbStatus() {
  return { connected: dbReady, schema: 'mail_marketing', error: lastDbError };
}

let initPromise = null;

export async function ensureMailMarketingDb() {
  if (dbReady && pool) return true;
  if (!initPromise) {
    initPromise = initMailMarketingDb().finally(() => {
      initPromise = null;
    });
  }
  return initPromise;
}

export async function findUserByEmail(email) {
  await ensureMailMarketingDb();
  if (!dbReady || !pool) return null;
  const r = await pool.query(`SELECT * FROM mail_marketing.users WHERE LOWER(email) = LOWER($1) LIMIT 1`, [email]);
  return r.rows[0] || null;
}

export async function createUser({ id, name, email, password }) {
  await ensureMailMarketingDb();
  if (!dbReady || !pool) throw new Error('Database not connected yet.');
  const passwordHash = hashPassword(password);
  const r = await pool.query(
    `INSERT INTO mail_marketing.users (id, name, email, password_hash) VALUES ($1, $2, LOWER($3), $4) RETURNING id, name, email, role, created_at`,
    [id, name, email, passwordHash]
  );
  return r.rows[0];
}

export async function syncStateSnapshot(snapshot) {
  if (!dbReady || !pool) return false;
  try {
    await pool.query(
      `INSERT INTO mail_marketing.portal_state (key, payload, updated_at)
       VALUES ('default', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [JSON.stringify(snapshot)]
    );
    return true;
  } catch {
    return false;
  }
}
