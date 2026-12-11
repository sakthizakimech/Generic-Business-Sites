import { Router } from 'express'
import multer from 'multer'
import { config } from '../config.js'
import { all, get, insert, run, tx, update } from '../db.js'
import { requireAdmin } from '../auth.js'
import { bad, bools, clean, isEmail, normalizeDomain, notFound, nowIso, randomToken, slugify, specsOf } from '../util.js'
import { defaultUrl, invalidateTenant, isActive, loadTenant, siteUrl } from '../tenancy.js'
import { FONTS, THEMES, appearance, businessType, fontsUrl, isFont, isTheme } from '../businessTypes.js'
import { TXT_PREFIX, deleteImage, extendSubscription, getPlan, razorpay, saveImage, verifyDomainTxt } from '../services.js'

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 10 } })
const r = Router()
export default r
r.use(requireAdmin)
const tid = (req) => req.site.tenant.id

// ================================================================ Categories
function uniqueSlug(table, tenantId, base, exceptId = 0) {
  base = base || 'item'
  let slug = base, n = 2
  while (get(`SELECT 1 FROM ${table} WHERE tenantId = ? AND slug = ? AND id <> ?`, tenantId, slug, exceptId)) slug = `${base}-${n++}`
  return slug
}

r.get('/categories', (req, res) => {
  res.json(all(`SELECT c.id, c.name, c.slug, c.description, c.sortOrder, (SELECT COUNT(*) FROM products p WHERE p.categoryId = c.id) AS count
    FROM categories c WHERE c.tenantId = ? ORDER BY c.sortOrder, c.name`, tid(req)))
})
r.post('/categories', (req, res) => {
  const name = clean(req.body?.name, 100)
  if (!name) throw bad('Name is required.')
  const id = insert('categories', { tenantId: tid(req), name, slug: uniqueSlug('categories', tid(req), slugify(name)),
    description: clean(req.body?.description, 1000), sortOrder: Number(req.body?.sortOrder) || 0 })
  res.json(get('SELECT * FROM categories WHERE id = ?', id))
})
r.put('/categories/:id', (req, res) => {
  const c = get('SELECT * FROM categories WHERE id = ? AND tenantId = ?', Number(req.params.id), tid(req))
  if (!c) throw notFound()
  const name = clean(req.body?.name, 100)
  if (!name) throw bad('Name is required.')
  update('categories', { name, description: clean(req.body?.description, 1000), sortOrder: Number(req.body?.sortOrder) || 0,
    slug: name !== c.name ? uniqueSlug('categories', tid(req), slugify(name), c.id) : c.slug }, 'id = ? AND tenantId = ?', c.id, tid(req))
  res.json(get('SELECT * FROM categories WHERE id = ?', c.id))
})
r.delete('/categories/:id', (req, res) => {
  if (!run('DELETE FROM categories WHERE id = ? AND tenantId = ?', Number(req.params.id), tid(req)).changes) throw notFound()
  res.json({ ok: true })
})

// ================================================================ Products
const PRODUCT_BOOLS = ['isFeatured', 'isActive']

r.get('/products', (req, res) => {
  const where = ['p.tenantId = ?'], params = [tid(req)]
  const { search, type, categoryId } = req.query
  if (type) { where.push('p.type = ?'); params.push(String(type)) }
  if (categoryId) { where.push('p.categoryId = ?'); params.push(Number(categoryId)) }
  if (search) { const s = '%' + String(search).toLowerCase() + '%'; where.push(`(LOWER(p.name) LIKE ? OR LOWER(IFNULL(p.specs,'')) LIKE ?)`); params.push(s, s) }
  const items = all(`SELECT p.id, p.name, p.slug, p.type, p.specs, p.isActive, p.isFeatured, p.viewCount, p.updatedAt, c.name AS category,
      (SELECT filePath FROM productImages i WHERE i.productId = p.id ORDER BY i.sortOrder LIMIT 1) AS image
    FROM products p LEFT JOIN categories c ON c.id = p.categoryId WHERE ${where.join(' AND ')} ORDER BY p.updatedAt DESC`, ...params)
    .map(x => ({ ...bools(x, ...PRODUCT_BOOLS), specs: specsOf(x.specs).slice(0, 2) }))
  res.json({ items, limit: req.site.tenant.maxProducts, used: get('SELECT COUNT(*) AS n FROM products WHERE tenantId = ?', tid(req)).n })
})

