import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { config } from '../config.js'
import { all, get, insert, run } from '../db.js'
import { bools, clean, deviceFromUA, hashIp, isEmail, nowIso, specsOf } from '../util.js'
import { isActive, siteUrl } from '../tenancy.js'
import { sendMail } from '../services.js'
import { appearance, businessType } from '../businessTypes.js'

export const formsLimiter = rateLimit({ windowMs: 10 * 60_000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes.' } })
const visitsLimiter = rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: false, legacyHeaders: false })

const r = Router()
export default r

const live = (req) => req.site.mode === 'tenant' && isActive(req.site.tenant)
const tid = (req) => req.site.tenant.id
function requireLive(req, res, next) {
  if (!live(req)) return res.status(503).json({ error: 'This website is currently unavailable.' })
  next()
}

/** Tells the Vue app what to show for this address. */
r.get('/context', (req, res) => {
  const platform = { name: config.platformName, domain: config.domain, trialDays: config.trialDays,
    supportEmail: config.supportEmail, supportPhone: config.supportPhone, urlMode: config.urlMode }
  if (req.site.mode !== 'tenant') return res.json({ mode: req.site.mode, platform })
  const t = req.site.tenant
  const profile = get('SELECT * FROM siteProfiles WHERE tenantId = ?', t.id)
  const totalVisits = get('SELECT COUNT(*) AS n FROM visits WHERE tenantId = ?', t.id).n
  res.json({ mode: 'tenant', platform, site: { slug: t.slug, base: req.site.base, active: isActive(t), url: siteUrl(t), profile, totalVisits,
    business: businessType(t.businessType), appearance: appearance(profile, t.businessType) } })
})

const imageCol = `(SELECT filePath FROM productImages i WHERE i.productId = p.id ORDER BY i.sortOrder LIMIT 1) AS image`

r.get('/categories', requireLive, (req, res) => {
  res.json(all(`SELECT c.id, c.name, c.slug, c.description,
      (SELECT COUNT(*) FROM products p WHERE p.categoryId = c.id AND p.isActive = 1) AS count
    FROM categories c WHERE c.tenantId = ? ORDER BY c.sortOrder, c.name`, tid(req)))
})

r.get('/products', requireLive, (req, res) => {
  const { type, category, search, featured, sort } = req.query
  const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 24, 1), 60)
  const page = Math.max(Number(req.query.page) || 1, 1)
  const where = ['p.tenantId = ?', 'p.isActive = 1'], params = [tid(req)]
  if (type) { where.push('p.type = ?'); params.push(String(type)) }
  if (category) { where.push('c.slug = ?'); params.push(String(category)) }
  if (featured === 'true') where.push('p.isFeatured = 1')
  if (search) {
    const s = '%' + String(search).trim().toLowerCase() + '%'
    where.push(`(LOWER(p.name) LIKE ? OR LOWER(IFNULL(p.shortDescription,'')) LIKE ? OR LOWER(IFNULL(p.specs,'')) LIKE ?
      OR LOWER(IFNULL(p.applications,'')) LIKE ? OR LOWER(IFNULL(c.name,'')) LIKE ?)`)
    params.push(s, s, s, s, s)
  }
  const order = sort === 'name' ? 'p.name' : sort === 'popular' ? 'p.viewCount DESC' : 'p.isFeatured DESC, p.updatedAt DESC'
  const from = `FROM products p LEFT JOIN categories c ON c.id = p.categoryId WHERE ${where.join(' AND ')}`
  const total = get(`SELECT COUNT(*) AS n ${from}`, ...params).n
  const items = all(`SELECT p.id, p.name, p.slug, p.type, p.specs, p.shortDescription, p.price, p.isFeatured,
      c.name AS category, c.slug AS categorySlug, ${imageCol} ${from} ORDER BY ${order} LIMIT ? OFFSET ?`,
    ...params, pageSize, (page - 1) * pageSize).map(x => ({ ...bools(x, 'isFeatured'), specs: specsOf(x.specs).slice(0, 2) }))
  res.json({ total, page, pageSize, items })
})

