<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../../api'
import { store } from '../../store'
import { whatsappLink, setTitle } from '../../utils'
import Icon from '../../components/Icon.vue'
import ProductThumb from '../../components/ProductThumb.vue'
import ProductCard from '../../components/ProductCard.vue'
import EnquiryForm from '../../components/EnquiryForm.vue'

const route = useRoute()
const product = ref(null), notFound = ref(false), active = ref(0)
const profile = computed(() => store.site.profile)

watch(() => route.params.slug, async (slug) => {
  if (!slug) return
  product.value = null; notFound.value = false; active.value = 0
  try {
    product.value = await api.get('/api/site/products/' + encodeURIComponent(slug))
    setTitle(`${product.value.name} (${product.value.type}) | ${profile.value.companyName}`)
    fetch('/api/site/visits', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: route.fullPath, productId: product.value.id }) }).catch(() => {})
  } catch { notFound.value = true }
}, { immediate: true })

const specs = computed(() => {
  const p = product.value
  if (!p) return []
  return [
    ['Material type', p.type], ['Category', p.category?.name], ['Form', p.form], ['Grade', p.grade],
    ['Melt Flow Index (MFI)', p.mfi], ['Density', p.density], ['Colour', p.color], ['Packaging', p.packaging],
    ['Minimum order', p.minOrderQty], ['Price', p.price || 'On request'],
  ].filter(([, v]) => v)
})
const waText = computed(() => product.value ? `Hello, I need a quote for ${product.value.name}${product.value.grade ? ' (' + product.value.grade + ')' : ''}.` : '')
</script>

<template>
  <div v-if="notFound" class="container-site py-24 text-center">
    <h1 class="text-2xl font-bold">Product not found</h1>
    <RouterLink to="/products" class="btn-primary mt-6">Back to products</RouterLink>
  </div>
  <div v-else-if="!product" class="container-site grid gap-8 py-10 lg:grid-cols-2">
    <div class="aspect-[4/3] animate-pulse rounded-2xl bg-slate-100" /><div class="h-80 animate-pulse rounded-2xl bg-slate-100" />
  </div>
  <template v-else>
    <div class="container-site py-6">
      <nav class="text-sm text-slate-500" aria-label="Breadcrumb">
        <RouterLink to="/" class="hover:text-brand">Home</RouterLink> /
        <RouterLink to="/products" class="hover:text-brand">Products</RouterLink> /
        <RouterLink v-if="product.category" :to="`/products?category=${product.category.slug}`" class="hover:text-brand">{{ product.category.name }}</RouterLink>
      </nav>
    </div>
    <section class="container-site grid gap-8 pb-12 lg:grid-cols-2 lg:gap-12">
      <!-- Gallery -->
      <div>
        <ProductThumb :product="{ ...product, category: product.category?.name }" :src="product.images[active]" rounded="rounded-2xl border border-slate-200" />
        <div v-if="product.images.length > 1" class="mt-3 grid grid-cols-5 gap-2">
          <button v-for="(img, i) in product.images" :key="img" class="overflow-hidden rounded-lg border-2"
            :class="i === active ? 'border-brand' : 'border-transparent'" :aria-label="`Image ${i + 1}`" @click="active = i">
            <img :src="img" alt="" class="aspect-square w-full object-cover" />
          </button>
        </div>
      </div>
      <!-- Summary -->
      <div>
        <span :class="product.type === 'Recycled' ? 'badge-recycled' : 'badge-virgin'">{{ product.type }}</span>
        <h1 class="mt-3 text-2xl font-bold leading-tight text-slate-900 md:text-3xl">{{ product.name }}</h1>
        <p v-if="product.shortDescription" class="mt-3 text-lg leading-relaxed text-slate-600">{{ product.shortDescription }}</p>
        <div class="mt-6 overflow-hidden rounded-xl border border-slate-200">
          <table class="w-full text-sm">
            <caption class="bg-slate-50 px-4 py-3 text-left text-sm font-semibold text-slate-900">Technical specifications</caption>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="[k, v] in specs" :key="k"><th scope="row" class="w-2/5 bg-slate-50/50 px-4 py-2.5 text-left font-medium text-slate-500">{{ k }}</th><td class="px-4 py-2.5 font-medium text-slate-800">{{ v }}</td></tr>
            </tbody>
          </table>
        </div>
        <div class="mt-6 flex flex-col gap-3 sm:flex-row">
          <a href="#enquire" class="btn-primary flex-1 py-3"><Icon name="mail" :size="18" />Enquire now</a>
          <a v-if="profile.whatsApp" :href="whatsappLink(profile.whatsApp, waText)" target="_blank" rel="noopener" class="btn flex-1 bg-[#25D366] py-3 text-white hover:bg-[#1ebe5b]"><Icon name="whatsapp" :size="18" />WhatsApp</a>
          <a v-if="profile.phone" :href="`tel:${profile.phone}`" class="btn-outline flex-1 py-3"><Icon name="phone" :size="18" />Call</a>
        </div>
      </div>
    </section>

    <section class="border-t border-slate-200 bg-slate-50 py-12">
      <div class="container-site grid gap-10 lg:grid-cols-5">
        <div class="lg:col-span-3">
          <h2 class="text-xl font-bold text-slate-900">Product description</h2>
          <p class="prose-plain mt-4">{{ product.description || product.shortDescription }}</p>
          <template v-if="product.applications">
            <h3 class="mt-8 font-semibold text-slate-900">Applications</h3>
            <div class="mt-3 flex flex-wrap gap-2">
              <span v-for="a in product.applications.split(/[,\n]/).map(s => s.trim()).filter(Boolean)" :key="a" class="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-600">{{ a }}</span>
            </div>
          </template>
        </div>
        <div id="enquire" class="card scroll-mt-24 p-6 lg:col-span-2">
          <h2 class="text-lg font-bold text-slate-900">Request a quote</h2>
          <p class="mb-5 mt-1 text-sm text-slate-500">Get price, availability and the test certificate for this grade.</p>
          <EnquiryForm :product="product" compact />
        </div>
      </div>
    </section>

    <section v-if="product.related.length" class="py-12">
      <div class="container-site">
        <h2 class="section-title">Related products</h2>
        <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"><ProductCard v-for="r in product.related" :key="r.id" :product="r" /></div>
      </div>
    </section>
  </template>
</template>
