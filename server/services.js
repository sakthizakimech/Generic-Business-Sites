import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import dns from 'node:dns/promises'
import nodemailer from 'nodemailer'
import bcrypt from 'bcryptjs'
import { config } from './config.js'
import { get, insert, run, tx, update } from './db.js'
import { addYears, nowIso, randomToken, slugify } from './util.js'
import { invalidateTenant } from './tenancy.js'

// ---------------------------------------------------------------- Email (skipped with a log line when SMTP is not set)
let transport = null
export function sendMail(to, subject, text, replyTo) {
  if (!to) return
  if (!config.smtp.host) { console.log(`[email skipped, SMTP not set] to=${to} subject=${subject}`); return }
  transport ??= nodemailer.createTransport({
    host: config.smtp.host, port: config.smtp.port, secure: config.smtp.secure,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  })
  transport.sendMail({ from: `"${config.smtp.fromName}" <${config.smtp.from}>`, to, subject, text, replyTo: replyTo || undefined })
    .catch(e => console.warn('Email failed:', e.message))
}

// ---------------------------------------------------------------- Razorpay (online renewals; optional)
export const razorpay = {
  get enabled() { return !!(config.razorpay.keyId && config.razorpay.keySecret) },
  async createOrder(amountMinor, currency, receipt) {
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString('base64') },
      body: JSON.stringify({ amount: amountMinor, currency, receipt }),
    })
    const body = await res.json()
    if (!res.ok) throw new Error('Razorpay order failed: ' + JSON.stringify(body))
    return body.id
  },
  verify(orderId, paymentId, signature) {
    if (!this.enabled || !signature) return false
    const expected = crypto.createHmac('sha256', config.razorpay.keySecret).update(`${orderId}|${paymentId}`).digest('hex')
    const a = Buffer.from(expected), b = Buffer.from(String(signature).toLowerCase())
    return a.length === b.length && crypto.timingSafeEqual(a, b)
  },
}

// ---------------------------------------------------------------- Domain ownership check (TXT record)
export const TXT_PREFIX = '_polytrade'
export async function verifyDomainTxt(domain, token) {
  try {
    const records = (await dns.resolveTxt(`${TXT_PREFIX}.${domain}`)).map(r => r.join(''))
    if (records.some(v => v.trim() === token)) return { ok: true, message: 'Domain verified.' }
    return { ok: false, message: 'TXT record found but the value does not match.' }
  } catch (e) {
    if (e.code === 'ENOTFOUND' || e.code === 'ENODATA')
      return { ok: false, message: `No TXT record found at ${TXT_PREFIX}.${domain} yet. DNS changes can take up to a few hours.` }
    return { ok: false, message: 'DNS lookup failed: ' + e.message }
  }
}

// ---------------------------------------------------------------- Images
export const uploadsDir = path.join(config.dataDir, 'uploads')
fs.mkdirSync(uploadsDir, { recursive: true })
const SIGNATURES = {
  '.jpg': [[0xff, 0xd8, 0xff]], '.jpeg': [[0xff, 0xd8, 0xff]], '.png': [[0x89, 0x50, 0x4e, 0x47]],
  '.webp': [[0x52, 0x49, 0x46, 0x46]], '.gif': [[0x47, 0x49, 0x46, 0x38]],
}
/** Checks the file really is an image, saves it under uploads/{tenantId}/ and returns its public path. */
export function saveImage(tenantId, file) {
  const ext = path.extname(file.originalname || '').toLowerCase()
  const sigs = SIGNATURES[ext]
  if (!sigs) return { error: 'Only JPG, PNG, WEBP or GIF images are allowed.' }
  if (!sigs.some(sig => sig.every((b, i) => file.buffer[i] === b))) return { error: 'File content is not a valid image.' }
  const dir = path.join(uploadsDir, String(tenantId))
  fs.mkdirSync(dir, { recursive: true })
  const name = randomToken(8) + ext
  fs.writeFileSync(path.join(dir, name), file.buffer)
  return { path: `/uploads/${tenantId}/${name}` }
}
export function deleteImage(publicPath) {
  if (!publicPath?.startsWith('/uploads/')) return
  const full = path.resolve(uploadsDir, publicPath.slice('/uploads/'.length))
  if (full.startsWith(path.resolve(uploadsDir) + path.sep) && fs.existsSync(full)) fs.unlinkSync(full)
}

