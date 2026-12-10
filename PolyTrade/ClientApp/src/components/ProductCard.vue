<script setup>
import ProductThumb from './ProductThumb.vue'
import Icon from './Icon.vue'
defineProps({ product: Object })
</script>

<template>
  <RouterLink :to="`/products/${product.slug}`"
    class="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md">
    <div class="relative">
      <ProductThumb :product="product" :src="product.image" />
      <span class="absolute left-3 top-3" :class="product.type === 'Recycled' ? 'badge-recycled' : 'badge-virgin'">{{ product.type }}</span>
    </div>
    <div class="flex flex-1 flex-col p-4">
      <p v-if="product.category" class="text-xs font-semibold uppercase tracking-wide text-slate-400">{{ product.category }}</p>
      <h3 class="mt-1 font-semibold leading-snug text-slate-900 group-hover:text-brand">{{ product.name }}</h3>
      <dl class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <div v-if="product.grade"><dt class="inline">Grade:</dt> <dd class="inline font-medium text-slate-700">{{ product.grade }}</dd></div>
        <div v-if="product.form"><dt class="inline">Form:</dt> <dd class="inline font-medium text-slate-700">{{ product.form }}</dd></div>
      </dl>
      <p v-if="product.shortDescription" class="mt-2 line-clamp-2 text-sm text-slate-500">{{ product.shortDescription }}</p>
      <div class="mt-auto flex items-center justify-between pt-4">
        <span class="text-sm font-semibold text-slate-700">{{ product.price || 'Price on request' }}</span>
        <span class="inline-flex items-center gap-1 text-sm font-semibold text-brand">Details <Icon name="arrow-right" :size="16" /></span>
      </div>
    </div>
  </RouterLink>
</template>
