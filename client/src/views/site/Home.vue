<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../../api'
import { store } from '../../store'
import { lines } from '../../utils'
import Icon from '../../components/Icon.vue'
import ProductCard from '../../components/ProductCard.vue'
import { biz, countLabel } from '../../biz'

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
  p.value.clientsServed && { value: p.value.clientsServed.toLocaleString('en-IN') + '+', label: biz.value.clientsLabel },
  p.value.statValue && { value: p.value.statValue, label: p.value.statLabel || biz.value.statLabel },
  categories.value.length && { value: categories.value.length, label: 'Categories' },
].filter(Boolean))
const reasons = computed(() => biz.value.reasons || [])
const cta = computed(() => p.value.ctaLabel || biz.value.cta)
const items = computed(() => (biz.value.items || 'Products').toLowerCase())

// Banner style for each theme
const theme = computed(() => store.site.appearance?.theme || 'classic')
const hero = computed(() => ({
  classic: { section: 'bg-slate-900 text-white', overlay: 'bg-gradient-to-br from-brand-dark via-brand to-slate-900 opacity-95', pattern: 'white',
    eyebrow: 'text-white/70', sub: 'text-white/80', btn1: 'bg-white text-brand hover:bg-slate-100', btn2: 'border border-white/40 text-white hover:bg-white/10',
    card: 'border-white/15 bg-white/10 backdrop-blur hover:bg-white/15', cardText: 'text-white/75', cardLink: 'text-white' },
  modern: { section: 'bg-gradient-to-br from-brand-light via-white to-brand-light/60 text-slate-900', overlay: '', pattern: 'rgb(var(--brand))',
    eyebrow: 'text-brand', sub: 'text-slate-600', btn1: 'bg-brand text-white hover:bg-brand-dark', btn2: 'border border-slate-300 bg-white text-slate-700 hover:border-brand hover:text-brand',
    card: 'border-slate-200 bg-white shadow-sm hover:shadow-md', cardText: 'text-slate-600', cardLink: 'text-brand' },
  elegant: { section: 'bg-[#f3ece1] text-slate-900', overlay: '', pattern: '',
    eyebrow: 'text-brand', sub: 'text-slate-600', btn1: 'bg-slate-900 text-white hover:bg-brand', btn2: 'border border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white',
    card: 'border-[#e2d6c3] bg-[#fffdf9] hover:border-brand', cardText: 'text-slate-600', cardLink: 'text-brand' },
  bold: { section: 'bg-brand text-white', overlay: '', pattern: 'white',
    eyebrow: 'text-white/80', sub: 'text-white/85', btn1: 'bg-slate-900 text-white hover:bg-black', btn2: 'border-2 border-white text-white hover:bg-white hover:text-brand',
    card: 'border-white/25 bg-black/15 hover:bg-black/25', cardText: 'text-white/80', cardLink: 'text-white' },
}[theme.value] || {}))

// Right side of the banner: the business's variants (e.g. Virgin / Recycled), else its top categories.
const heroCards = computed(() => {
  if (biz.value.variants) return biz.value.variants.options.map(o => ({ to: '/products?type=' + encodeURIComponent(o.value), title: o.title, text: o.text, icon: o.icon }))
  return categories.value.slice(0, 3).map(c => ({ to: '/products?category=' + c.slug, title: c.name, text: countLabel(c.count), icon: biz.value.icon }))
})

</script>

