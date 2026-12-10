<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../../api'
import { toast } from '../../store'
import { formatDate, money } from '../../utils'
import Icon from '../../components/Icon.vue'
import Modal from '../../components/Modal.vue'

const route = useRoute()
const d = ref(null), plans = ref([]), edit = reactive({}), paying = ref(false), resetting = ref(false), error = ref('')
const pay = reactive({ planId: null, years: 1, amount: 0, reference: '', notes: '' })
const newPassword = ref('')

async function load() {
  d.value = await api.get('/api/super/tenants/' + route.params.id)
  const t = d.value.tenant
  Object.assign(edit, { name: t.name, ownerEmail: t.ownerEmail, ownerPhone: t.ownerPhone, planId: t.planId, isSuspended: t.isSuspended,
    subscriptionEndsAt: t.subscriptionEndsAt.slice(0, 10) })
}
onMounted(async () => { plans.value = await api.get('/api/super/plans'); await load() })

async function save() {
  try { await api.put('/api/super/tenants/' + route.params.id, { ...edit, subscriptionEndsAt: edit.subscriptionEndsAt + 'T23:59:59Z' }); toast('Saved'); load() }
  catch (e) { toast(e.message, 'error') }
}
function openPay() {
  const plan = plans.value.find(p => p.id === d.value.tenant.planId)
  Object.assign(pay, { planId: plan?.id, years: 1, amount: plan?.priceYearly || 0, reference: '', notes: '' }); error.value = ''; paying.value = true
}
async function recordPayment() {
  try { await api.post(`/api/super/tenants/${route.params.id}/payments`, pay); paying.value = false; toast('Payment recorded, subscription extended'); load() }
  catch (e) { error.value = e.message }
}
async function resetPassword() {
  try { const r = await api.post(`/api/super/tenants/${route.params.id}/reset-password`, { password: newPassword.value }); resetting.value = false; toast('Password reset for ' + r.email) }
  catch (e) { error.value = e.message }
}
async function setDomainVerified(v) { await api.post(`/api/super/tenants/${route.params.id}/verify-domain?verified=${v}`); toast('Updated'); load() }
</script>

