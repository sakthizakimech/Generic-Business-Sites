import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { config } from './config.js'

fs.mkdirSync(config.dataDir, { recursive: true })
export const db = new DatabaseSync(path.join(config.dataDir, 'polytrade.db'))
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')

// node:sqlite accepts only null/number/string/bigint/buffer: convert the rest.
const norm = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v)
const cache = new Map()
const stmt = (sql) => { let s = cache.get(sql); if (!s) { s = db.prepare(sql); cache.set(sql, s) } return s }

export const get = (sql, ...p) => stmt(sql).get(...p.map(norm))
export const all = (sql, ...p) => stmt(sql).all(...p.map(norm))
export function run(sql, ...p) {
  const r = stmt(sql).run(...p.map(norm))
  return { changes: Number(r.changes), id: Number(r.lastInsertRowid) }
}
export function tx(fn) {
  db.exec('BEGIN')
  try { const r = fn(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e }
}

/** Inserts an object as a row; returns the new id. */
export function insert(table, obj) {
  const keys = Object.keys(obj)
  return run(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`, ...keys.map(k => obj[k])).id
}
/** Updates columns of one row, always scoped by the WHERE given. */
export function update(table, obj, where, ...whereParams) {
  const keys = Object.keys(obj)
  if (!keys.length) return 0
  return run(`UPDATE ${table} SET ${keys.map(k => k + ' = ?').join(', ')} WHERE ${where}`, ...keys.map(k => obj[k]), ...whereParams).changes
}

// ---------------------------------------------------------------- schema (versioned migrations)
const migrations = [
  `
  CREATE TABLE plans (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT, priceYearly REAL NOT NULL DEFAULT 0, currency TEXT NOT NULL DEFAULT 'INR',
    maxProducts INTEGER NOT NULL DEFAULT 50, allowCustomDomain INTEGER NOT NULL DEFAULT 0, features TEXT,
    isActive INTEGER NOT NULL DEFAULT 1, sortOrder INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE tenants (
    id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, ownerEmail TEXT NOT NULL, ownerPhone TEXT,
    planId INTEGER NOT NULL REFERENCES plans(id), subscriptionEndsAt TEXT NOT NULL, isTrial INTEGER NOT NULL DEFAULT 0,
    isSuspended INTEGER NOT NULL DEFAULT 0, customDomain TEXT UNIQUE, customDomainVerified INTEGER NOT NULL DEFAULT 0,
    domainVerifyToken TEXT NOT NULL, createdAt TEXT NOT NULL);
  CREATE TABLE subscriptionPayments (
    id INTEGER PRIMARY KEY, tenantId INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, planId INTEGER NOT NULL REFERENCES plans(id),
    periodStart TEXT NOT NULL, periodEnd TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, currency TEXT NOT NULL DEFAULT 'INR',
    method TEXT NOT NULL, reference TEXT, notes TEXT, createdAt TEXT NOT NULL);
  CREATE TABLE paymentOrders (
    id INTEGER PRIMARY KEY, tenantId INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, planId INTEGER NOT NULL,
    gatewayOrderId TEXT NOT NULL, amountMinor INTEGER NOT NULL, currency TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Created',
    gatewayPaymentId TEXT, createdAt TEXT NOT NULL);
  CREATE TABLE users (
    id INTEGER PRIMARY KEY, tenantId INTEGER REFERENCES tenants(id) ON DELETE CASCADE, email TEXT NOT NULL, name TEXT NOT NULL,
    passwordHash TEXT NOT NULL, role TEXT NOT NULL, createdAt TEXT NOT NULL);
  CREATE UNIQUE INDEX ux_users ON users(IFNULL(tenantId, 0), email);
  CREATE TABLE siteProfiles (
    id INTEGER PRIMARY KEY, tenantId INTEGER NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE, companyName TEXT NOT NULL,
    tagline TEXT, heroTitle TEXT, heroSubtitle TEXT, aboutText TEXT, mission TEXT, logoPath TEXT, primaryColor TEXT NOT NULL DEFAULT '#0b5cad',
    phone TEXT, whatsApp TEXT, email TEXT, address TEXT, mapEmbedUrl TEXT, gstNo TEXT, yearsInBusiness INTEGER, clientsServed INTEGER,
    tonnesPerMonth INTEGER, certifications TEXT, industries TEXT, facebookUrl TEXT, linkedInUrl TEXT, instagramUrl TEXT,
    notifyEmail TEXT, metaDescription TEXT);
  CREATE TABLE categories (
    id INTEGER PRIMARY KEY, tenantId INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, name TEXT NOT NULL, slug TEXT NOT NULL,
    description TEXT, sortOrder INTEGER NOT NULL DEFAULT 0, UNIQUE(tenantId, slug));
  CREATE TABLE products (
    id INTEGER PRIMARY KEY, tenantId INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    categoryId INTEGER REFERENCES categories(id) ON DELETE SET NULL, name TEXT NOT NULL, slug TEXT NOT NULL, type TEXT NOT NULL,
    form TEXT, grade TEXT, mfi TEXT, density TEXT, color TEXT, applications TEXT, packaging TEXT, minOrderQty TEXT, price TEXT,
    shortDescription TEXT, description TEXT, isFeatured INTEGER NOT NULL DEFAULT 0, isActive INTEGER NOT NULL DEFAULT 1,
    viewCount INTEGER NOT NULL DEFAULT 0, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, UNIQUE(tenantId, slug));
  CREATE INDEX ix_products ON products(tenantId, type, isActive);
  CREATE TABLE productImages (
    id INTEGER PRIMARY KEY, tenantId INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    productId INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE, filePath TEXT NOT NULL, sortOrder INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE customers (
    id INTEGER PRIMARY KEY, tenantId INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, companyName TEXT NOT NULL,
    contactPerson TEXT, email TEXT, phone TEXT, gstNo TEXT, city TEXT, country TEXT, notes TEXT,
    showOnWebsite INTEGER NOT NULL DEFAULT 0, createdAt TEXT NOT NULL);
  CREATE TABLE enquiries (
    id INTEGER PRIMARY KEY, tenantId INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    productId INTEGER REFERENCES products(id) ON DELETE SET NULL, customerId INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    name TEXT NOT NULL, company TEXT, email TEXT, phone TEXT, quantity TEXT, message TEXT, status TEXT NOT NULL DEFAULT 'New',
    adminNotes TEXT, createdAt TEXT NOT NULL);
  CREATE INDEX ix_enquiries ON enquiries(tenantId, createdAt);
  CREATE TABLE visits (
    id INTEGER PRIMARY KEY, tenantId INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, path TEXT NOT NULL,
    productId INTEGER, device TEXT NOT NULL, ipHash TEXT NOT NULL, visitedAt TEXT NOT NULL);
  CREATE INDEX ix_visits ON visits(tenantId, visitedAt);
  `,
  // 2: any kind of business (not only plastics). Sites created before this were plastic traders.
  () => {
    db.exec(`
      ALTER TABLE tenants ADD COLUMN businessType TEXT NOT NULL DEFAULT 'plastics';
      ALTER TABLE siteProfiles ADD COLUMN statValue TEXT;
      ALTER TABLE siteProfiles ADD COLUMN statLabel TEXT;
      ALTER TABLE siteProfiles ADD COLUMN highlightsTitle TEXT;
      ALTER TABLE siteProfiles ADD COLUMN ctaLabel TEXT;
      ALTER TABLE siteProfiles ADD COLUMN openingHours TEXT;
      ALTER TABLE siteProfiles ADD COLUMN theme TEXT;
      ALTER TABLE siteProfiles ADD COLUMN fontHeading TEXT;
      ALTER TABLE siteProfiles ADD COLUMN fontBody TEXT;
      ALTER TABLE products ADD COLUMN specs TEXT;
    `)
    for (const p of db.prepare('SELECT id, tonnesPerMonth FROM siteProfiles WHERE tonnesPerMonth IS NOT NULL').all())
      db.prepare('UPDATE siteProfiles SET statValue = ?, statLabel = ? WHERE id = ?')
        .run(Number(p.tonnesPerMonth).toLocaleString('en-IN') + ' MT', 'Supplied every month', p.id)
    db.exec(`UPDATE siteProfiles SET highlightsTitle = 'Industries we serve' WHERE industries IS NOT NULL`)
    const labels = [['form', 'Form'], ['grade', 'Grade'], ['mfi', 'Melt Flow Index (MFI)'], ['density', 'Density'],
      ['color', 'Colour'], ['packaging', 'Packaging'], ['minOrderQty', 'Minimum order']]
    for (const p of db.prepare('SELECT * FROM products').all()) {
      const specs = labels.filter(([k]) => p[k]).map(([k, label]) => ({ label, value: p[k] }))
      db.prepare('UPDATE products SET specs = ? WHERE id = ?').run(JSON.stringify(specs), p.id)
    }
  },
]

db.exec('CREATE TABLE IF NOT EXISTS schemaVersion (version INTEGER NOT NULL)')
const current = db.prepare('SELECT MAX(version) AS v FROM schemaVersion').get().v ?? 0
migrations.forEach((sql, i) => {
  if (i + 1 > current) tx(() => { typeof sql === 'function' ? sql() : db.exec(sql); db.prepare('INSERT INTO schemaVersion (version) VALUES (?)').run(i + 1) })
})
