<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../../api'
import { store } from '../../store'
import { lines } from '../../utils'
import Icon from '../../components/Icon.vue'
import ProductCard from '../../components/ProductCard.vue'

const p = computed(() => store.site.profile)
const featured = ref([]), categories = ref([]), clients = ref([])
onMounted(async () => {
  const [f, c, cl] = await Promise.all([
    api.get('/api/site/products?featured=true&pageSize=8'),
    api.get('/api/site/categories'),
    api.get('/api/site/clients'),
  ])
  // Keep the grid full: top up featured products with the latest ones (up to 8).
  let items = f.items
  if (items.length < 8) {
    const more = (await api.get('/api/site/products?pageSize=12')).items.filter(x => !items.some(i => i.id === x.id))
    items = [...items, ...more].slice(0, 8)
  }
  featured.value = items.length > 4 ? items.slice(0, items.length - (items.length % 4)) : items
  categories.value = c.filter(x => x.count > 0)
  clients.value = cl
})

const stats = computed(() => [
  p.value.yearsInBusiness && { value: p.value.yearsInBusiness + '+', label: 'Years in business' },
  p.value.clientsServed && { value: p.value.clientsServed + '+', label: 'Happy clients' },
  p.value.tonnesPerMonth && { value: p.value.tonnesPerMonth.toLocaleString('en-IN') + ' MT', label: 'Supplied every month' },
  { value: categories.value.length || '10+', label: 'Polymer families' },
].filter(Boolean))

const reasons = [
  { icon: 'shield', title: 'Quality assured', text: 'Every lot is tested for MFI, moisture and contamination. COA available on request.' },
  { icon: 'tag', title: 'Competitive pricing', text: 'Direct sourcing from producers and recyclers keeps our prices sharp.' },
  { icon: 'truck', title: 'On-time delivery', text: 'Reliable dispatch and logistics so your production never stops.' },
  { icon: 'recycle', title: 'Sustainable options', text: 'Quality recycled grades that cut cost and your carbon footprint.' },
]
</script>