<template>
  <div v-if="d" class="mx-auto max-w-5xl space-y-6">
    <RouterLink to="/super/tenants" class="text-sm text-slate-500 hover:text-brand">← All traders</RouterLink>
    <div class="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
      <div class="flex-1">
        <h2 class="text-xl font-bold text-slate-900">{{ d.tenant.name }}</h2>
        <a :href="d.url" target="_blank" class="inline-flex items-center gap-1 text-sm text-brand">{{ d.url }}<Icon name="external" :size="14" /></a>
        <p class="mt-1 text-sm text-slate-500">Created {{ formatDate(d.tenant.createdAt) }} · Login: {{ d.users.map(u => u.email).join(', ') }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button class="btn-primary" @click="openPay"><Icon name="rupee" :size="18" />Record payment</button>
        <button class="btn-outline" @click="resetting = true; newPassword = ''; error = ''">Reset password</button>
      </div>
    </div>

    <form class="card grid gap-4 p-6 sm:grid-cols-2" @submit.prevent="save">
      <h3 class="font-semibold sm:col-span-2">Account &amp; subscription</h3>
      <div><label class="label">Company name</label><input v-model="edit.name" class="input" /></div>
      <div><label class="label">Plan</label><select v-model="edit.planId" class="input"><option v-for="p in plans" :key="p.id" :value="p.id">{{ p.name }}</option></select></div>
      <div><label class="label">Owner email</label><input v-model="edit.ownerEmail" class="input" type="email" /></div>
      <div><label class="label">Owner phone</label><input v-model="edit.ownerPhone" class="input" /></div>
      <div><label class="label">Paid until</label><input v-model="edit.subscriptionEndsAt" type="date" class="input" /></div>
      <div class="flex items-end"><label class="flex items-center gap-2 text-sm font-medium text-red-700"><input v-model="edit.isSuspended" type="checkbox" class="rounded text-red-600" />Suspend website (take it offline)</label></div>
      <div class="flex justify-end sm:col-span-2"><button class="btn-primary">Save changes</button></div>
    </form>

    <div class="card p-6">
      <h3 class="font-semibold">Custom domain</h3>
      <p v-if="!d.tenant.customDomain" class="mt-2 text-sm text-slate-500">No custom domain connected.</p>
      <div v-else class="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <span class="font-mono">{{ d.tenant.customDomain }}</span>
        <span class="badge" :class="d.tenant.customDomainVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'">{{ d.tenant.customDomainVerified ? 'Verified' : 'Not verified' }}</span>
        <span class="text-slate-500">TXT token: <code>{{ d.tenant.domainVerifyToken }}</code></span>
        <button class="btn-outline btn-sm" @click="setDomainVerified(!d.tenant.customDomainVerified)">{{ d.tenant.customDomainVerified ? 'Mark unverified' : 'Mark verified manually' }}</button>
      </div>
    </div>

    <div class="card">
      <h3 class="border-b border-slate-100 p-5 font-semibold">Payments &amp; subscription history</h3>
      <div class="overflow-x-auto"><table class="table">
        <thead><tr><th>Date</th><th>Plan</th><th>Period</th><th>Amount</th><th>Method / Ref</th></tr></thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="p in d.payments" :key="p.id"><td class="whitespace-nowrap">{{ formatDate(p.createdAt) }}</td><td>{{ p.plan }}</td>
            <td class="whitespace-nowrap text-slate-500">{{ formatDate(p.periodStart) }} – {{ formatDate(p.periodEnd) }}</td><td class="tabular-nums">{{ money(p.amount, p.currency) }}</td>
            <td>{{ p.method }}<span v-if="p.reference" class="block text-xs text-slate-400">{{ p.reference }}</span><span v-if="p.notes" class="block text-xs text-slate-400">{{ p.notes }}</span></td></tr>
        </tbody>
      </table></div>
    </div>

    <Modal v-if="paying" title="Record a payment" @close="paying = false">
      <form class="space-y-4" @submit.prevent="recordPayment">
        <p class="text-sm text-slate-600">Use this for UPI, bank transfer, cheque or cash. The subscription is extended from the current end date (or from today if expired / trial).</p>
        <div class="grid gap-4 sm:grid-cols-2">
          <div><label class="label">Plan</label><select v-model="pay.planId" class="input" @change="pay.amount = plans.find(p => p.id === pay.planId)?.priceYearly * pay.years"><option v-for="p in plans" :key="p.id" :value="p.id">{{ p.name }}</option></select></div>
          <div><label class="label">Years</label><input v-model.number="pay.years" type="number" min="1" max="10" class="input" /></div>
          <div><label class="label">Amount received (₹)</label><input v-model.number="pay.amount" type="number" min="0" class="input" required /></div>
          <div><label class="label">Reference</label><input v-model="pay.reference" class="input" placeholder="UTR / UPI ref" /></div>
        </div>
        <div><label class="label">Notes</label><input v-model="pay.notes" class="input" /></div>
        <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
        <div class="flex justify-end gap-2"><button type="button" class="btn-outline" @click="paying = false">Cancel</button><button class="btn-primary">Save payment</button></div>
      </form>
    </Modal>
    <Modal v-if="resetting" title="Reset trader's password" @close="resetting = false">
      <form class="space-y-4" @submit.prevent="resetPassword">
        <div><label class="label">New password (min 8)</label><input v-model="newPassword" class="input" required minlength="8" /></div>
        <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
        <div class="flex justify-end gap-2"><button type="button" class="btn-outline" @click="resetting = false">Cancel</button><button class="btn-primary">Reset</button></div>
      </form>
    </Modal>
  </div>
</template>
