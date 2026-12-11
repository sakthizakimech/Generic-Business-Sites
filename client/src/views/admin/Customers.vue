<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api, qs } from '../../api'
import { toast } from '../../store'
import { formatDate, whatsappLink } from '../../utils'
import { confirmAction } from '../../components/Confirm'
import Icon from '../../components/Icon.vue'
import Modal from '../../components/Modal.vue'

const route = useRoute()
const list = ref([]), search = ref(''), editing = ref(null), viewing = ref(null), error = ref('')
const blank = { companyName: '', contactPerson: '', email: '', phone: '', gstNo: '', city: '', country: 'India', notes: '', showOnWebsite: false }
const form = reactive({ ...blank })
const load = async () => { list.value = await api.get('/api/admin/customers' + qs({ search: search.value })) }
let t; watch(search, () => { clearTimeout(t); t = setTimeout(load, 250) })
onMounted(async () => { await load(); if (route.query.open) view(Number(route.query.open)) })

function open(c) { error.value = ''; editing.value = c || {}; Object.assign(form, blank, c ? Object.fromEntries(Object.keys(blank).map(k => [k, c[k] ?? blank[k]])) : {}) }
async function save() {
  try {
    if (editing.value.id) await api.put('/api/admin/customers/' + editing.value.id, form)
    else await api.post('/api/admin/customers', form)
    editing.value = null; toast('Customer saved'); load()
  } catch (e) { error.value = e.message }
}
async function remove(c) {
  if (!confirmAction(`Delete customer "${c.companyName}"?`)) return
  await api.del('/api/admin/customers/' + c.id); toast('Customer deleted'); load()
}
async function view(id) { viewing.value = await api.get('/api/admin/customers/' + id) }
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <input v-model="search" type="search" class="input max-w-xs" placeholder="Search name, phone, city…" aria-label="Search customers" />
      <span class="text-sm text-slate-500">{{ list.length }} customers</span>
      <button class="btn-primary ml-auto" @click="open(null)"><Icon name="plus" :size="18" />Add customer</button>
    </div>
    <div v-if="!list.length" class="card p-10 text-center text-slate-500">No customers yet. Add one, or convert an enquiry into a customer.</div>
    <div v-else class="table-wrap">
      <table class="table">
        <thead><tr><th>Customer</th><th class="hidden md:table-cell">Contact</th><th class="hidden sm:table-cell">City</th><th class="hidden lg:table-cell">GSTIN</th><th>Enquiries</th><th></th></tr></thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="c in list" :key="c.id" class="hover:bg-slate-50">
            <td><button class="text-left font-medium text-slate-900 hover:text-brand" @click="view(c.id)">{{ c.companyName }}</button>
              <div v-if="c.showOnWebsite" class="text-xs text-emerald-600">Shown on website</div></td>
            <td class="hidden md:table-cell"><div>{{ c.contactPerson }}</div><div class="text-xs text-slate-500">{{ c.phone }} {{ c.email }}</div></td>
            <td class="hidden sm:table-cell">{{ c.city }}</td>
            <td class="hidden font-mono text-xs lg:table-cell">{{ c.gstNo }}</td>
            <td class="tabular-nums">{{ c.enquiries }}</td>
            <td class="whitespace-nowrap text-right">
              <a v-if="c.phone" :href="whatsappLink(c.phone)" target="_blank" class="btn-ghost p-2 text-emerald-600" aria-label="WhatsApp"><Icon name="whatsapp" :size="18" /></a>
              <button class="btn-ghost p-2" aria-label="Edit" @click="open(c)"><Icon name="edit" :size="18" /></button>
              <button class="btn-ghost p-2 text-red-600" aria-label="Delete" @click="remove(c)"><Icon name="trash" :size="18" /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Modal v-if="editing" :title="editing.id ? 'Edit customer' : 'Add customer'" wide @close="editing = null">
      <form class="grid gap-4 sm:grid-cols-2" @submit.prevent="save">
        <div class="sm:col-span-2"><label class="label">Customer or company name *</label><input v-model="form.companyName" class="input" required maxlength="200" /></div>
        <div><label class="label">Contact person</label><input v-model="form.contactPerson" class="input" maxlength="120" /></div>
        <div><label class="label">Phone</label><input v-model="form.phone" class="input" type="tel" maxlength="40" /></div>
        <div><label class="label">Email</label><input v-model="form.email" class="input" type="email" maxlength="200" /></div>
        <div><label class="label">GSTIN</label><input v-model="form.gstNo" class="input uppercase" maxlength="30" /></div>
        <div><label class="label">City</label><input v-model="form.city" class="input" maxlength="80" /></div>
        <div><label class="label">Country</label><input v-model="form.country" class="input" maxlength="80" /></div>
        <div class="sm:col-span-2"><label class="label">Notes</label><textarea v-model="form.notes" class="input" rows="3" maxlength="4000" placeholder="Grades they buy, monthly volume, payment terms…" /></div>
        <label class="flex items-center gap-2 text-sm sm:col-span-2"><input v-model="form.showOnWebsite" type="checkbox" class="rounded text-brand" />Show company name in "Trusted by" section on the website</label>
        <p v-if="error" class="text-sm text-red-600 sm:col-span-2">{{ error }}</p>
        <div class="flex justify-end gap-2 sm:col-span-2"><button type="button" class="btn-outline" @click="editing = null">Cancel</button><button class="btn-primary">Save</button></div>
      </form>
    </Modal>

    <Modal v-if="viewing" :title="viewing.customer.companyName" wide @close="viewing = null">
      <dl class="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt class="text-slate-500">Contact</dt><dd class="font-medium">{{ viewing.customer.contactPerson || '—' }}</dd></div>
        <div><dt class="text-slate-500">Phone</dt><dd class="font-medium">{{ viewing.customer.phone || '—' }}</dd></div>
        <div><dt class="text-slate-500">Email</dt><dd class="font-medium">{{ viewing.customer.email || '—' }}</dd></div>
        <div><dt class="text-slate-500">GSTIN</dt><dd class="font-medium">{{ viewing.customer.gstNo || '—' }}</dd></div>
        <div><dt class="text-slate-500">Location</dt><dd class="font-medium">{{ [viewing.customer.city, viewing.customer.country].filter(Boolean).join(', ') || '—' }}</dd></div>
        <div><dt class="text-slate-500">Customer since</dt><dd class="font-medium">{{ formatDate(viewing.customer.createdAt) }}</dd></div>
        <div v-if="viewing.customer.notes" class="sm:col-span-2"><dt class="text-slate-500">Notes</dt><dd class="whitespace-pre-line">{{ viewing.customer.notes }}</dd></div>
      </dl>
      <h3 class="mt-6 font-semibold">Enquiry history ({{ viewing.enquiries.length }})</h3>
      <ul class="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
        <li v-for="e in viewing.enquiries" :key="e.id" class="p-3 text-sm">
          <div class="flex justify-between"><span class="font-medium">{{ e.product || 'General enquiry' }}</span><span class="text-xs text-slate-400">{{ formatDate(e.createdAt) }} · {{ e.status }}</span></div>
          <p v-if="e.message" class="mt-1 text-slate-600">{{ e.message }}</p>
        </li>
        <li v-if="!viewing.enquiries.length" class="p-3 text-sm text-slate-500">No enquiries linked yet.</li>
      </ul>
    </Modal>
  </div>
</template>
