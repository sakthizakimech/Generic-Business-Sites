<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../../api'
import { toast } from '../../store'
import { money } from '../../utils'
import Icon from '../../components/Icon.vue'
import Modal from '../../components/Modal.vue'

const list = ref([]), editing = ref(null), error = ref('')
const load = async () => { list.value = await api.get('/api/super/plans') }
onMounted(load)
function open(p) { error.value = ''; editing.value = p ? { ...p } : { name: '', description: '', priceYearly: 0, currency: 'INR', maxProducts: 50, allowCustomDomain: false, features: '', isActive: true, sortOrder: list.value.length + 1 } }
async function save() {
  try {
    if (editing.value.id) await api.put('/api/super/plans/' + editing.value.id, editing.value)
    else await api.post('/api/super/plans', editing.value)
    editing.value = null; toast('Plan saved'); load()
  } catch (e) { error.value = e.message }
}
</script>

<template>
  <div class="max-w-5xl space-y-4">
    <div class="flex items-center justify-between"><p class="text-sm text-slate-500">Yearly plans you offer. You choose one when adding a customer; customers also see them on their Subscription page.</p>
      <button class="btn-primary" @click="open(null)"><Icon name="plus" :size="18" />Add plan</button></div>
    <div class="grid gap-4 md:grid-cols-3">
      <div v-for="p in list" :key="p.id" class="card p-5" :class="p.isActive ? '' : 'opacity-60'">
        <div class="flex items-start justify-between"><h3 class="font-bold">{{ p.name }}</h3><button class="btn-ghost p-1.5" aria-label="Edit" @click="open(p)"><Icon name="edit" :size="18" /></button></div>
        <p class="text-2xl font-extrabold">{{ money(p.priceYearly, p.currency) }}<span class="text-sm font-normal text-slate-500">/yr</span></p>
        <ul class="mt-3 space-y-1 text-sm text-slate-600">
          <li>{{ p.maxProducts ? `Up to ${p.maxProducts} products` : 'Unlimited products' }}</li>
          <li>{{ p.allowCustomDomain ? 'Custom domain included' : 'Sub-domain only' }}</li>
          <li>{{ p.tenants }} customer(s) on this plan</li>
          <li v-if="!p.isActive" class="font-semibold text-red-600">Hidden from sale</li>
        </ul>
      </div>
    </div>
    <Modal v-if="editing" :title="editing.id ? 'Edit plan' : 'Add plan'" @close="editing = null">
      <form class="space-y-4" @submit.prevent="save">
        <div class="grid gap-4 sm:grid-cols-2">
          <div><label class="label">Name</label><input v-model="editing.name" class="input" required /></div>
          <div><label class="label">Price per year</label><input v-model.number="editing.priceYearly" type="number" min="0" class="input" required /></div>
          <div><label class="label">Max products (0 = unlimited)</label><input v-model.number="editing.maxProducts" type="number" min="0" class="input" /></div>
          <div><label class="label">Display order</label><input v-model.number="editing.sortOrder" type="number" class="input" /></div>
        </div>
        <div><label class="label">Short description</label><input v-model="editing.description" class="input" /></div>
        <div><label class="label">Features (one per line)</label><textarea v-model="editing.features" class="input" rows="5" /></div>
        <label class="flex items-center gap-2 text-sm"><input v-model="editing.allowCustomDomain" type="checkbox" class="rounded text-brand" />Allow own domain</label>
        <label class="flex items-center gap-2 text-sm"><input v-model="editing.isActive" type="checkbox" class="rounded text-brand" />Available for sale</label>
        <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
        <div class="flex justify-end gap-2"><button type="button" class="btn-outline" @click="editing = null">Cancel</button><button class="btn-primary">Save</button></div>
      </form>
    </Modal>
  </div>
</template>
