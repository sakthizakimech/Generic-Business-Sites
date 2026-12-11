import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import { get, update } from '../db.js'
import { requireLogin, signToken, ROLES } from '../auth.js'

const loginLimiter = rateLimit({ windowMs: 5 * 60_000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes.' } })

const r = Router()
export default r

/** On a customer's website: logs in that customer's admin. On the platform address: logs in the super user. */
r.post('/login', loginLimiter, (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase()
  const password = String(req.body?.password || '')
  let u = null
  if (req.site.mode === 'tenant') u = get('SELECT * FROM users WHERE tenantId = ? AND email = ? AND role = ?', req.site.tenant.id, email, ROLES.admin)
  else if (req.site.mode === 'platform') u = get('SELECT * FROM users WHERE tenantId IS NULL AND email = ? AND role = ?', email, ROLES.super)
  if (!u || !bcrypt.compareSync(password, u.passwordHash)) return res.status(401).json({ error: 'Incorrect email or password.' })
  res.json({ token: signToken(u), user: { name: u.name, email: u.email, role: u.role } })
})

r.post('/password', requireLogin, (req, res) => {
  const u = get('SELECT * FROM users WHERE id = ?', Number(req.user.sub))
  if (!u) return res.status(401).json({ error: 'Please log in.' })
  if (!bcrypt.compareSync(String(req.body?.currentPassword || ''), u.passwordHash)) return res.status(400).json({ error: 'Current password is wrong.' })
  const np = String(req.body?.newPassword || '')
  if (np.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' })
  update('users', { passwordHash: bcrypt.hashSync(np, 10) }, 'id = ?', u.id)
  res.json({ ok: true })
})
