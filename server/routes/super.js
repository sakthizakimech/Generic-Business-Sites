import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { all, get, insert, run, update } from '../db.js'
import { requireSuper } from '../auth.js'
import { addDays, addYears, bad, bools, clean, isEmail, isValidSlug, normalizeDomain, notFound, nowIso, randomToken } from '../util.js'
import { defaultUrl, invalidateTenant, loadTenant, siteUrl } from '../tenancy.js'
import { createTenant, extendSubscription, getPlan } from '../services.js'
import { BUSINESS_TYPES, typeList } from '../businessTypes.js'

const r = Router()
export default r
r.use(requireSuper)
const TENANT_BOOLS = ['isTrial', 'isSuspended', 'customDomainVerified']

r.get('/business-types', (req, res) => res.json(typeList()))

r.get('/stats', (req, res) => {
  const now = nowIso(), in30 = addDays(now, 30), yearStart = now.slice(0, 4) + '-01-01'
  const n = (sql, ...p) => get(sql, ...p).n
  res.json({
    tenants: n('SELECT COUNT(*) AS n FROM tenants'),
    active: n('SELECT COUNT(*) AS n FROM tenants WHERE isSuspended = 0 AND isTrial = 0 AND subscriptionEndsAt >= ?', now),
    trials: n('SELECT COUNT(*) AS n FROM tenants WHERE isTrial = 1 AND subscriptionEndsAt >= ?', now),
    expired: n('SELECT COUNT(*) AS n FROM tenants WHERE subscriptionEndsAt < ?', now),
    suspended: n('SELECT COUNT(*) AS n FROM tenants WHERE isSuspended = 1'),
    expiringIn30: all('SELECT id, name, slug, subscriptionEndsAt, isTrial FROM tenants WHERE subscriptionEndsAt >= ? AND subscriptionEndsAt < ? ORDER BY subscriptionEndsAt', now, in30)
      .map(x => bools(x, 'isTrial')),
    revenueThisYear: get(`SELECT IFNULL(SUM(amount),0) AS s FROM subscriptionPayments WHERE method <> 'Trial' AND createdAt >= ?`, yearStart).s,
    revenueTotal: get(`SELECT IFNULL(SUM(amount),0) AS s FROM subscriptionPayments WHERE method <> 'Trial'`).s,
    recentPayments: all(`SELECT s.id, t.name AS tenant, s.amount, s.currency, s.method, s.createdAt FROM subscriptionPayments s
      JOIN tenants t ON t.id = s.tenantId WHERE s.method <> 'Trial' ORDER BY s.createdAt DESC LIMIT 8`),
  })
})

r.get('/tenants', (req, res) => {
  const now = nowIso(), where = ['1=1'], params = []
  if (req.query.search) {
    const s = '%' + String(req.query.search).toLowerCase() + '%'
    where.push(`(LOWER(t.name) LIKE ? OR t.slug LIKE ? OR LOWER(t.ownerEmail) LIKE ? OR IFNULL(t.customDomain,'') LIKE ?)`); params.push(s, s, s, s)
  }
  const st = { active: 't.isSuspended = 0 AND t.isTrial = 0 AND t.subscriptionEndsAt >= ?', trial: 't.isTrial = 1 AND t.subscriptionEndsAt >= ?',
    expired: 't.subscriptionEndsAt < ?', suspended: 't.isSuspended = 1' }[req.query.status]
  if (st) { where.push(st); if (st.includes('?')) params.push(now) }
  const rows = all(`SELECT t.*, p.name AS plan,
      (SELECT COUNT(*) FROM products x WHERE x.tenantId = t.id) AS products,
      (SELECT COUNT(*) FROM enquiries x WHERE x.tenantId = t.id) AS enquiries
    FROM tenants t JOIN plans p ON p.id = t.planId WHERE ${where.join(' AND ')} ORDER BY t.createdAt DESC`, ...params)
  res.json(rows.map(t => { const b = bools(t, ...TENANT_BOOLS); delete b.domainVerifyToken; return { ...b, url: siteUrl(b) } }))
})

