<script setup>
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { api, qs } from '../../api'
import { store, toast } from '../../store'
import { formatDate, whatsappLink } from '../../utils'
import { confirmAction } from '../../components/Confirm'
import Icon from '../../components/Icon.vue'
import Modal from '../../components/Modal.vue'

const router = useRouter()
const statuses = ['New', 'Contacted', 'Quoted', 'Closed']
const statusClass = { New: 'bg-amber-100 text-amber-800', Contacted: 'bg-sky-100 text-sky-800', Quoted: 'bg-violet-100 text-violet-800', Closed: 'bg-slate-100 text-slate-600' }
const list = ref([]), f = ref({ status: '', search: '' }), selected = ref(null)
const load = async () => { list.value = await api.get('/api/admin/enquiries' + qs(f.value)) }
let t; watch(f, () => { clearTimeout(t); t = setTimeout(load, 250) }, { deep: true, immediate: true })

async function save() {
  await api.put('/api/admin/enquiries/' + selected.value.id, { status: selected.value.status, adminNotes: selected.value.adminNotes })
  toast('Enquiry updated'); selected.value = null; load()
}
async function convert(e) {
  const res = await api.post(`/api/admin/enquiries/${e.id}/convert`)
  toast('Saved as customer'); router.push('/admin/customers?open=' + res.customerId)
}
async function remove(e) {
  if (!confirmAction('Delete this enquiry?')) return
  await api.del('/api/admin/enquiries/' + e.id); selected.value = null; toast('Enquiry deleted'); load()
}
async function exportCsv() {
  const res = await api.raw('/api/admin/enquiries/export' + qs(f.value))
  const blob = await res.blob()
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `enquiries-${new Date().toISOString().slice(0, 10)}.csv`; a.click()
  URL.revokeObjectURL(a.href)
}
const replyText = (e) => `Hello ${e.name}, thank you for your enquiry${e.product ? ' about ' + e.product : ''} with ${store.site.profile.companyName}.`
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-2">
      <button v-for="s in ['', ...statuses]" :key="s" class="rounded-full border px-3 py-1.5 text-sm font-medium"
        :class="f.status === s ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white text-slate-600'" @click="f.status = s">{{ s || 'All' }}</button>
      <input v-model="f.search" type="search" class="input ml-auto max-w-xs" placeholder="Search enquiries" aria-label="Search" />
      <button class="btn-outline" @click="exportCsv"><Icon name="download" :size="18" />Export</button>
    </div>
    <div v-if="!list.length" class="card p-10 text-center text-slate-500">No enquiries found.</div>
    <div v-else class="grid gap-3">
      <button v-for="e in list" :key="e.id" class="card flex flex-col gap-2 p-4 text-left hover:border-brand sm:flex-row sm:items-start" @click="selected = { ...e }">
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-semibold text-slate-900">{{ e.name }}</span><span v-if="e.company" class="text-sm text-slate-500">· {{ e.company }}</span>
            <span v-if="e.customer" class="badge bg-slate-100 text-slate-600">Customer</span>
          </div>
          <div class="mt-1 flex flex-wrap gap-x-4 text-sm text-slate-500"><span v-if="e.phone">{{ e.phone }}</span><span v-if="e.email">{{ e.email }}</span></div>
          <p v-if="e.product" class="mt-1 text-sm font-medium text-brand">{{ e.product }}<span v-if="e.quantity" class="text-slate-500"> · {{ e.quantity }}</span></p>
          <p v-if="e.message" class="mt-1 line-clamp-2 text-sm text-slate-600">{{ e.message }}</p>
        </div>
        <div class="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
          <span class="badge" :class="statusClass[e.status]">{{ e.status }}</span>
          <span class="text-xs text-slate-400">{{ formatDate(e.createdAt, true) }}</span>
        </div>
      </button>
    </div>

    <Modal v-if="selected" :title="`Enquiry from ${selected.name}`" wide @close="selected = null">
      <dl class="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt class="text-slate-500">Company</dt><dd class="font-medium">{{ selected.company || '—' }}</dd></div>
        <div><dt class="text-slate-500">Received</dt><dd class="font-medium">{{ formatDate(selected.createdAt, true) }}</dd></div>
        <div><dt class="text-slate-500">Phone</dt><dd class="font-medium">{{ selected.phone || '—' }}</dd></div>
        <div><dt class="text-slate-500">Email</dt><dd class="break-all font-medium">{{ selected.email || '—' }}</dd></div>
        <div><dt class="text-slate-500">Product</dt><dd class="font-medium">{{ selected.product || 'General enquiry' }}</dd></div>
        <div><dt class="text-slate-500">Quantity</dt><dd class="font-medium">{{ selected.quantity || '—' }}</dd></div>
        <div class="sm:col-span-2"><dt class="text-slate-500">Message</dt><dd class="mt-1 whitespace-pre-line rounded-lg bg-slate-50 p-3">{{ selected.message || '—' }}</dd></div>
      </dl>
      <div class="mt-4 flex flex-wrap gap-2">
        <a v-if="selected.phone" :href="whatsappLink(selected.phone, replyText(selected))" target="_blank" class="btn bg-[#25D366] text-white"><Icon name="whatsapp" :size="18" />WhatsApp</a>
        <a v-if="selected.phone" :href="`tel:${selected.phone}`" class="btn-outline"><Icon name="phone" :size="18" />Call</a>
        <a v-if="selected.email" :href="`mailto:${selected.email}?subject=${encodeURIComponent('Re: your enquiry')}`" class="btn-outline"><Icon name="mail" :size="18" />Email</a>
        <button v-if="!selected.customerId" class="btn-outline" @click="convert(selected)"><Icon name="users" :size="18" />Save as customer</button>
        <RouterLink v-else :to="`/admin/customers?open=${selected.customerId}`" class="btn-outline"><Icon name="users" :size="18" />View customer</RouterLink>
      </div>
      <form class="mt-6 space-y-4 border-t border-slate-100 pt-4" @submit.prevent="save">
        <div><span class="label">Status</span>
          <div class="flex flex-wrap gap-2"><label v-for="s in statuses" :key="s" class="cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium"
            :class="selected.status === s ? 'border-brand bg-brand text-white' : 'border-slate-300'"><input v-model="selected.status" type="radio" :value="s" class="sr-only" />{{ s }}</label></div></div>
        <div><label class="label">Internal notes</label><textarea v-model="selected.adminNotes" class="input" rows="3" placeholder="Quoted ₹96/kg, follow up Monday…" /></div>
        <div class="flex justify-between gap-2"><button type="button" class="btn-ghost text-red-600" @click="remove(selected)"><Icon name="trash" :size="18" />Delete</button>
          <button class="btn-primary">Save</button></div>
      </form>
    </Modal>
  </div>
</template>
