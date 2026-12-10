<script setup>
import { onMounted, ref, watch } from 'vue'
import { api, qs } from '../../api'
import { toast } from '../../store'
import { formatDate } from '../../utils'
import { confirmAction } from '../../components/Confirm'
import Icon from '../../components/Icon.vue'
import ProductThumb from '../../components/ProductThumb.vue'

const data = ref({ items: [], limit: 0, used: 0 }), categories = ref([])
const f = ref({ search: '', type: '', categoryId: '' })
async function load() { data.value = await api.get('/api/admin/products' + qs(f.value)) }
onMounted(async () => { categories.value = await api.get('/api/admin/categories') })
let t; watch(f, () => { clearTimeout(t); t = setTimeout(load, 250) }, { deep: true, immediate: true })

async function remove(p) {
  if (!confirmAction(`Delete "${p.name}"? This cannot be undone.`)) return
  await api.del('/api/admin/products/' + p.id); toast('Product deleted'); load()
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <input v-model="f.search" type="search" class="input max-w-xs" placeholder="Search products" aria-label="Search" />
      <select v-model="f.type" class="input w-auto" aria-label="Type"><option value="">All types</option><option>Virgin</option><option>Recycled</option></select>
      <select v-model="f.categoryId" class="input w-auto" aria-label="Category"><option value="">All categories</option><option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option></select>
      <span class="text-sm text-slate-500">{{ data.used }}{{ data.limit ? ' / ' + data.limit : '' }} products used</span>
      <RouterLink to="/admin/products/new" class="btn-primary ml-auto"><Icon name="plus" :size="18" />Add product</RouterLink>
    </div>

    <div v-if="!data.items.length" class="card p-10 text-center text-slate-500">No products found. <RouterLink to="/admin/products/new" class="font-medium text-brand">Add your first product</RouterLink>.</div>
    <div v-else class="table-wrap">
      <table class="table">
        <thead><tr><th>Product</th><th class="hidden md:table-cell">Category</th><th>Type</th><th class="hidden sm:table-cell">Status</th><th class="hidden lg:table-cell">Views</th><th class="hidden lg:table-cell">Updated</th><th></th></tr></thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="p in data.items" :key="p.id" class="hover:bg-slate-50">
            <td>
              <RouterLink :to="`/admin/products/${p.id}`" class="flex items-center gap-3">
                <div class="w-16 shrink-0"><ProductThumb :product="p" :src="p.image" rounded="rounded-md" /></div>
                <div class="min-w-0"><div class="font-medium text-slate-900 hover:text-brand">{{ p.name }}</div><div class="text-xs text-slate-500">{{ p.grade }} {{ p.form ? '· ' + p.form : '' }}</div></div>
              </RouterLink>
            </td>
            <td class="hidden text-slate-600 md:table-cell">{{ p.category || '—' }}</td>
            <td><span :class="p.type === 'Recycled' ? 'badge-recycled' : 'badge-virgin'">{{ p.type }}</span></td>
            <td class="hidden sm:table-cell">
              <span class="badge" :class="p.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'">{{ p.isActive ? 'Live' : 'Hidden' }}</span>
              <Icon v-if="p.isFeatured" name="star" :size="16" class="ml-1 inline text-amber-500" />
            </td>
            <td class="hidden tabular-nums text-slate-600 lg:table-cell">{{ p.viewCount }}</td>
            <td class="hidden whitespace-nowrap text-slate-500 lg:table-cell">{{ formatDate(p.updatedAt) }}</td>
            <td class="whitespace-nowrap text-right">
              <RouterLink :to="`/admin/products/${p.id}`" class="btn-ghost p-2" aria-label="Edit"><Icon name="edit" :size="18" /></RouterLink>
              <button class="btn-ghost p-2 text-red-600" aria-label="Delete" @click="remove(p)"><Icon name="trash" :size="18" /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
