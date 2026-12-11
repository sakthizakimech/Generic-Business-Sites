<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { store } from '../../store'
import { api } from '../../api'
import { whatsappLink, lines } from '../../utils'
import Icon from '../../components/Icon.vue'
import { biz } from '../../biz'

const route = useRoute()
const p = computed(() => store.site?.profile || {})
const open = ref(false)
const year = new Date().getFullYear()
const nav = computed(() => [
  { to: '/', label: 'Home' },
  { to: '/products', label: biz.value.items || 'Products' },
  ...(biz.value.variants?.options || []).map(o => ({ to: '/products?type=' + encodeURIComponent(o.value), label: o.value })),
  { to: '/about', label: 'About Us' },
  { to: '/contact', label: 'Contact' },
])
const cta = computed(() => p.value.ctaLabel || biz.value.cta || 'Contact us')
const theme = computed(() => store.site?.appearance?.theme || 'classic')
const isActive = (item) => {
  const [path, q] = item.to.split('?')
  if (q) return route.path === path && route.query.type === decodeURIComponent(q.split('=')[1])
  if (path === '/products') return route.path.startsWith('/products') && !route.query.type
  return route.path === path
}

// Public visitor counter: one record per page view (bots and admin pages are ignored by the server).
watch(() => route.fullPath, (full) => {
  open.value = false
  if (!store.site?.active) return
  if (route.path.startsWith('/products/')) return // product page records its own visit with the product id
  api.post('/api/site/visits', { path: full }).catch(() => {})
}, { immediate: true })
</script>

