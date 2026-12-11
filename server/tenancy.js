import { config } from './config.js'
import { get } from './db.js'
import { RESERVED } from './util.js'

/**
 * Works out which website a request is for:
 *   yourplatform.com/super            -> super user panel
 *   yourplatform.com/kaveri/...       -> customer "kaveri" (path mode, works on any simple hosting)
 *   kaveri.yourplatform.com           -> customer "kaveri" (sub-domain mode, needs wildcard DNS)
 *   www.kaveriplastics.com (verified) -> the customer who owns that domain
 * For path mode the "/kaveri" prefix is removed so the rest of the app sees normal paths.
 */
const cache = new Map() // key -> { id, at }
const TTL = 60_000

function lookup(key, query, param) {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL) return hit.id
  const id = get(query, param)?.id ?? null
  cache.set(key, { id, at: Date.now() })
  return id
}
const bySlug = (slug) => lookup('s:' + slug, 'SELECT id FROM tenants WHERE slug = ?', slug)
const byDomain = (d) => lookup('d:' + d, 'SELECT id FROM tenants WHERE customDomainVerified = 1 AND customDomain = ?', d)

/** Called after any change to a customer (new site, domain, suspension). Changes are rare, so clear everything. */
export function invalidateTenant() {
  cache.clear()
}

export function loadTenant(id) {
  const t = get(`SELECT t.*, p.name AS planName, p.maxProducts, p.allowCustomDomain FROM tenants t JOIN plans p ON p.id = t.planId WHERE t.id = ?`, id)
  if (!t) return null
  return { ...t, isTrial: !!t.isTrial, isSuspended: !!t.isSuspended, customDomainVerified: !!t.customDomainVerified, allowCustomDomain: !!t.allowCustomDomain }
}

export function isActive(t) {
  return !!t && !t.isSuspended && new Date(t.subscriptionEndsAt).getTime() + config.graceDays * 86400000 >= Date.now()
}

/** Public address of a customer's website. */
export function siteUrl(t) {
  if (t.customDomainVerified && t.customDomain) return `${config.scheme}://www.${t.customDomain}`
  return defaultUrl(t)
}
export function defaultUrl(t) {
  return config.urlMode === 'subdomain'
    ? `${config.scheme}://${t.slug}.${config.domain}${config.portSuffix}`
    : `${config.publicUrl}/${t.slug}`
}

export function tenancy(req, res, next) {
  const host = (req.hostname || '').toLowerCase().replace(/\.$/, '')
  req.site = { mode: 'platform', tenant: null, base: '' }
  const root = config.domain
  let id = null

  const isPlatformHost = host === root || host === 'www.' + root || config.platformHosts.includes(host)
  if (!isPlatformHost) {
    if (host.endsWith('.' + root)) {
      id = bySlug(host.slice(0, -(root.length + 1)).replace(/^www\./, ''))
      if (!id) { req.site.mode = 'unknown'; return next() }
    } else {
      id = byDomain(host.replace(/^www\./, '')) // unknown hosts (e.g. hosting preview address) fall back to the platform
    }
  }

  if (!id) {
    // Path mode: /kaveri/...
    const m = /^\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])(?=\/|$|\?)/.exec(req.url)
    if (m && !RESERVED.has(m[1])) {
      id = bySlug(m[1])
      if (id) {
        req.site.base = '/' + m[1]
        let rest = req.url.slice(m[0].length)
        if (!rest.startsWith('/')) rest = '/' + rest
        req.url = rest
      }
    }
  }

  if (id) {
    req.site.tenant = loadTenant(id)
    if (req.site.tenant) req.site.mode = 'tenant'
  }
  next()
}