r.get('/check-slug', (req, res) => {
  const slug = String(req.query.slug || '').trim().toLowerCase()
  res.json({ available: isValidSlug(slug) && !get('SELECT 1 FROM tenants WHERE slug = ?', slug) })
})

/** Onboard a new customer website. */
r.post('/tenants', (req, res) => {
  const b = req.body || {}
  const company = clean(b.companyName, 150)
  const slug = String(b.slug || '').trim().toLowerCase()
  const email = String(b.email || '').trim().toLowerCase()
  if (!company) throw bad('Company name is required.')
  if (!isValidSlug(slug)) throw bad('Web address must be 3-40 letters, numbers or hyphens (and not a reserved word).')
  if (get('SELECT 1 FROM tenants WHERE slug = ?', slug)) throw bad('That web address is already taken.')
  if (!isEmail(email)) throw bad('Valid email required.')
  if (String(b.password || '').length < 8) throw bad('Password must be at least 8 characters.')
  const plan = getPlan(Number(b.planId))
  if (!plan) throw bad('Choose a plan.')
  if (!BUSINESS_TYPES[b.businessType]) throw bad('Choose the type of business.')
  let domain = null
  if (clean(b.customDomain)) {
    domain = normalizeDomain(b.customDomain)
    if (!domain) throw bad('Domain should look like yourbusiness.com')
    if (get('SELECT 1 FROM tenants WHERE customDomain = ?', domain)) throw bad('That domain is already used by another customer.')
  }
  const years = Math.min(Math.max(Number(b.years) || 1, 1), 10)
  const trial = !!b.trial
  const id = createTenant({
    businessType: b.businessType, company, slug, ownerName: clean(b.ownerName, 100), email, phone: clean(b.phone, 40), password: b.password, plan,
    endsAt: trial ? addDays(nowIso(), config.trialDays) : addYears(nowIso(), years), isTrial: trial,
    amount: trial ? 0 : (b.amount === null || b.amount === undefined || b.amount === '' ? plan.priceYearly * years : Number(b.amount)),
    method: trial ? 'Trial' : 'Manual', reference: trial ? null : clean(b.reference, 200),
  })
  if (domain) { update('tenants', { customDomain: domain, customDomainVerified: !!b.domainVerified }, 'id = ?', id); invalidateTenant() }
  update('siteProfiles', { address: clean(b.address, 500), gstNo: clean(b.gstNo, 30)?.toUpperCase() ?? null,
    ...(clean(b.whatsApp) ? { whatsApp: clean(b.whatsApp, 40) } : {}) }, 'tenantId = ?', id)
  const t = loadTenant(id)
  res.json({ id, url: siteUrl(t), adminUrl: siteUrl(t) + '/admin' })
})

r.get('/tenants/:id', (req, res) => {
  const t = loadTenant(Number(req.params.id))
  if (!t) throw notFound()
  res.json({
    tenant: { ...t, plan: getPlan(t.planId) }, url: siteUrl(t), defaultUrl: defaultUrl(t), cnameTarget: config.cnameTarget,
    payments: all(`SELECT s.id, p.name AS plan, s.periodStart, s.periodEnd, s.amount, s.currency, s.method, s.reference, s.notes, s.createdAt
      FROM subscriptionPayments s JOIN plans p ON p.id = s.planId WHERE s.tenantId = ? ORDER BY s.createdAt DESC`, t.id),
    users: all('SELECT id, name, email FROM users WHERE tenantId = ?', t.id),
  })
})