<template>
  <!-- Site switched off (subscription expired or suspended) -->
  <div v-if="!store.site.active" class="site-theme flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center">
    <div class="max-w-md">
      <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-200 text-slate-500"><Icon name="clock" :size="28" /></div>
      <h1 class="mt-4 text-2xl font-bold text-slate-900">{{ p.companyName }}</h1>
      <p class="mt-2 text-slate-600">This website is temporarily unavailable. Please check back soon.</p>
      <p v-if="p.phone" class="mt-4 text-slate-700">Call us: <a :href="`tel:${p.phone}`" class="font-semibold text-brand">{{ p.phone }}</a></p>
      <RouterLink to="/admin" class="mt-8 inline-block text-xs text-slate-400 underline">Site owner login</RouterLink>
    </div>
  </div>

  <div v-else class="site-theme flex min-h-screen flex-col" :data-theme="theme">
    <!-- Top contact strip -->
    <div class="hidden bg-slate-900 text-xs text-slate-300 md:block">
      <div class="container-site flex h-9 items-center justify-between">
        <span>{{ p.tagline }}</span>
        <div class="flex items-center gap-5">
          <a v-if="p.phone" :href="`tel:${p.phone}`" class="flex items-center gap-1.5 hover:text-white"><Icon name="phone" :size="14" />{{ p.phone }}</a>
          <a v-if="p.email" :href="`mailto:${p.email}`" class="flex items-center gap-1.5 hover:text-white"><Icon name="mail" :size="14" />{{ p.email }}</a>
          <span v-if="p.gstNo && biz.b2b">GSTIN: {{ p.gstNo }}</span>
        </div>
      </div>
    </div>

    <header class="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div class="container-site flex h-16 items-center justify-between gap-4 md:h-20">
        <RouterLink to="/" class="flex min-w-0 items-center gap-3">
          <img v-if="p.logoPath" :src="p.logoPath" :alt="p.companyName" class="h-10 w-auto max-w-[160px] object-contain md:h-12" />
          <div v-else class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand text-lg font-black text-white">{{ (p.companyName || '?')[0] }}</div>
          <div class="min-w-0">
            <div class="truncate text-base font-bold leading-tight text-slate-900 md:text-lg">{{ p.companyName }}</div>
            <div class="hidden truncate text-xs text-slate-500 sm:block">{{ p.tagline }}</div>
          </div>
        </RouterLink>

        <nav class="hidden items-center gap-1 lg:flex" aria-label="Main">
          <RouterLink v-for="item in nav" :key="item.to" :to="item.to"
            class="rounded-md px-3 py-2 text-sm font-medium transition"
            :class="isActive(item) ? 'text-brand' : 'text-slate-600 hover:text-slate-900'">{{ item.label }}</RouterLink>
        </nav>

        <div class="flex items-center gap-2">
          <RouterLink to="/contact" class="btn-primary hidden sm:inline-flex">{{ cta }}</RouterLink>
          <button class="btn-ghost p-2 lg:hidden" :aria-expanded="open" aria-label="Menu" @click="open = !open">
            <Icon :name="open ? 'x' : 'menu'" :size="24" />
          </button>
        </div>
      </div>
      <!-- Mobile menu -->
      <nav v-if="open" class="border-t border-slate-100 bg-white lg:hidden" aria-label="Mobile">
        <div class="container-site flex flex-col py-2">
          <RouterLink v-for="item in nav" :key="item.to" :to="item.to" class="border-b border-slate-50 py-3 text-base font-medium"
            :class="isActive(item) ? 'text-brand' : 'text-slate-700'">{{ item.label }}</RouterLink>
          <div class="flex gap-2 py-3">
            <a v-if="p.phone" :href="`tel:${p.phone}`" class="btn-outline flex-1"><Icon name="phone" :size="16" />Call</a>
            <RouterLink to="/contact" class="btn-primary flex-1">{{ cta }}</RouterLink>
          </div>
        </div>
      </nav>
    </header>

    <main class="flex-1"><RouterView /></main>

    <footer class="bg-slate-900 text-slate-300">
      <div class="container-site grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div class="lg:col-span-1">
          <div class="text-lg font-bold text-white">{{ p.companyName }}</div>
          <p class="mt-3 text-sm leading-relaxed text-slate-400">{{ p.tagline }}</p>
          <div class="mt-4 flex gap-3">
            <a v-if="p.facebookUrl" :href="p.facebookUrl" target="_blank" rel="noopener" class="text-sm hover:text-white">Facebook</a>
            <a v-if="p.linkedInUrl" :href="p.linkedInUrl" target="_blank" rel="noopener" class="text-sm hover:text-white">LinkedIn</a>
            <a v-if="p.instagramUrl" :href="p.instagramUrl" target="_blank" rel="noopener" class="text-sm hover:text-white">Instagram</a>
          </div>
        </div>
        <div>
          <h3 class="text-sm font-semibold uppercase tracking-wider text-white">Quick links</h3>
          <ul class="mt-4 space-y-2 text-sm">
            <li v-for="item in nav" :key="item.to"><RouterLink :to="item.to" class="hover:text-white">{{ item.label }}</RouterLink></li>
          </ul>
        </div>
        <div v-if="lines(p.openingHours).length">
          <h3 class="text-sm font-semibold uppercase tracking-wider text-white">Opening hours</h3>
          <ul class="mt-4 space-y-2 text-sm text-slate-400">
            <li v-for="h in lines(p.openingHours)" :key="h">{{ h }}</li>
          </ul>
        </div>
        <div v-else>
          <h3 class="text-sm font-semibold uppercase tracking-wider text-white">{{ p.highlightsTitle || biz.highlightsTitle }}</h3>
          <ul class="mt-4 space-y-2 text-sm text-slate-400">
            <li v-for="i in lines(p.industries).slice(0, 6)" :key="i">{{ i }}</li>
          </ul>
        </div>
        <div>
          <h3 class="text-sm font-semibold uppercase tracking-wider text-white">Contact</h3>
          <ul class="mt-4 space-y-3 text-sm">
            <li v-if="p.address" class="flex gap-2"><Icon name="map" :size="18" class="mt-0.5 shrink-0" /><span>{{ p.address }}</span></li>
            <li v-if="p.phone"><a :href="`tel:${p.phone}`" class="flex gap-2 hover:text-white"><Icon name="phone" :size="18" />{{ p.phone }}</a></li>
            <li v-if="p.email"><a :href="`mailto:${p.email}`" class="flex gap-2 break-all hover:text-white"><Icon name="mail" :size="18" class="shrink-0" />{{ p.email }}</a></li>
          </ul>
        </div>
      </div>
      <div class="border-t border-slate-800">
        <div class="container-site flex flex-col items-center justify-between gap-2 py-5 text-xs text-slate-500 sm:flex-row">
          <span>© {{ year }} {{ p.companyName }}. All rights reserved.</span>
          <span class="flex items-center gap-1.5"><Icon name="eye" :size="14" /> {{ (store.site.totalVisits || 0).toLocaleString('en-IN') }} visitors
            <span class="mx-2">·</span><RouterLink to="/admin" class="hover:text-slate-300">Admin</RouterLink></span>
        </div>
      </div>
    </footer>

    <!-- Floating WhatsApp button -->
    <a v-if="p.whatsApp" :href="whatsappLink(p.whatsApp, `Hello ${p.companyName}, I have a question.`)" target="_blank" rel="noopener"
      class="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-105"
      aria-label="Chat on WhatsApp"><Icon name="whatsapp" :size="30" /></a>
  </div>
</template>
