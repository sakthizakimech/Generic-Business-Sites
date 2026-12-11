import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const env = (k, d = '') => (process.env[k] ?? d).toString().trim()
const num = (k, d) => (process.env[k] ? Number(process.env[k]) : d)
const bool = (k, d) => (process.env[k] ? /^(1|true|yes)$/i.test(process.env[k]) : d)

// PUBLIC_URL is the address of your platform, e.g. https://yourplatform.com
// On Render, RENDER_EXTERNAL_URL (e.g. https://bizsites.onrender.com) is used when PUBLIC_URL is not set.
const publicUrl = new URL(env('PUBLIC_URL', env('RENDER_EXTERNAL_URL', 'http://localhost:3000')))
const domain = publicUrl.hostname.replace(/^www\./, '').toLowerCase()

export const config = {
  root,
  port: num('PORT', 3000),
  isProd: env('NODE_ENV') === 'production',
  dataDir: path.resolve(root, env('DATA_DIR', 'data')),

  platformName: env('PLATFORM_NAME', 'BizSites'),
  publicUrl: publicUrl.origin,
  scheme: publicUrl.protocol.replace(':', ''),
  portSuffix: publicUrl.port ? ':' + publicUrl.port : '',
  domain,
  /** 'path' => yourplatform.com/acme   |   'subdomain' => acme.yourplatform.com */
  urlMode: env('URL_MODE', 'path') === 'subdomain' ? 'subdomain' : 'path',
  platformHosts: ['localhost', '127.0.0.1', ...env('PLATFORM_HOSTS').split(',').map(s => s.trim().toLowerCase()).filter(Boolean)],
  cnameTarget: env('CNAME_TARGET', domain),
  serverIp: env('SERVER_IP'),
  trialDays: num('TRIAL_DAYS', 14),
  graceDays: num('GRACE_DAYS', 7),
  supportEmail: env('SUPPORT_EMAIL'),
  supportPhone: env('SUPPORT_PHONE'),
  manualPaymentInstructions: env('MANUAL_PAYMENT_INSTRUCTIONS').replace(/\\n/g, '\n'),

  jwtSecret: env('JWT_SECRET'),
  jwtHours: num('JWT_HOURS', 12),

  seed: {
    superEmail: env('SUPER_ADMIN_EMAIL', 'owner@example.com').toLowerCase(),
    superPassword: env('SUPER_ADMIN_PASSWORD'),
    demo: bool('SEED_DEMO', false),
  },
  smtp: {
    host: env('SMTP_HOST'), port: num('SMTP_PORT', 587), secure: bool('SMTP_SECURE', false),
    user: env('SMTP_USER'), pass: env('SMTP_PASSWORD'),
    from: env('SMTP_FROM', 'noreply@example.com'), fromName: env('SMTP_FROM_NAME', env('PLATFORM_NAME', 'BizSites')),
  },
  razorpay: { keyId: env('RAZORPAY_KEY_ID'), keySecret: env('RAZORPAY_KEY_SECRET') },
}

if (!config.jwtSecret || config.jwtSecret.length < 32) {
  if (config.isProd) {
    console.error('JWT_SECRET must be set to a random string of at least 32 characters (see .env.example).')
    process.exit(1)
  }
  config.jwtSecret = 'dev-only-secret-change-me-0123456789abcdef'
}
