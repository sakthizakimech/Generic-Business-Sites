import jwt from 'jsonwebtoken'
import { config } from './config.js'

export const ROLES = { super: 'SuperAdmin', admin: 'TenantAdmin' }

export function signToken(u) {
  return jwt.sign({ sub: String(u.id), role: u.role, site: u.tenantId ? String(u.tenantId) : 'platform', name: u.name, email: u.email },
    config.jwtSecret, { expiresIn: config.jwtHours + 'h', issuer: 'polytrade' })
}

function readUser(req) {
  const h = req.headers.authorization || ''
  if (!h.startsWith('Bearer ')) return null
  try { return jwt.verify(h.slice(7), config.jwtSecret, { issuer: 'polytrade' }) } catch { return null }
}

export function requireLogin(req, res, next) {
  const u = readUser(req)
  if (!u) return res.status(401).json({ error: 'Please log in.' })
  req.user = u
  next()
}

/** A customer's admin login only works on that customer's own website. */
export function requireAdmin(req, res, next) {
  const u = readUser(req)
  if (!u) return res.status(401).json({ error: 'Please log in.' })
  if (u.role !== ROLES.admin || req.site.mode !== 'tenant' || u.site !== String(req.site.tenant.id))
    return res.status(403).json({ error: 'Not allowed.' })
  req.user = u
  next()
}

/** Super user only on the platform address. */
export function requireSuper(req, res, next) {
  const u = readUser(req)
  if (!u) return res.status(401).json({ error: 'Please log in.' })
  if (u.role !== ROLES.super || req.site.mode !== 'platform' || u.site !== 'platform')
    return res.status(403).json({ error: 'Not allowed.' })
  req.user = u
  next()
}
