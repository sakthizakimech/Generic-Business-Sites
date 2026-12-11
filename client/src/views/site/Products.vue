<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, qs } from '../../api'
import Icon from '../../components/Icon.vue'
import ProductCard from '../../components/ProductCard.vue'
import { biz, countLabel } from '../../biz'

const route = useRoute(), router = useRouter()
const categories = ref([]), data = ref({ items: [], total: 0 }), loading = ref(true)
const search = ref(route.query.search || '')
const showFilters = ref(false)

const filters = computed(() => ({
  type: route.query.type || '', category: route.query.category || '',
  search: route.query.search || '', sort: route.query.sort || '', page: Number(route.query.page || 1),
}))
const heading = computed(() => {
  const cat = categories.value.find(c => c.slug === filters.value.category)
  if (cat) return cat.name
  const v = biz.value.variants?.options.find(o => o.value === filters.value.type)
  return v ? v.title : `Our ${biz.value.items}`
})

function setFilter(key, value) {
  const q = { ...route.query, [key]: value || undefined, page: undefined }
  router.push({ path: '/products', query: q })
}
function clearAll() { search.value = ''; router.push('/products') }

async function load() {
  loading.value = true
  try { data.value = await api.get('/api/site/products' + qs({ ...filters.value, pageSize: 24 })) }
  finally { loading.value = false }
}
onMounted(async () => { categories.value = await api.get('/api/site/categories') })
watch(filters, load, { immediate: true })
watch(() => route.query.search, (v) => { search.value = v || '' })
const pages = computed(() => Math.ceil(data.value.total / 24))
const activeCount = computed(() => ['type', 'category', 'search'].filter(k => filters.value[k]).length)
const plural = computed(() => (biz.value.items || 'Products').toLowerCase())
</script>

<template>
  <section class="border-b border-slate-200 bg-slate-50">
    <div class="container-site py-8 md:py-10">
      <nav class="text-sm text-slate-500" aria-label="Breadcrumb"><RouterLink to="/" class="hover:text-brand">Home</RouterLink> / {{ biz.items }}</nav>
      <h1 class="mt-2 text-3xl font-bold text-slate-900">{{ heading }}</h1>
      <form class="mt-5 flex max-w-xl gap-2" @submit.prevent="setFilter('search', search.trim())">
        <div class="relative flex-1">
          <Icon name="search" :size="18" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input v-model="search" type="search" class="input py-2.5 pl-10" :placeholder="biz.searchPlaceholder" aria-label="Search" />
        </div>
        <button class="btn-primary">Search</button>
      </form>
    </div>
  </section>

  <div class="container-site grid gap-8 py-8 lg:grid-cols-[240px_1fr]">
    <!-- Filters -->
    <aside>
      <button class="btn-outline mb-4 w-full lg:hidden" @click="showFilters = !showFilters">
        Filters<span v-if="activeCount" class="badge bg-brand text-white">{{ activeCount }}</span><Icon name="chevron-down" :size="16" />
      </button>
      <div class="space-y-6 lg:block" :class="showFilters ? 'block' : 'hidden'">
        <div v-if="biz.variants">
          <h2 class="mb-2 text-sm font-semibold text-slate-900">{{ biz.variants.label }}</h2>
          <div class="flex flex-wrap gap-2 lg:flex-col">
            <button v-for="t in ['', ...biz.variants.options.map(o => o.value)]" :key="t" class="rounded-lg border px-3 py-2 text-left text-sm font-medium transition"
              :class="filters.type === t ? 'border-brand bg-brand-light text-brand' : 'border-slate-200 text-slate-600 hover:border-slate-300'"
              @click="setFilter('type', t)">{{ t || 'All' }}</button>
          </div>
        </div>
        <div>
          <h2 class="mb-2 text-sm font-semibold text-slate-900">Category</h2>
          <ul class="space-y-1">
            <li><button class="w-full rounded-md px-2 py-1.5 text-left text-sm" :class="!filters.category ? 'font-semibold text-brand' : 'text-slate-600 hover:bg-slate-50'" @click="setFilter('category', '')">All categories</button></li>
            <li v-for="c in categories" :key="c.id">
              <button class="flex w-full justify-between rounded-md px-2 py-1.5 text-left text-sm"
                :class="filters.category === c.slug ? 'font-semibold text-brand' : 'text-slate-600 hover:bg-slate-50'" @click="setFilter('category', c.slug)">
                <span>{{ c.name }}</span><span class="text-slate-400">{{ c.count }}</span>
              </button>
            </li>
          </ul>
        </div>
        <button v-if="activeCount" class="text-sm font-medium text-brand underline" @click="clearAll">Clear all filters</button>
      </div>
    </aside>

    <!-- Results -->
    <div>
      <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-slate-500">{{ countLabel(data.total) }} found</p>
        <select class="input w-auto" :value="filters.sort" aria-label="Sort" @change="setFilter('sort', $event.target.value)">
          <option value="">Sort: Recommended</option><option value="name">Name A–Z</option><option value="popular">Most viewed</option>
        </select>
      </div>
      <div v-if="loading" class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <div v-for="i in 6" :key="i" class="h-80 animate-pulse rounded-xl bg-slate-100" />
      </div>
      <div v-else-if="!data.items.length" class="rounded-xl border border-dashed border-slate-300 p-12 text-center">
        <p class="font-semibold text-slate-700">Nothing matches your search.</p>
        <p class="mt-1 text-sm text-slate-500">Can't find what you need? Send us a message and we'll help.</p>
        <div class="mt-4 flex justify-center gap-2"><button class="btn-outline" @click="clearAll">Clear filters</button><RouterLink to="/contact" class="btn-primary">Contact us</RouterLink></div>
      </div>
      <div v-else class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <ProductCard v-for="p in data.items" :key="p.id" :product="p" />
      </div>
      <div v-if="pages > 1" class="mt-8 flex justify-center gap-1">
        <button v-for="n in pages" :key="n" class="h-10 w-10 rounded-lg text-sm font-semibold"
          :class="n === filters.page ? 'bg-brand text-white' : 'border border-slate-200 text-slate-600 hover:border-brand'"
          @click="router.push({ query: { ...route.query, page: n } })">{{ n }}</button>
      </div>
    </div>
  </div>
</template>