<template>
  <!-- Hero -->
  <section class="relative overflow-hidden bg-slate-900 text-white">
    <div class="absolute inset-0 bg-gradient-to-br from-brand-dark via-brand to-slate-900 opacity-95" />
    <svg class="absolute inset-0 h-full w-full opacity-[0.12]" aria-hidden="true">
      <defs><pattern id="pellets" width="56" height="56" patternUnits="userSpaceOnUse">
        <ellipse cx="14" cy="14" rx="7" ry="5" fill="white" /><ellipse cx="42" cy="38" rx="6" ry="4.5" fill="white" />
      </pattern></defs>
      <rect width="100%" height="100%" fill="url(#pellets)" />
    </svg>
    <div class="container-site relative grid items-center gap-10 py-16 md:py-24 lg:grid-cols-5">
      <div class="lg:col-span-3">
        <p class="text-xs font-bold uppercase tracking-[0.2em] text-white/70">{{ p.tagline }}</p>
        <h1 class="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl md:text-5xl">{{ p.heroTitle || p.companyName }}</h1>
        <p class="mt-5 max-w-2xl text-base leading-relaxed text-white/80 md:text-lg">{{ p.heroSubtitle }}</p>
        <div class="mt-8 flex flex-col gap-3 sm:flex-row">
          <RouterLink to="/products" class="btn bg-white px-6 py-3 text-brand hover:bg-slate-100">Browse products <Icon name="arrow-right" :size="18" /></RouterLink>
          <RouterLink to="/contact" class="btn border border-white/40 px-6 py-3 text-white hover:bg-white/10">Request a quote</RouterLink>
        </div>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-1">
        <RouterLink to="/products?type=Virgin" class="group rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur transition hover:bg-white/15">
          <div class="flex items-center gap-3"><span class="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-400/20 text-sky-200"><Icon name="beaker" /></span>
            <h2 class="text-lg font-bold">Virgin Polymers</h2></div>
          <p class="mt-2 text-sm text-white/75">Prime grades from leading petrochemical producers for demanding applications.</p>
          <span class="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-sky-200 group-hover:gap-2">View range <Icon name="arrow-right" :size="16" /></span>
        </RouterLink>
        <RouterLink to="/products?type=Recycled" class="group rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur transition hover:bg-white/15">
          <div class="flex items-center gap-3"><span class="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-400/20 text-emerald-200"><Icon name="recycle" /></span>
            <h2 class="text-lg font-bold">Recycled Polymers</h2></div>
          <p class="mt-2 text-sm text-white/75">Cleaned, re-processed granules, regrind and flakes. Cost effective and sustainable.</p>
          <span class="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-200 group-hover:gap-2">View range <Icon name="arrow-right" :size="16" /></span>
        </RouterLink>
      </div>
    </div>
  </section>

  <!-- Stats -->
  <section class="border-b border-slate-200 bg-white">
    <div class="container-site grid grid-cols-2 divide-slate-200 py-8 md:grid-cols-4 md:divide-x">
      <div v-for="s in stats" :key="s.label" class="px-4 py-3 text-center">
        <div class="text-2xl font-extrabold text-brand md:text-3xl">{{ s.value }}</div>
        <div class="mt-1 text-sm text-slate-500">{{ s.label }}</div>
      </div>
    </div>
  </section>

  <!-- Categories -->
  <section v-if="categories.length" class="bg-slate-50 py-16">
    <div class="container-site">
      <div class="max-w-2xl"><p class="eyebrow">What we supply</p><h2 class="section-title mt-2">Product categories</h2></div>
      <div class="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <RouterLink v-for="c in categories" :key="c.id" :to="`/products?category=${c.slug}`"
          class="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand hover:shadow-sm">
          <div class="font-semibold text-slate-900 group-hover:text-brand">{{ c.name }}</div>
          <div class="mt-1 text-xs text-slate-500">{{ c.count }} product{{ c.count === 1 ? '' : 's' }}</div>
        </RouterLink>
      </div>
    </div>
  </section>

  <!-- Featured -->
  <section class="py-16">
    <div class="container-site">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div><p class="eyebrow">Our range</p><h2 class="section-title mt-2">Featured products</h2></div>
        <RouterLink to="/products" class="btn-outline">View all products <Icon name="arrow-right" :size="16" /></RouterLink>
      </div>
      <div class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <ProductCard v-for="pr in featured" :key="pr.id" :product="pr" />
      </div>
    </div>
  </section>

  <!-- Why us -->
  <section class="bg-brand-light/60 py-16">
    <div class="container-site">
      <div class="mx-auto max-w-2xl text-center"><p class="eyebrow">Why choose us</p><h2 class="section-title mt-2">A supply partner you can rely on</h2></div>
      <div class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div v-for="r in reasons" :key="r.title" class="card p-6">
          <div class="flex h-12 w-12 items-center justify-center rounded-lg bg-brand text-white"><Icon :name="r.icon" /></div>
          <h3 class="mt-4 font-semibold text-slate-900">{{ r.title }}</h3>
          <p class="mt-2 text-sm leading-relaxed text-slate-600">{{ r.text }}</p>
        </div>
      </div>
    </div>
  </section>

  <!-- Industries -->
  <section v-if="lines(p.industries).length" class="py-16">
    <div class="container-site">
      <div class="max-w-2xl"><p class="eyebrow">Industries we serve</p><h2 class="section-title mt-2">Materials for every manufacturing need</h2></div>
      <div class="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div v-for="i in lines(p.industries)" :key="i" class="flex items-center gap-3 rounded-lg border border-slate-200 px-4 py-3">
          <Icon name="factory" class="shrink-0 text-brand" /><span class="text-sm font-medium text-slate-700">{{ i }}</span>
        </div>
      </div>
    </div>
  </section>

  <!-- Clients -->
  <section v-if="clients.length" class="border-t border-slate-100 bg-slate-50 py-12">
    <div class="container-site">
      <p class="text-center text-sm font-semibold uppercase tracking-wider text-slate-500">Trusted by manufacturers</p>
      <div class="mt-6 flex flex-wrap justify-center gap-3">
        <span v-for="c in clients" :key="c.companyName" class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600">
          {{ c.companyName }}<span v-if="c.city" class="font-normal text-slate-400"> · {{ c.city }}</span>
        </span>
      </div>
    </div>
  </section>

  <!-- CTA -->
  <section class="bg-slate-900 py-14 text-white">
    <div class="container-site flex flex-col items-center justify-between gap-6 text-center md:flex-row md:text-left">
      <div>
        <h2 class="text-2xl font-bold">Need a price for your monthly requirement?</h2>
        <p class="mt-2 text-slate-300">Share the grade and quantity, and we'll get back with our best price.</p>
      </div>
      <div class="flex flex-col gap-3 sm:flex-row">
        <RouterLink to="/contact" class="btn-primary px-6 py-3">Send enquiry</RouterLink>
        <a v-if="p.phone" :href="`tel:${p.phone}`" class="btn border border-white/30 px-6 py-3 text-white hover:bg-white/10"><Icon name="phone" :size="18" />{{ p.phone }}</a>
      </div>
    </div>
  </section>
</template>
