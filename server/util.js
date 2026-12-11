import crypto from 'node:crypto'

export const nowIso = () => new Date().toISOString()
export const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000).toISOString()
export const addYears = (d, n) => { const x = new Date(d); x.setUTCFullYear(x.getUTCFullYear() + n); return x.toISOString() }

/** Trims text, returns null when empty, cuts to max length. */
export function clean(s, max = 4000) {
  if (s === undefined || s === null) return null
  s = String(s).trim()
  if (!s) return null
  return s.length > max ? s.slice(0, max) : s
}

export function slugify(s) {
  const slug = String(s || '').trim().toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return slug.slice(0, 80).replace(/-+$/, '')
}

/** Names that can't be a customer's web address because the app uses them. */
export const RESERVED = new Set(['www', 'api', 'admin', 'app', 'mail', 'sites', 'static', 'cdn', 'support', 'help', 'billing',
  'super', 'assets', 'uploads', 'favicon.svg', 'robots.txt', 'sitemap.xml', 'login', 'signup', 'products', 'about', 'contact'])

export const isValidSlug = (s) => /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(s || '') && !RESERVED.has(s)

export function normalizeDomain(input) {
  if (!input) return null
  let d = String(input).trim().toLowerCase().replace(/^https?:\/\//, '')
  d = d.split(/[/?#]/)[0].split(':')[0].replace(/\.$/, '').replace(/^www\./, '')
  return /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d) ? d : null
}

export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s || '')

export function hashIp(ip, salt) {
  const day = new Date().toISOString().slice(0, 10)
  return crypto.createHash('sha256').update(`${ip || ''}|${salt}|${day}`).digest('hex').slice(0, 24)
}

export const randomToken = (bytes = 16) => crypto.randomBytes(bytes).toString('hex')

export function deviceFromUA(ua = '') {
  ua = ua.toLowerCase()
  if (ua.includes('ipad') || ua.includes('tablet')) return 'Tablet'
  if (ua.includes('mobi') || ua.includes('android') || ua.includes('iphone')) return 'Mobile'
  return 'Desktop'
}

/** SQLite has no boolean type: turn 0/1 columns into true/false for the browser. */
export function bools(row, ...fields) {
  if (!row) return row
  const out = { ...row }
  for (const f of fields) if (f in out) out[f] = !!out[f]
  return out
}

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
export const bad = (msg) => new HttpError(400, msg)
export const notFound = (msg = 'Not found') => new HttpError(404, msg)

/** Product details are stored as JSON: [{ label, value }]. */
export const specsOf = (s) => { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }
