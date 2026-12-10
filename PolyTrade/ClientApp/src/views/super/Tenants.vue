<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { api, qs } from '../../api'
import { store, toast } from '../../store'
import { formatDate } from '../../utils'
import Icon from '../../components/Icon.vue'
import Modal from '../../components/Modal.vue'

const router = useRouter()
const list = ref([]), plans = ref([]), f = ref({ search: '', status: '' }), creating = ref(false), error = ref('')
const form = reactive({ companyName: '', slug: '', ownerName: '', email: '', phone: '', password: '', planId: null, years: 1, trial: false, amount: null, reference: '' })
const load = async () => { list.value = await api.get('/api/super/tenants' + qs(f.value)) }
let t; watch(f, () => { clearTimeout(t); t = setTimeout(load, 250) }, { deep: true, immediate: true })
onMounted(async () => { plans.value = await api.get('/api/super/plans'); form.planId = plans.value[1]?.id || plans.value[0]?.id })

function status(t) {
  if (t.isSuspended) return ['Suspended', 'bg-red-100 text-red-700']
  if (new Date(t.subscriptionEndsAt) < new Date()) return ['Expired', 'bg-red-100 text-red-700']
  if (t.isTrial) return ['Trial', 'bg-amber-100 text-amber-800']
  return ['Active', 'bg-emerald-100 text-emerald-700']
}
async function create() {
  error.value = ''
  try { const r = await api.post('/api/super/tenants', form); creating.value = false; toast('Website created'); router.push('/super/tenants/' + r.id) }
  catch (e) { error.value = e.message }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-2">
      <button v-for="s in ['', 'active', 'trial', 'expired', 'suspended']" :key="s" class="rounded-full border px-3 py-1.5 text-sm font-medium capitalize"
        :class="f.status === s ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white text-slate-600'" @click="f.status = s">{{ s || 'All' }}</button>
      <input v-model="f.search" type="search" class="input max-w-xs" placeholder="Search name, email, domain" aria-label="Search" />
      <button class="btn-primary ml-auto" @click="creating = true"><Icon name="plus" :size="18" />New website</button>
    </div>
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>Trader</th><th class="hidden md:table-cell">Plan</th><th>Status</th><th class="hidden sm:table-cell">Paid until</th><th class="hidden lg:table-cell">Products</th><th class="hidden lg:table-cell">Enquiries</th></tr></thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="t in list" :key="t.id" class="cursor-pointer hover:bg-slate-50" @click="router.push('/super/tenants/' + t.id)">
            <td><div class="font-medium text-slate-900">{{ t.name }}</div><div class="text-xs text-slate-500">{{ t.customDomainVerified ? t.customDomain : t.slug + '.' + store.platform.domain }} · {{ t.ownerEmail }}</div></td>
            <td class="hidden md:table-cell">{{ t.plan }}</td>
            <td><span class="badge" :class="status(t)[1]">{{ status(t)[0] }}</span></td>
            <td class="hidden whitespace-nowrap sm:table-cell">{{ formatDate(t.subscriptionEndsAt) }}</td>
            <td class="hidden tabular-nums lg:table-cell">{{ t.products }}</td>
            <td class="hidden tabular-nums lg:table-cell">{{ t.enquiries }}</td>
          </tr>
          <tr v-if="!list.length"><td colspan="6" class="py-8 text-center text-slate-500">No traders found.</td></tr>
        </tbody>
      </table>
    </div>

    <Modal v-if="creating" title="Create a website for a trader" wide @close="creating = false">
      <form class="grid gap-4 sm:grid-cols-2" @submit.prevent="create">
        <div><label class="label">Company name *</label><input v-model="form.companyName" class="input" required /></div>
        <div><label class="label">Sub-domain *</label><div class="flex items-center gap-1"><input v-model="form.slug" class="input" required pattern="[a-z0-9\-]{3,40}" /><span class="text-sm text-slate-500">.{{ store.platform.domain }}</span></div></div>
        <div><label class="label">Owner name</label><input v-model="form.ownerName" class="input" /></div>
        <div><label class="label">Owner phone</label><input v-model="form.phone" class="input" /></div>
        <div><label class="label">Owner email (login) *</label><input v-model="form.email" type="email" class="input" required /></div>
        <div><label class="label">Initial password *</label><input v-model="form.password" class="input" required minlength="8" /></div>
        <div><label class="label">Plan</label><select v-model="form.planId" class="input"><option v-for="p in plans" :key="p.id" :value="p.id">{{ p.name }} – ₹{{ p.priceYearly }}/yr</option></select></div>
        <div class="flex items-end"><label class="flex items-center gap-2 text-sm"><input v-model="form.trial" type="checkbox" class="rounded text-brand" />Start as free trial</label></div>
        <template v-if="!form.trial">
          <div><label class="label">Years paid</label><input v-model.number="form.years" type="number" min="1" max="10" class="input" /></div>
          <div><label class="label">Amount received (₹)</label><input v-model.number="form.amount" type="number" min="0" class="input" placeholder="Plan price × years" /></div>
          <div class="sm:col-span-2"><label class="label">Payment reference</label><input v-model="form.reference" class="input" placeholder="UPI / cheque / bank ref" /></div>
        </template>
        <p v-if="error" class="text-sm text-red-600 sm:col-span-2">{{ error }}</p>
        <div class="flex justify-end gap-2 sm:col-span-2"><button type="button" class="btn-outline" @click="creating = false">Cancel</button><button class="btn-primary">Create website</button></div>
      </form>
    </Modal>
  </div>
</template>