r.get('/products/:id', (req, res) => {
  const p = get('SELECT * FROM products WHERE id = ? AND tenantId = ?', Number(req.params.id), tid(req))
  if (!p) throw notFound()
  res.json({ ...bools(p, ...PRODUCT_BOOLS), specs: specsOf(p.specs), images: all('SELECT id, filePath, sortOrder FROM productImages WHERE productId = ? ORDER BY sortOrder', p.id) })
})

function productFields(req, existing) {
  const b = req.body || {}
  const name = clean(b.name, 150)
  const bt = businessType(req.site.tenant.businessType)
  if (!name) throw bad('Name is required.')
  let type = clean(b.type, 50) || ''
  if (bt.variants) {
    if (!bt.variants.options.some(o => o.value === type)) throw bad(`Please choose the ${bt.variants.label.toLowerCase()}.`)
  } else type = ''
  const specs = (Array.isArray(b.specs) ? b.specs : []).slice(0, 30)
    .map(x => ({ label: clean(x?.label, 60), value: clean(x?.value, 300) })).filter(x => x.label && x.value)
  const categoryId = b.categoryId ? Number(b.categoryId) : null
  if (categoryId && !get('SELECT 1 FROM categories WHERE id = ? AND tenantId = ?', categoryId, tid(req))) throw bad('Unknown category.')
  return {
    name, type, categoryId, specs: JSON.stringify(specs),
    slug: !existing || existing.name !== name ? uniqueSlug('products', tid(req), slugify(name) || 'product', existing?.id || 0) : existing.slug,
    applications: clean(b.applications, 1000), price: clean(b.price, 100),
    shortDescription: clean(b.shortDescription, 300), description: clean(b.description, 8000),
    isFeatured: !!b.isFeatured, isActive: b.isActive !== false, updatedAt: nowIso(),
  }
}

r.post('/products', (req, res) => {
  const max = req.site.tenant.maxProducts
  if (max > 0 && get('SELECT COUNT(*) AS n FROM products WHERE tenantId = ?', tid(req)).n >= max)
    throw bad(`Your plan allows ${max} items. Please contact us to upgrade.`)
  const id = insert('products', { tenantId: tid(req), ...productFields(req, null), viewCount: 0, createdAt: nowIso() })
  const p = get('SELECT * FROM products WHERE id = ?', id)
  res.json({ ...bools(p, ...PRODUCT_BOOLS), specs: specsOf(p.specs) })
})
r.put('/products/:id', (req, res) => {
  const p = get('SELECT * FROM products WHERE id = ? AND tenantId = ?', Number(req.params.id), tid(req))
  if (!p) throw notFound()
  update('products', productFields(req, p), 'id = ? AND tenantId = ?', p.id, tid(req))
  const saved = get('SELECT * FROM products WHERE id = ?', p.id)
  res.json({ ...bools(saved, ...PRODUCT_BOOLS), specs: specsOf(saved.specs) })
})
r.delete('/products/:id', (req, res) => {
  const id = Number(req.params.id)
  const imgs = all('SELECT filePath FROM productImages WHERE productId = ? AND tenantId = ?', id, tid(req))
  if (!run('DELETE FROM products WHERE id = ? AND tenantId = ?', id, tid(req)).changes) throw notFound()
  imgs.forEach(i => deleteImage(i.filePath))
  res.json({ ok: true })
})

