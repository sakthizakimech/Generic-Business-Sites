import { reactive } from 'vue'

/** App-wide state: what this host is (platform / trader site) and who is logged in. */
export const store = reactive({
  base: '',              // '/kaveri' when the site is opened as yourplatform.com/kaveri
  mode: 'platform',      // 'platform' | 'tenant' | 'unknown'
  platform: {},
  site: null,            // { slug, active, url, profile, totalVisits }
  user: null,
  token: null,
  toasts: [],
})

const key = () => 'pt_auth_' + (store.site?.slug || 'platform')

export function loadAuth() {
  try {
    const saved = JSON.parse(localStorage.getItem(key()) || 'null')
    if (saved?.token) { store.token = saved.token; store.user = saved.user }
  } catch { /* ignore */ }
}
export function setAuth(token, user) {
  store.token = token; store.user = user
  localStorage.setItem(key(), JSON.stringify({ token, user }))
}
export function logout() {
  store.token = null; store.user = null
  localStorage.removeItem(key())
}

let toastId = 0
export function toast(message, type = 'success') {
  const id = ++toastId
  store.toasts.push({ id, message, type })
  setTimeout(() => { store.toasts = store.toasts.filter(t => t.id !== id) }, 3500)
}
