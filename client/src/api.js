import { store, logout } from './store'

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status }
}

async function request(method, url, body, opts = {}) {
  const headers = {}
  if (store.token) headers.Authorization = 'Bearer ' + store.token
  let payload
  if (body instanceof FormData) payload = body
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }

  if (url.startsWith('/api')) url = store.base + url
  const res = await fetch(url, { method, headers, body: payload })
  if (res.status === 401 || (res.status === 403 && store.token)) {
    logout()
    const loginPath = store.mode === 'tenant' ? '/admin/login' : '/super/login'
    if (!location.pathname.endsWith('/login')) location.href = store.base + loginPath + '?next=' + encodeURIComponent(location.pathname.slice(store.base.length) || '/')
    throw new ApiError('Please log in again.', res.status)
  }
  if (opts.raw) return res
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) {
    const msg = data?.error || data?.title || (res.status === 429 ? 'Too many attempts. Please wait a few minutes.' : 'Request failed (' + res.status + ')')
    throw new ApiError(msg, res.status)
  }
  return data
}

export const api = {
  get: (u) => request('GET', u),
  post: (u, b) => request('POST', u, b ?? {}),
  put: (u, b) => request('PUT', u, b),
  del: (u) => request('DELETE', u),
  upload: (u, formData) => request('POST', u, formData),
  raw: (u) => request('GET', u, undefined, { raw: true }),
}

/** Builds a query string, skipping empty values. */
export function qs(params) {
  const p = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v) })
  const s = p.toString()
  return s ? '?' + s : ''
}
