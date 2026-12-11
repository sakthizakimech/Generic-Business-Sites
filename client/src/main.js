import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { store, loadAuth } from './store'
import { createAppRouter } from './router'
import { applyBrand } from './utils'

async function boot() {
  store.base = (window.__PT_BASE__ || '').replace(/\/$/, '')
  try {
    const ctx = await fetch(store.base + '/api/site/context').then(r => r.json())
    store.mode = ctx.mode
    store.platform = ctx.platform || {}
    store.site = ctx.site || null
  } catch {
    store.mode = 'unknown'
  }
  applyBrand(store.site?.profile?.primaryColor || '#0b5cad')
  loadAuth()
  const app = createApp(App)
  app.use(createAppRouter())
  app.mount('#app')
}
boot()
