export function formatDate(d, withTime = false) {
  if (!d) return ''
  const date = new Date(d)
  const opts = { day: '2-digit', month: 'short', year: 'numeric' }
  if (withTime) Object.assign(opts, { hour: '2-digit', minute: '2-digit' })
  return date.toLocaleString('en-IN', opts)
}

export function money(amount, currency = 'INR') {
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0) }
  catch { return currency + ' ' + amount }
}

export function digits(phone) { return (phone || '').replace(/[^\d]/g, '') }

export function whatsappLink(number, text = '') {
  let n = digits(number)
  if (n.length === 10) n = '91' + n // assume India when no country code
  return `https://wa.me/${n}${text ? '?text=' + encodeURIComponent(text) : ''}`
}

export function lines(text) { return (text || '').split('\n').map(s => s.trim()).filter(Boolean) }

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Applies a trader's brand colour to the whole site. */
export function applyBrand(hex) {
  const rgb = hexToRgb(hex) || [11, 92, 173]
  const dark = rgb.map(c => Math.round(c * 0.75))
  const light = rgb.map(c => Math.round(c + (255 - c) * 0.9))
  const root = document.documentElement.style
  root.setProperty('--brand', rgb.join(' '))
  root.setProperty('--brand-dark', dark.join(' '))
  root.setProperty('--brand-light', light.join(' '))
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', hex)
}

/** Applies a website's theme and fonts (only inside the public site, see .site-theme in style.css). */
export function applyAppearance(look) {
  if (!look) return
  const root = document.documentElement.style
  root.setProperty('--font-heading', `"${look.fontHeading}"`)
  root.setProperty('--font-body', `"${look.fontBody}"`)
  loadFonts(look.fontsUrl, 'pt-fonts')
}
export function loadFonts(url, id) {
  if (!url) return
  let link = document.getElementById(id) || [...document.querySelectorAll('link[rel=stylesheet]')].find(l => l.href === url)
  if (!link) { link = document.createElement('link'); link.rel = 'stylesheet'; document.head.appendChild(link) }
  link.id = id
  if (link.href !== url) link.href = url
}

/** Short polymer code used on placeholder images, e.g. "HDPE", "PP". */
export function polymerCode(product) {
  const text = ((product.category || '') + ' ' + (product.name || '')).toUpperCase()
  for (const c of ['LLDPE', 'HDPE', 'LDPE', 'HIPS', 'PVC', 'PET', 'ABS', 'PP', 'PS', 'PA', 'PC', 'NYLON']) {
    if (new RegExp('\\b' + c + '\\b').test(text)) return c === 'NYLON' ? 'PA' : c
  }
  return (product.name || '?').slice(0, 2).toUpperCase()
}

export function setTitle(t) { if (t) document.title = t }