r.get('/products/:slug', requireLive, (req, res) => {
  const p = get(`SELECT p.*, c.name AS categoryName, c.slug AS categorySlug FROM products p LEFT JOIN categories c ON c.id = p.categoryId
    WHERE p.tenantId = ? AND p.slug = ? AND p.isActive = 1`, tid(req), req.params.slug)
  if (!p) return res.status(404).json({ error: 'Product not found' })
  const images = all('SELECT filePath FROM productImages WHERE productId = ? ORDER BY sortOrder', p.id).map(i => i.filePath)
  const related = all(`SELECT p.id, p.name, p.slug, p.type, p.specs, p.shortDescription, p.price, c.name AS category, ${imageCol}
    FROM products p LEFT JOIN categories c ON c.id = p.categoryId
    WHERE p.tenantId = ? AND p.isActive = 1 AND p.id <> ? AND (p.categoryId IS ? OR (p.type <> '' AND p.type = ?))
    ORDER BY (p.categoryId IS ?) DESC, p.isFeatured DESC LIMIT 4`, tid(req), p.id, p.categoryId, p.type, p.categoryId)
    .map(x => ({ ...x, specs: specsOf(x.specs).slice(0, 2) }))
  const { categoryName, categorySlug, tenantId, id, name, slug, type, shortDescription, description, price, applications, isFeatured } = p
  res.json({ id, name, slug, type, shortDescription, description, price, applications, isFeatured: !!isFeatured, specs: specsOf(p.specs),
    category: categoryName ? { name: categoryName, slug: categorySlug } : null, images, related })
})

r.get('/clients', requireLive, (req, res) => {
  res.json(all('SELECT companyName, city FROM customers WHERE tenantId = ? AND showOnWebsite = 1 ORDER BY companyName LIMIT 40', tid(req)))
})

r.post('/enquiries', formsLimiter, requireLive, (req, res) => {
  const b = req.body || {}
  if (b.website) return res.json({ ok: true }) // honeypot: bots fill the hidden field
  const name = clean(b.name, 120), email = clean(b.email, 200), phone = clean(b.phone, 40)
  if (!name) return res.status(400).json({ error: 'Please enter your name.' })
  if (!email && !phone) return res.status(400).json({ error: 'Please enter an email or phone number.' })
  if (email && !isEmail(email)) return res.status(400).json({ error: 'Please enter a valid email.' })
  const t = req.site.tenant
  const product = b.productId ? get('SELECT id, name FROM products WHERE id = ? AND tenantId = ?', Number(b.productId), t.id) : null
  const customer = get(`SELECT id FROM customers WHERE tenantId = ? AND ((? IS NOT NULL AND email = ?) OR (? IS NOT NULL AND phone = ?)) LIMIT 1`,
    t.id, email, email?.toLowerCase(), phone, phone)
  const e = { tenantId: t.id, name, company: clean(b.company, 200), email, phone, quantity: clean(b.quantity, 100),
    message: clean(b.message, 4000), productId: product?.id ?? null, customerId: customer?.id ?? null, status: 'New', createdAt: nowIso() }
  insert('enquiries', e)
  const profile = get('SELECT notifyEmail, email FROM siteProfiles WHERE tenantId = ?', t.id)
  sendMail(profile?.notifyEmail || profile?.email || t.ownerEmail,
    `New enquiry${product ? ' for ' + product.name : ''} from ${name}`,
    `Name: ${name}\nCompany: ${e.company || ''}\nEmail: ${email || ''}\nPhone: ${phone || ''}\nItem: ${product?.name || ''}\nDetails: ${e.quantity || ''}\n\n${e.message || ''}\n\nManage enquiries: ${siteUrl(t)}/admin/enquiries`,
    email)
  res.json({ ok: true })
})

r.post('/visits', visitsLimiter, (req, res) => {
  if (!live(req)) return res.status(204).end()
  const ua = req.headers['user-agent'] || ''
  if (/bot|spider|crawl/i.test(ua)) return res.status(204).end()
  const p = clean(req.body?.path, 300) || '/'
  if (p.startsWith('/admin')) return res.status(204).end()
  const t = req.site.tenant
  const productId = req.body?.productId ? Number(req.body.productId) : null
  insert('visits', { tenantId: t.id, path: p, productId, device: deviceFromUA(ua), ipHash: hashIp(req.ip, config.jwtSecret), visitedAt: nowIso() })
  if (productId) run('UPDATE products SET viewCount = viewCount + 1 WHERE id = ? AND tenantId = ?', productId, t.id)
  res.status(204).end()
})