// ---------------------------------------------------------------- Subscriptions
/** Adds paid years. Renewing before expiry stacks on top of the remaining time. */
export function extendSubscription(tenant, plan, years, amount, method, reference, notes) {
  const now = nowIso()
  const start = !tenant.isTrial && tenant.subscriptionEndsAt > now ? tenant.subscriptionEndsAt : now
  const end = addYears(start, years)
  tx(() => {
    update('tenants', { planId: plan.id, subscriptionEndsAt: end, isTrial: 0 }, 'id = ?', tenant.id)
    insert('subscriptionPayments', { tenantId: tenant.id, planId: plan.id, periodStart: start, periodEnd: end, amount, currency: plan.currency,
      method, reference: reference || null, notes: notes || null, createdAt: now })
  })
  invalidateTenant(tenant)
  return end
}

export const DEFAULT_CATEGORIES = ['PP (Polypropylene)', 'HDPE', 'LDPE', 'LLDPE', 'PVC', 'PET', 'ABS', 'PS / HIPS', 'Nylon (PA)', 'Engineering Plastics']

/** Creates a customer website: tenant, admin login, starter profile, default categories, first subscription record. */
export function createTenant({ company, slug, ownerName, email, phone, password, plan, endsAt, isTrial, amount = 0, method, reference }) {
  const now = nowIso()
  const id = tx(() => {
    const tenantId = insert('tenants', { slug, name: company, ownerEmail: email, ownerPhone: phone || null, planId: plan.id,
      subscriptionEndsAt: endsAt, isTrial: isTrial ? 1 : 0, isSuspended: 0, customDomainVerified: 0,
      domainVerifyToken: 'pt-' + randomToken(12), createdAt: now })
    insert('users', { tenantId, email, name: ownerName || company, role: 'TenantAdmin', passwordHash: bcrypt.hashSync(password, 10), createdAt: now })
    insert('siteProfiles', {
      tenantId, companyName: company, tagline: 'Virgin & Recycled Plastic Raw Materials',
      heroTitle: 'Trusted Supplier of Virgin & Recycled Polymers',
      heroSubtitle: 'Consistent quality PP, HDPE, LDPE, LLDPE, PVC, PET and engineering plastics, delivered on time for manufacturers across industries.',
      aboutText: `${company} is a trader and supplier of plastic raw materials. We supply prime virgin polymers from leading producers and quality-tested recycled granules, helping manufacturers reduce cost and environmental impact.`,
      email, phone: phone || null, whatsApp: phone || null, notifyEmail: email,
      industries: 'Packaging\nAutomotive\nPipes & Fittings\nHousehold Products\nAgriculture\nTextiles & Fibre\nElectrical\nConstruction',
    })
    DEFAULT_CATEGORIES.forEach((c, i) => insert('categories', { tenantId, name: c, slug: slugify(c), sortOrder: i }))
    insert('subscriptionPayments', { tenantId, planId: plan.id, periodStart: now, periodEnd: endsAt, amount, currency: plan.currency,
      method: method || (isTrial ? 'Trial' : 'Manual'), reference: reference || null, createdAt: now })
    return tenantId
  })
  invalidateTenant({ slug })
  return id
}

export const getPlan = (id) => {
  const p = get('SELECT * FROM plans WHERE id = ?', id)
  return p && { ...p, allowCustomDomain: !!p.allowCustomDomain, isActive: !!p.isActive }
}
export { run }
