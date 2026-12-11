import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import { config } from './config.js'
import './db.js'
import { all, get } from './db.js'
import { seed } from './seed.js'
import { tenancy, siteUrl, isActive } from './tenancy.js'
import { appearance, businessType } from './businessTypes.js'
import { uploadsDir } from './services.js'
import siteRoutes from './routes/site.js'
import authRoutes from './routes/auth.js'
import adminRoutes from './routes/admin.js'
import superRoutes from './routes/super.js'

seed()

const app = express()
const dist = path.join(config.root, 'dist')
app.set('trust proxy', 1) // behind the hosting company's proxy (Hostinger, Nginx, Cloudflare...)
app.disable('x-powered-by')

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  next()
})

// Built front-end files and uploaded images
app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }))
app.use('/uploads', express.static(uploadsDir, { maxAge: '30d', fallthrough: false }))
app.get('/favicon.svg', (req, res) => res.sendFile(path.join(dist, 'favicon.svg')))

app.use(express.json({ limit: '1mb' }))
app.use(tenancy)

app.use('/api/site', siteRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/super', superRoutes)
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }))

// ---------------------------------------------------------------- SEO: robots.txt and sitemap.xml
app.get('/robots.txt', (req, res) => {
  res.type('text/plain')
  if (req.site.mode === 'tenant') return res.send(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${siteUrl(req.site.tenant)}/sitemap.xml\n`)
  const sitemaps = all('SELECT t.id FROM tenants t').map(t => {
    const full = { ...get('SELECT * FROM tenants WHERE id = ?', t.id) }
    full.customDomainVerified = !!full.customDomainVerified
    return siteUrl(full).startsWith(config.publicUrl) ? `Sitemap: ${siteUrl(full)}/sitemap.xml` : null
  }).filter(Boolean)
  res.send(`User-agent: *\nDisallow: /super\nDisallow: /api/\nDisallow: /*/admin\n${sitemaps.join('\n')}\n`)
})
app.get('/sitemap.xml', (req, res) => {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  let urls = []
  if (req.site.mode === 'tenant' && isActive(req.site.tenant)) {
    const b = siteUrl(req.site.tenant)
    urls = ['', '/products', '/products?type=Virgin', '/products?type=Recycled', '/about', '/contact'].map(p => b + p)
    urls.push(...all('SELECT slug FROM products WHERE tenantId = ? AND isActive = 1', req.site.tenant.id).map(p => `${b}/products/${p.slug}`))
  }
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>`)
})

// ---------------------------------------------------------------- Vue app: every other page gets index.html with the right <title>/<meta>
const enc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
app.get(/.*/, (req, res) => {
  const file = path.join(dist, 'index.html')
  if (!fs.existsSync(file)) return res.status(503).type('text/plain').send('Front-end not built yet. Run: npm run build')
  let html = fs.readFileSync(file, 'utf8')
  let title = `${config.platformName} – Admin`, desc = config.platformName, image = null, fontsLink = ''
  if (req.site.mode === 'tenant') {
    const t = req.site.tenant
    const prof = get('SELECT companyName, tagline, metaDescription, heroSubtitle, logoPath, theme, fontHeading, fontBody FROM siteProfiles WHERE tenantId = ?', t.id) || {}
    const look = appearance(prof, t.businessType)
    if (look.fontsUrl) fontsLink = `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="${enc(look.fontsUrl)}">\n`
    const company = prof.companyName || t.name
    const bt = businessType(t.businessType)
    title = prof.tagline ? `${company} – ${prof.tagline}` : company
    desc = prof.metaDescription || prof.heroSubtitle || company
    image = prof.logoPath
    const p = req.path
    if (p.startsWith('/products/')) {
      const prod = get(`SELECT name, type, shortDescription, (SELECT filePath FROM productImages i WHERE i.productId = p.id ORDER BY sortOrder LIMIT 1) AS img
        FROM products p WHERE tenantId = ? AND slug = ? AND isActive = 1`, t.id, p.slice(10).replace(/\/$/, ''))
      if (prod) { title = `${prod.name}${prod.type ? ` (${prod.type})` : ''} | ${company}`; desc = prod.shortDescription || desc; image = prod.img || image }
    } else if (p.startsWith('/products')) title = `${bt.items} | ${company}`
    else if (p.startsWith('/about')) title = `About Us | ${company}`
    else if (p.startsWith('/contact')) title = `Contact Us | ${company}`
  }
  const head = `<title>${enc(title)}</title>\n<meta name="description" content="${enc(desc)}">\n<meta property="og:title" content="${enc(title)}">\n` +
    `<meta property="og:description" content="${enc(desc)}">\n${image ? `<meta property="og:image" content="${enc(image)}">\n` : ''}` +
    fontsLink + `<script>window.__PT_BASE__=${JSON.stringify(req.site.base)}</script>`
  html = html.replace(/<title>.*?<\/title>/, () => head)
  res.setHeader('Cache-Control', 'no-cache')
  const closed = req.site.mode === 'tenant' && !isActive(req.site.tenant) && !/^\/(admin|login|account)(\/|$)/.test(req.path)
  res.status(closed ? 503 : 200).type('html').send(html)
})

// ---------------------------------------------------------------- Errors
app.use((err, req, res, next) => {
  if (err.status === 404 && req.path.startsWith('/assets')) return res.status(404).end()
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Image must be 5 MB or smaller.' })
  if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') return res.status(400).json({ error: 'Too many files.' })
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' })
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message })
  console.error(err)
  res.status(500).json({ error: 'Something went wrong. Please try again.' })
})

app.listen(config.port, () => {
  console.log(`${config.platformName} running on port ${config.port} — ${config.publicUrl}  (URL mode: ${config.urlMode})`)
})