r.post('/products/:id/images', upload.array('files', 10), (req, res) => {
  const p = get('SELECT id FROM products WHERE id = ? AND tenantId = ?', Number(req.params.id), tid(req))
  if (!p) throw notFound()
  const existing = all('SELECT sortOrder FROM productImages WHERE productId = ?', p.id)
  if (existing.length + (req.files?.length || 0) > 10) throw bad('A product can have up to 10 images.')
  let order = existing.length ? Math.max(...existing.map(e => e.sortOrder)) + 1 : 0
  const errors = []
  for (const f of req.files || []) {
    const saved = saveImage(tid(req), f)
    if (saved.error) { errors.push(`${f.originalname}: ${saved.error}`); continue }
    insert('productImages', { tenantId: tid(req), productId: p.id, filePath: saved.path, sortOrder: order++ })
  }
  update('products', { updatedAt: nowIso() }, 'id = ?', p.id)
  res.json({ images: all('SELECT id, filePath, sortOrder FROM productImages WHERE productId = ? ORDER BY sortOrder', p.id), errors })
})
r.delete('/products/:id/images/:imageId', (req, res) => {
  const img = get('SELECT * FROM productImages WHERE id = ? AND productId = ? AND tenantId = ?', Number(req.params.imageId), Number(req.params.id), tid(req))
  if (!img) throw notFound()
  run('DELETE FROM productImages WHERE id = ?', img.id)
  deleteImage(img.filePath)
  res.json({ ok: true })
})
r.post('/products/:id/images/:imageId/primary', (req, res) => {
  const imgs = all('SELECT id FROM productImages WHERE productId = ? AND tenantId = ? ORDER BY sortOrder', Number(req.params.id), tid(req))
  const target = imgs.find(i => i.id === Number(req.params.imageId))
  if (!target) throw notFound()
  const ordered = [target, ...imgs.filter(i => i !== target)]
  tx(() => ordered.forEach((img, n) => run('UPDATE productImages SET sortOrder = ? WHERE id = ?', n, img.id)))
  res.json({ ok: true })
})

// ================================================================ Customers (the admin's own buyers)
r.get('/customers', (req, res) => {
  const where = ['c.tenantId = ?'], params = [tid(req)]
  if (req.query.search) {
    const s = '%' + String(req.query.search).toLowerCase() + '%'
    where.push(`(LOWER(c.companyName) LIKE ? OR LOWER(IFNULL(c.contactPerson,'')) LIKE ? OR LOWER(IFNULL(c.email,'')) LIKE ? OR IFNULL(c.phone,'') LIKE ? OR LOWER(IFNULL(c.city,'')) LIKE ?)`)
    params.push(s, s, s, s, s)
  }
  res.json(all(`SELECT c.*, (SELECT COUNT(*) FROM enquiries e WHERE e.customerId = c.id) AS enquiries FROM customers c
    WHERE ${where.join(' AND ')} ORDER BY c.companyName`, ...params).map(x => bools(x, 'showOnWebsite')))
})
r.get('/customers/:id', (req, res) => {
  const c = get('SELECT * FROM customers WHERE id = ? AND tenantId = ?', Number(req.params.id), tid(req))
  if (!c) throw notFound()
  const enquiries = all(`SELECT e.id, e.createdAt, e.status, e.message, e.quantity, p.name AS product FROM enquiries e
    LEFT JOIN products p ON p.id = e.productId WHERE e.customerId = ? AND e.tenantId = ? ORDER BY e.createdAt DESC`, c.id, tid(req))
  res.json({ customer: bools(c, 'showOnWebsite'), enquiries })
})
function customerFields(b = {}) {
  const companyName = clean(b.companyName, 200)
  if (!companyName) throw bad('Company name is required.')
  return { companyName, contactPerson: clean(b.contactPerson, 120), email: clean(b.email, 200)?.toLowerCase() ?? null, phone: clean(b.phone, 40),
    gstNo: clean(b.gstNo, 30)?.toUpperCase() ?? null, city: clean(b.city, 80), country: clean(b.country, 80), notes: clean(b.notes, 4000),
    showOnWebsite: !!b.showOnWebsite }
}
r.post('/customers', (req, res) => {
  const id = insert('customers', { tenantId: tid(req), ...customerFields(req.body), createdAt: nowIso() })
  res.json(bools(get('SELECT * FROM customers WHERE id = ?', id), 'showOnWebsite'))
})
r.put('/customers/:id', (req, res) => {
  if (!update('customers', customerFields(req.body), 'id = ? AND tenantId = ?', Number(req.params.id), tid(req))) throw notFound()
  res.json(bools(get('SELECT * FROM customers WHERE id = ?', Number(req.params.id)), 'showOnWebsite'))
})
r.delete('/customers/:id', (req, res) => {
  if (!run('DELETE FROM customers WHERE id = ? AND tenantId = ?', Number(req.params.id), tid(req)).changes) throw notFound()
  res.json({ ok: true })
})