<template>
  <!-- Banner -->
  <section class="relative overflow-hidden" :class="hero.section">
    <div v-if="hero.overlay" class="absolute inset-0" :class="hero.overlay" />
    <svg v-if="hero.pattern" class="absolute inset-0 h-full w-full" :class="theme === 'modern' ? 'opacity-[0.06]' : 'opacity-[0.10]'" aria-hidden="true">
      <defs><pattern id="dots" width="56" height="56" patternUnits="userSpaceOnUse">
        <ellipse cx="14" cy="14" rx="7" ry="5" :fill="hero.pattern" /><ellipse cx="42" cy="38" rx="6" ry="4.5" :fill="hero.pattern" />
      </pattern></defs>
      <rect width="100%" height="100%" fill="url(#dots)" />
    </svg>
    <div class="container-site relative grid items-center gap-10 py-16 md:py-24" :class="heroCards.length ? 'lg:grid-cols-5' : ''">
      <div :class="heroCards.length ? 'lg:col-span-3' : 'mx-auto max-w-3xl text-center'">
        <p class="text-xs font-bold uppercase tracking-[0.2em]" :class="hero.eyebrow">{{ p.tagline }}</p>
        <h1 class="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl md:text-5xl">{{ p.heroTitle || p.companyName }}</h1>
        <p class="mt-5 max-w-2xl text-base leading-relaxed md:text-lg" :class="[hero.sub, heroCards.length ? '' : 'mx-auto']">{{ p.heroSubtitle }}</p>
        <div class="mt-8 flex flex-col gap-3 sm:flex-row" :class="heroCards.length ? '' : 'justify-center'">
          <RouterLink to="/products" class="btn px-6 py-3" :class="hero.btn1">View {{ items }} <Icon name="arrow-right" :size="18" /></RouterLink>
          <RouterLink to="/contact" class="btn px-6 py-3" :class="hero.btn2">{{ cta }}</RouterLink>
        </div>
      </div>
      <div v-if="heroCards.length" class="grid gap-4 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-1">
        <RouterLink v-for="c in heroCards" :key="c.to" :to="c.to" class="group rounded-2xl border p-6 transition" :class="hero.card">
          <div class="flex items-center gap-3">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" :class="theme === 'classic' || theme === 'bold' ? 'bg-white/15' : 'bg-brand-light text-brand'"><Icon :name="c.icon || 'tag'" /></span>
            <h2 class="text-lg font-bold">{{ c.title }}</h2>
          </div>
          <p class="mt-2 text-sm" :class="hero.cardText">{{ c.text }}</p>
          <span class="mt-3 inline-flex items-center gap-1 text-sm font-semibold group-hover:gap-2" :class="hero.cardLink">View <Icon name="arrow-right" :size="16" /></span>
        </RouterLink>
      </div>
    </div>
  </section>

  <!-- Numbers -->
  <section v-if="stats.length" class="border-b border-slate-200 bg-white">
    <div class="container-site grid grid-cols-2 divide-slate-200 py-8 md:divide-x" :class="['', 'md:grid-cols-1', 'md:grid-cols-2', 'md:grid-cols-3', 'md:grid-cols-4'][stats.length]">
      <div v-for="s in stats" :key="s.label" class="px-4 py-3 text-center">
        <div class="font-heading text-2xl font-extrabold text-brand md:text-3xl">{{ s.value }}</div>
        <div class="mt-1 text-sm text-slate-500">{{ s.label }}</div>
      </div>
    </div>
  </section>

  <!-- Categories -->
  <section v-if="categories.length" class="bg-slate-50 py-16">
    <div class="container-site">
      <div class="max-w-2xl"><p class="eyebrow">Browse</p><h2 class="section-title mt-2">Categories</h2></div>
      <div class="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <RouterLink v-for="c in categories" :key="c.id" :to="`/products?category=${c.slug}`"
          class="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand hover:shadow-sm">
          <div class="font-semibold text-slate-900 group-hover:text-brand">{{ c.name }}</div>
          <div class="mt-1 text-xs text-slate-500">{{ countLabel(c.count) }}</div>
        </RouterLink>
      </div>
    </div>
  </section>

  <!-- Featured -->
  <section v-if="featured.length" class="py-16">
    <div class="container-site">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div><p class="eyebrow">Featured</p><h2 class="section-title mt-2">Our {{ items }}</h2></div>
        <RouterLink to="/products" class="btn-outline">View all <Icon name="arrow-right" :size="16" /></RouterLink>
      </div>
      <div class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <ProductCard v-for="pr in featured" :key="pr.id" :product="pr" />
      </div>
    </div>
  </section>

  <!-- Why us -->
  <section class="bg-brand-light/60 py-16">
    <div class="container-site">
      <div class="mx-auto max-w-2xl text-center"><p class="eyebrow">Why choose us</p><h2 class="section-title mt-2">{{ biz.reasonsTitle }}</h2></div>
      <div class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div v-for="r in reasons" :key="r.title" class="card p-6">
          <div class="flex h-12 w-12 items-center justify-center rounded-lg bg-brand text-white"><Icon :name="r.icon" /></div>
          <h3 class="mt-4 font-semibold text-slate-900">{{ r.title }}</h3>
          <p class="mt-2 text-sm leading-relaxed text-slate-600">{{ r.text }}</p>
        </div>
      </div>
    </div>
  </section>

  <!-- Highlights (industries served, occasions, etc.) -->
  <section v-if="lines(p.industries).length" class="py-16">
    <div class="container-site">
      <div class="max-w-2xl"><h2 class="section-title">{{ p.highlightsTitle || biz.highlightsTitle }}</h2></div>
      <div class="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div v-for="i in lines(p.industries)" :key="i" class="flex items-center gap-3 rounded-lg border border-slate-200 px-4 py-3">
          <Icon :name="biz.highlightIcon || 'check'" class="shrink-0 text-brand" /><span class="text-sm font-medium text-slate-700">{{ i }}</span>
        </div>
      </div>
    </div>
  </section>

  <!-- Clients -->
  <section v-if="clients.length" class="border-t border-slate-100 bg-slate-50 py-12">
    <div class="container-site">
      <p class="text-center text-sm font-semibold uppercase tracking-wider text-slate-500">{{ biz.clientsTitle }}</p>
      <div class="mt-6 flex flex-wrap justify-center gap-3">
        <span v-for="c in clients" :key="c.companyName" class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600">
          {{ c.companyName }}<span v-if="c.city" class="font-normal text-slate-400"> · {{ c.city }}</span>
        </span>
      </div>
    </div>
  </section>

  <!-- Call to action -->
  <section class="py-14 text-white" :class="theme === 'bold' ? 'bg-slate-900' : theme === 'classic' ? 'bg-slate-900' : 'bg-brand'">
    <div class="container-site flex flex-col items-center justify-between gap-6 text-center md:flex-row md:text-left">
      <div>
        <h2 class="text-2xl font-bold">{{ biz.ctaTitle }}</h2>
        <p class="mt-2 text-white/80">{{ biz.ctaText }}</p>
      </div>
      <div class="flex flex-col gap-3 sm:flex-row">
        <RouterLink to="/contact" class="btn px-6 py-3" :class="theme === 'classic' || theme === 'bold' ? 'bg-brand text-white hover:bg-brand-dark' : 'bg-white text-brand hover:bg-slate-100'">{{ cta }}</RouterLink>
        <a v-if="p.phone" :href="`tel:${p.phone}`" class="btn border border-white/40 px-6 py-3 text-white hover:bg-white/10"><Icon name="phone" :size="18" />{{ p.phone }}</a>
      </div>
    </div>
  </section>
</template>