r.put('/tenants/:id', (req, res) => {
  const t = loadTenant(Number(req.params.id))
  if (!t) throw notFound()
  const b = req.body || {}
  if (!getPlan(Number(b.planId))) throw bad('Unknown plan.')
  const ends = b.subscriptionEndsAt ? new Date(b.subscriptionEndsAt) : null
  update('tenants', {
    name: clean(b.name, 150) || t.name, ownerEmail: clean(b.ownerEmail, 200)?.toLowerCase() || t.ownerEmail, ownerPhone: clean(b.ownerPhone, 40),
    planId: Number(b.planId), isSuspended: !!b.isSuspended,
    ...(BUSINESS_TYPES[b.businessType] ? { businessType: b.businessType } : {}),
    ...(ends && !isNaN(ends) ? { subscriptionEndsAt: ends.toISOString() } : {}),
  }, 'id = ?', t.id)
  invalidateTenant(t)
  res.json({ ok: true })
})

/** Record a UPI / bank / cash payment and extend the subscription. */
r.post('/tenants/:id/payments', (req, res) => {
  const t = loadTenant(Number(req.params.id)), plan = getPlan(Number(req.body?.planId))
  if (!t || !plan) throw notFound()
  const amount = Number(req.body?.amount) || 0
  if (amount < 0) throw bad('Amount cannot be negative.')
  const endsAt = extendSubscription(t, plan, Math.min(Math.max(Number(req.body?.years) || 1, 1), 10), amount, 'Manual',
    clean(req.body?.reference, 200), clean(req.body?.notes, 1000))
  res.json({ ok: true, endsAt })
})

r.post('/tenants/:id/reset-password', (req, res) => {
  const pw = String(req.body?.password || '')
  if (pw.length < 8) throw bad('Password must be at least 8 characters.')
  const u = get('SELECT id, email FROM users WHERE tenantId = ? ORDER BY id LIMIT 1', Number(req.params.id))
  if (!u) throw notFound()
  update('users', { passwordHash: bcrypt.hashSync(pw, 10) }, 'id = ?', u.id)
  res.json({ ok: true, email: u.email })
})

/** Super user sets, changes or removes a customer's own domain. */
r.put('/tenants/:id/domain', (req, res) => {
  const t = loadTenant(Number(req.params.id))
  if (!t) throw notFound()
  invalidateTenant(t)
  if (!clean(req.body?.domain)) {
    update('tenants', { customDomain: null, customDomainVerified: 0 }, 'id = ?', t.id)
  } else {
    const d = normalizeDomain(req.body.domain)
    if (!d) throw bad('Domain should look like yourbusiness.com')
    if (d === config.domain || d.endsWith('.' + config.domain)) throw bad('That domain belongs to the platform.')
    if (get('SELECT 1 FROM tenants WHERE customDomain = ? AND id <> ?', d, t.id)) throw bad('That domain is already used by another customer.')
    update('tenants', { customDomain: d, customDomainVerified: !!req.body.verified,
      ...(t.customDomain !== d ? { domainVerifyToken: 'pt-' + randomToken(12) } : {}) }, 'id = ?', t.id)
  }
  res.json({ ok: true })
})

// ---------------------------------------------------------------- Plans
r.get('/plans', (req, res) => {
  res.json(all('SELECT p.*, (SELECT COUNT(*) FROM tenants t WHERE t.planId = p.id) AS tenants FROM plans p ORDER BY sortOrder')
    .map(p => bools(p, 'allowCustomDomain', 'isActive')))
})
function planFields(b = {}) {
  const name = clean(b.name, 100)
  if (!name) throw bad('Name is required.')
  return { name, description: clean(b.description, 500), priceYearly: Math.max(0, Number(b.priceYearly) || 0),
    currency: (clean(b.currency, 3) || 'INR').toUpperCase(), maxProducts: Math.max(0, Number(b.maxProducts) || 0),
    allowCustomDomain: !!b.allowCustomDomain, features: clean(b.features, 3000), isActive: b.isActive !== false, sortOrder: Number(b.sortOrder) || 0 }
}
r.post('/plans', (req, res) => { const id = insert('plans', planFields(req.body)); res.json(getPlan(id)) })
r.put('/plans/:id', (req, res) => {
  if (!update('plans', planFields(req.body), 'id = ?', Number(req.params.id))) throw notFound()
  res.json(getPlan(Number(req.params.id)))
})