// ================================================================ Enquiries
const STATUSES = ['New', 'Contacted', 'Quoted', 'Closed']
function enquiryQuery(req) {
  const where = ['e.tenantId = ?'], params = [tid(req)]
  if (req.query.status) { where.push('e.status = ?'); params.push(String(req.query.status)) }
  if (req.query.search) {
    const s = '%' + String(req.query.search).toLowerCase() + '%'
    where.push(`(LOWER(e.name) LIKE ? OR LOWER(IFNULL(e.company,'')) LIKE ? OR LOWER(IFNULL(e.email,'')) LIKE ? OR IFNULL(e.phone,'') LIKE ? OR LOWER(IFNULL(e.message,'')) LIKE ?)`)
    params.push(s, s, s, s, s)
  }
  return { sql: `FROM enquiries e LEFT JOIN products p ON p.id = e.productId LEFT JOIN customers c ON c.id = e.customerId
    WHERE ${where.join(' AND ')} ORDER BY e.createdAt DESC`, params }
}
r.get('/enquiries', (req, res) => {
  const q = enquiryQuery(req)
  res.json(all(`SELECT e.id, e.name, e.company, e.email, e.phone, e.quantity, e.message, e.status, e.adminNotes, e.createdAt, e.customerId,
    p.name AS product, p.slug AS productSlug, c.companyName AS customer ${q.sql} LIMIT 1000`, ...q.params))
})
r.put('/enquiries/:id', (req, res) => {
  if (!STATUSES.includes(req.body?.status)) throw bad('Invalid status.')
  if (!update('enquiries', { status: req.body.status, adminNotes: clean(req.body.adminNotes, 4000) }, 'id = ? AND tenantId = ?', Number(req.params.id), tid(req))) throw notFound()
  res.json({ ok: true })
})
r.delete('/enquiries/:id', (req, res) => {
  if (!run('DELETE FROM enquiries WHERE id = ? AND tenantId = ?', Number(req.params.id), tid(req)).changes) throw notFound()
  res.json({ ok: true })
})
/** Creates a customer from an enquiry (or links the existing one with the same email/phone). */
r.post('/enquiries/:id/convert', (req, res) => {
  const e = get('SELECT * FROM enquiries WHERE id = ? AND tenantId = ?', Number(req.params.id), tid(req))
  if (!e) throw notFound()
  const match = `tenantId = ? AND ((? IS NOT NULL AND email = ?) OR (? IS NOT NULL AND phone = ?))`
  let c = get(`SELECT id FROM customers WHERE ${match} LIMIT 1`, tid(req), e.email, e.email?.toLowerCase(), e.phone, e.phone)
  const customerId = c?.id ?? insert('customers', { tenantId: tid(req), companyName: e.company || e.name, contactPerson: e.name,
    email: e.email?.toLowerCase() ?? null, phone: e.phone, showOnWebsite: 0, createdAt: nowIso() })
  run(`UPDATE enquiries SET customerId = ? WHERE tenantId = ? AND (id = ? OR (? IS NOT NULL AND email = ?) OR (? IS NOT NULL AND phone = ?))`,
    customerId, tid(req), e.id, e.email, e.email, e.phone, e.phone)
  res.json({ customerId })
})
r.get('/enquiries/export', (req, res) => {
  const q = enquiryQuery(req)
  const rows = all(`SELECT e.createdAt, e.name, e.company, e.email, e.phone, p.name AS product, e.quantity, e.message, e.status, e.adminNotes ${q.sql}`, ...q.params)
  const csv = (v) => { v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"' }
  const lines = ['Date,Name,Company,Email,Phone,Product,Quantity,Message,Status,Notes',
    ...rows.map(r => [r.createdAt.slice(0, 16).replace('T', ' '), r.name, r.company, r.email, r.phone, r.product, r.quantity, r.message, r.status, r.adminNotes].map(csv).join(','))]
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="enquiries-${new Date().toISOString().slice(0, 10)}.csv"`)
  res.send('﻿' + lines.join('\n'))
})

// ================================================================ Dashboard
r.get('/dashboard', (req, res) => {
  const t = req.site.tenant, id = t.id
  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  const monthStart = today.slice(0, 8) + '01'
  const since = new Date(Date.parse(today) - 29 * 86400000).toISOString().slice(0, 10)
  const count = (sql, ...p) => get(sql, ...p).n
  const daily = all(`SELECT substr(visitedAt, 1, 10) AS day, COUNT(*) AS count FROM visits WHERE tenantId = ? AND visitedAt >= ? GROUP BY day`, id, since)
  res.json({
    visits: {
      today: count('SELECT COUNT(*) AS n FROM visits WHERE tenantId = ? AND visitedAt >= ?', id, today),
      month: count('SELECT COUNT(*) AS n FROM visits WHERE tenantId = ? AND visitedAt >= ?', id, monthStart),
      total: count('SELECT COUNT(*) AS n FROM visits WHERE tenantId = ?', id),
      uniqueToday: count('SELECT COUNT(DISTINCT ipHash) AS n FROM visits WHERE tenantId = ? AND visitedAt >= ?', id, today),
      daily: Array.from({ length: 30 }, (_, i) => {
        const day = new Date(Date.parse(since) + i * 86400000).toISOString().slice(0, 10)
        return { day, count: daily.find(d => d.day === day)?.count || 0 }
      }),
      devices: all('SELECT device, COUNT(*) AS count FROM visits WHERE tenantId = ? AND visitedAt >= ? GROUP BY device', id, since),
    },
    products: {
      total: count('SELECT COUNT(*) AS n FROM products WHERE tenantId = ?', id),
      active: count('SELECT COUNT(*) AS n FROM products WHERE tenantId = ? AND isActive = 1', id),
      byType: all(`SELECT type, COUNT(*) AS count FROM products WHERE tenantId = ? AND type <> '' GROUP BY type ORDER BY type`, id),
      top: all('SELECT id, name, slug, viewCount AS views FROM products WHERE tenantId = ? ORDER BY viewCount DESC LIMIT 5', id),
    },
    enquiries: {
      new: count(`SELECT COUNT(*) AS n FROM enquiries WHERE tenantId = ? AND status = 'New'`, id),
      month: count('SELECT COUNT(*) AS n FROM enquiries WHERE tenantId = ? AND createdAt >= ?', id, monthStart),
      total: count('SELECT COUNT(*) AS n FROM enquiries WHERE tenantId = ?', id),
      recent: all(`SELECT e.id, e.name, e.company, e.status, e.createdAt, p.name AS product FROM enquiries e LEFT JOIN products p ON p.id = e.productId
        WHERE e.tenantId = ? ORDER BY e.createdAt DESC LIMIT 6`, id),
    },
    customers: count('SELECT COUNT(*) AS n FROM customers WHERE tenantId = ?', id),
    subscription: { plan: t.planName, endsAt: t.subscriptionEndsAt, isTrial: t.isTrial,
      daysLeft: Math.ceil((Date.parse(t.subscriptionEndsAt) - Date.now()) / 86400000), active: isActive(t) },
    siteUrl: siteUrl(t),
  })
})

// ================================================================ Website settings
r.get('/profile', (req, res) => res.json(get('SELECT * FROM siteProfiles WHERE tenantId = ?', tid(req))))
/** Themes and fonts the customer can pick from, plus a stylesheet that loads every font for the preview. */
r.get('/appearance-options', (req, res) => res.json({ themes: THEMES, fonts: FONTS, previewFontsUrl: fontsUrl(FONTS.map(f => f.name)) }))
r.put('/profile', (req, res) => {
  const b = req.body || {}
  const companyName = clean(b.companyName, 150)
  if (!companyName) throw bad('Company name is required.')
  if (!/^#[0-9a-fA-F]{6}$/.test(b.primaryColor || '')) throw bad('Colour must look like #0b5cad.')
  const url = (u) => { u = clean(u, 500); return u && /^https?:\/\//.test(u) ? u : null }
  const int = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Math.max(0, Math.round(Number(v))))
  const map = url(b.mapEmbedUrl)
  update('siteProfiles', {
    companyName, tagline: clean(b.tagline, 200), heroTitle: clean(b.heroTitle, 200), heroSubtitle: clean(b.heroSubtitle, 500),
    aboutText: clean(b.aboutText, 8000), mission: clean(b.mission, 2000), primaryColor: b.primaryColor,
    phone: clean(b.phone, 40), whatsApp: clean(b.whatsApp, 40), email: clean(b.email, 200), address: clean(b.address, 500), gstNo: clean(b.gstNo, 30),
    mapEmbedUrl: map && map.startsWith('https://www.google.com/maps/embed') ? map : null,
    yearsInBusiness: int(b.yearsInBusiness), clientsServed: int(b.clientsServed),
    statValue: clean(b.statValue, 30), statLabel: clean(b.statLabel, 60), highlightsTitle: clean(b.highlightsTitle, 100),
    ctaLabel: clean(b.ctaLabel, 40), openingHours: clean(b.openingHours, 1000),
    theme: isTheme(b.theme) ? b.theme : null, fontHeading: isFont(b.fontHeading) ? b.fontHeading : null, fontBody: isFont(b.fontBody) ? b.fontBody : null,
    certifications: clean(b.certifications, 2000), industries: clean(b.industries, 2000),
    facebookUrl: url(b.facebookUrl), linkedInUrl: url(b.linkedInUrl), instagramUrl: url(b.instagramUrl),
    notifyEmail: clean(b.notifyEmail, 200), metaDescription: clean(b.metaDescription, 300),
  }, 'tenantId = ?', tid(req))
  const saved = get('SELECT * FROM siteProfiles WHERE tenantId = ?', tid(req))
  res.json({ ...saved, appearance: appearance(saved, req.site.tenant.businessType) })
})
r.post('/profile/logo', upload.single('file'), (req, res) => {
  if (!req.file) throw bad('Choose an image.')
  const saved = saveImage(tid(req), req.file)
  if (saved.error) throw bad(saved.error)
  const old = get('SELECT logoPath FROM siteProfiles WHERE tenantId = ?', tid(req))?.logoPath
  update('siteProfiles', { logoPath: saved.path }, 'tenantId = ?', tid(req))
  deleteImage(old)
  res.json({ logoPath: saved.path })
})
r.delete('/profile/logo', (req, res) => {
  deleteImage(get('SELECT logoPath FROM siteProfiles WHERE tenantId = ?', tid(req))?.logoPath)
  update('siteProfiles', { logoPath: null }, 'tenantId = ?', tid(req))
  res.json({ ok: true })
})

// ================================================================ Own domain
function domainInfo(t) {
  return {
    allowed: t.allowCustomDomain, domain: t.customDomain, verified: t.customDomainVerified, defaultUrl: defaultUrl(t),
    records: !t.customDomain ? null : [
      { type: 'TXT', name: `${TXT_PREFIX}.${t.customDomain}`, value: t.domainVerifyToken, purpose: 'Proves you own the domain' },
      { type: 'CNAME', name: `www.${t.customDomain}`, value: config.cnameTarget, purpose: 'Points www to your website' },
      config.serverIp
        ? { type: 'A', name: t.customDomain, value: config.serverIp, purpose: 'Points the bare domain to your website' }
        : { type: 'Forward', name: t.customDomain, value: `https://www.${t.customDomain}`, purpose: 'Forward the bare domain to www (set at your registrar)' },
    ],
  }
}
r.get('/domain', (req, res) => res.json(domainInfo(req.site.tenant)))
r.put('/domain', (req, res) => {
  const t = req.site.tenant
  if (!t.allowCustomDomain) throw bad('Your plan does not include your own domain. Please contact us to upgrade.')
  const d = normalizeDomain(req.body?.domain)
  if (!d) throw bad('Enter a domain like yourbusiness.com')
  if (d === config.domain || d.endsWith('.' + config.domain)) throw bad('That domain belongs to the platform.')
  if (get('SELECT 1 FROM tenants WHERE customDomain = ? AND id <> ?', d, t.id)) throw bad('That domain is already connected to another website.')
  invalidateTenant(t)
  if (t.customDomain !== d) update('tenants', { customDomain: d, customDomainVerified: 0, domainVerifyToken: 'pt-' + randomToken(12) }, 'id = ?', t.id)
  res.json(domainInfo(loadTenant(t.id)))
})
r.post('/domain/verify', async (req, res) => {
  const t = req.site.tenant
  if (!t.customDomain) throw bad('Add a domain first.')
  const { ok, message } = await verifyDomainTxt(t.customDomain, t.domainVerifyToken)
  if (ok) { update('tenants', { customDomainVerified: 1 }, 'id = ?', t.id); invalidateTenant(t) }
  res.json({ ok, message, info: domainInfo(loadTenant(t.id)) })
})
r.delete('/domain', (req, res) => {
  invalidateTenant(req.site.tenant)
  update('tenants', { customDomain: null, customDomainVerified: 0 }, 'id = ?', tid(req))
  res.json(domainInfo(loadTenant(tid(req))))
})

