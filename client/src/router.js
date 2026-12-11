import { createRouter, createWebHistory } from 'vue-router'
import { store } from './store'

// Trader website (public)
const SiteLayout = () => import('./views/site/SiteLayout.vue')
// Trader admin
const AdminLayout = () => import('./views/admin/AdminLayout.vue')
// Super user panel (platform owner)
const SuperLayout = () => import('./views/super/SuperLayout.vue')
const Login = () => import('./views/Login.vue')

function tenantRoutes() {
  return [
    { path: '/admin/login', component: Login, meta: { title: 'Admin login' } },
    {
      path: '/admin', component: AdminLayout, meta: { auth: 'TenantAdmin' }, children: [
        { path: '', component: () => import('./views/admin/Dashboard.vue'), meta: { title: 'Dashboard' } },
        { path: 'products', component: () => import('./views/admin/Products.vue'), meta: { title: 'Products' } },
        { path: 'products/new', component: () => import('./views/admin/ProductEdit.vue'), meta: { title: 'Add product' } },
        { path: 'products/:id', component: () => import('./views/admin/ProductEdit.vue'), meta: { title: 'Edit product' } },
        { path: 'categories', component: () => import('./views/admin/Categories.vue'), meta: { title: 'Categories' } },
        { path: 'customers', component: () => import('./views/admin/Customers.vue'), meta: { title: 'Customers' } },
        { path: 'enquiries', component: () => import('./views/admin/Enquiries.vue'), meta: { title: 'Enquiries' } },
        { path: 'settings', component: () => import('./views/admin/Settings.vue'), meta: { title: 'Website settings' } },
        { path: 'domain', component: () => import('./views/admin/Domain.vue'), meta: { title: 'Custom domain' } },
        { path: 'billing', component: () => import('./views/admin/Billing.vue'), meta: { title: 'Subscription' } },
        { path: 'account', component: () => import('./views/Account.vue'), meta: { title: 'My account' } },
      ],
    },
    {
      path: '/', component: SiteLayout, children: [
        { path: '', component: () => import('./views/site/Home.vue') },
        { path: 'products', component: () => import('./views/site/Products.vue') },
        { path: 'products/:slug', component: () => import('./views/site/ProductDetail.vue') },
        { path: 'about', component: () => import('./views/site/About.vue') },
        { path: 'contact', component: () => import('./views/site/Contact.vue') },
        { path: ':rest(.*)*', component: () => import('./views/site/NotFound.vue') },
      ],
    },
  ]
}

function platformRoutes() {
  return [
    { path: '/super/login', component: Login, meta: { title: 'Super user login', super: true } },
    {
      path: '/super', component: SuperLayout, meta: { auth: 'SuperAdmin' }, children: [
        { path: '', component: () => import('./views/super/Dashboard.vue'), meta: { title: 'Overview' } },
        { path: 'tenants', component: () => import('./views/super/Tenants.vue'), meta: { title: 'Customers' } },
        { path: 'tenants/:id', component: () => import('./views/super/TenantDetail.vue'), meta: { title: 'Customer' } },
        { path: 'plans', component: () => import('./views/super/Plans.vue'), meta: { title: 'Plans & pricing' } },
        { path: 'account', component: () => import('./views/Account.vue'), meta: { title: 'My account' } },
      ],
    },
    // No public pages on the platform domain: customers are onboarded only by the super user.
    { path: '/', redirect: '/super' },
    { path: '/:rest(.*)*', redirect: '/super' },
  ]
}

export function createAppRouter() {
  const routes = store.mode === 'tenant' ? tenantRoutes()
    : store.mode === 'platform' ? platformRoutes()
    : [{ path: '/:rest(.*)*', component: () => import('./views/platform/UnknownSite.vue') }]

  const router = createRouter({
    history: createWebHistory(store.base + '/'),
    routes,
    scrollBehavior(to, from, saved) {
      if (saved) return saved
      if (to.path === from.path) return false
      return { top: 0 }
    },
  })

  router.beforeEach((to) => {
    const need = to.matched.find(r => r.meta.auth)?.meta.auth
    if (need && (!store.token || store.user?.role !== need)) {
      return { path: need === 'SuperAdmin' ? '/super/login' : '/admin/login', query: { next: to.fullPath } }
    }
  })
  router.afterEach((to) => {
    if (to.meta.title) {
      const owner = store.site?.profile?.companyName || store.platform.name
      document.title = `${to.meta.title} · ${owner}`
    }
  })
  return router
}