// ================================================================ Subscription
const plansList = () => all('SELECT * FROM plans WHERE isActive = 1 ORDER BY sortOrder, priceYearly').map(p => bools(p, 'allowCustomDomain', 'isActive'))
r.get('/billing', (req, res) => {
  const t = req.site.tenant
  res.json({
    plan: getPlan(t.planId), endsAt: t.subscriptionEndsAt, isTrial: t.isTrial, active: isActive(t),
    daysLeft: Math.ceil((Date.parse(t.subscriptionEndsAt) - Date.now()) / 86400000),
    plans: plansList(),
    history: all(`SELECT s.id, p.name AS plan, s.periodStart, s.periodEnd, s.amount, s.currency, s.method, s.reference, s.createdAt
      FROM subscriptionPayments s JOIN plans p ON p.id = s.planId WHERE s.tenantId = ? ORDER BY s.createdAt DESC`, t.id),
    onlinePayment: razorpay.enabled, manualInstructions: config.manualPaymentInstructions,
    support: { email: config.supportEmail, phone: config.supportPhone },
  })
})
r.post('/billing/order', async (req, res) => {
  if (!razorpay.enabled) throw bad('Online payment is not enabled. Please use the manual payment option.')
  const plan = getPlan(Number(req.body?.planId))
  if (!plan || !plan.isActive) throw bad('Unknown plan.')
  const t = req.site.tenant
  const amount = Math.round(plan.priceYearly * 100)
  const orderId = await razorpay.createOrder(amount, plan.currency, `t${t.id}-${Date.now()}`)
  insert('paymentOrders', { tenantId: t.id, planId: plan.id, gatewayOrderId: orderId, amountMinor: amount, currency: plan.currency, status: 'Created', createdAt: nowIso() })
  const profile = get('SELECT companyName FROM siteProfiles WHERE tenantId = ?', t.id)
  res.json({ keyId: config.razorpay.keyId, orderId, amount, currency: plan.currency, name: config.platformName,
    description: `${plan.name} plan – 1 year`, prefill: { name: profile.companyName, email: t.ownerEmail, contact: t.ownerPhone } })
})
r.post('/billing/verify', (req, res) => {
  const t = req.site.tenant
  const { orderId, paymentId, signature } = req.body || {}
  const order = get('SELECT * FROM paymentOrders WHERE gatewayOrderId = ? AND tenantId = ?', orderId, t.id)
  if (!order) throw bad('Unknown order.')
  if (order.status === 'Paid') return res.json({ ok: true })
  if (!razorpay.verify(orderId, paymentId, signature)) {
    update('paymentOrders', { status: 'Failed' }, 'id = ?', order.id)
    throw bad('Payment could not be verified.')
  }
  update('paymentOrders', { status: 'Paid', gatewayPaymentId: paymentId }, 'id = ?', order.id)
  const endsAt = extendSubscription(t, getPlan(order.planId), 1, order.amountMinor / 100, 'Razorpay', paymentId, null)
  res.json({ ok: true, endsAt })
})
