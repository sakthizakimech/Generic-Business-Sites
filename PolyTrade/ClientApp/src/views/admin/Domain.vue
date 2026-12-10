<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../../api'
import { toast } from '../../store'
import { confirmAction } from '../../components/Confirm'
import Icon from '../../components/Icon.vue'

const info = ref(null), domain = ref(''), error = ref(''), message = ref(''), busy = ref(false)
onMounted(async () => { info.value = await api.get('/api/admin/domain'); domain.value = info.value.domain || '' })

async function setDomain() {
  error.value = ''; message.value = ''; busy.value = true
  try { info.value = await api.put('/api/admin/domain', { domain: domain.value }); toast('Domain saved. Now add the DNS records below.') }
  catch (e) { error.value = e.message } finally { busy.value = false }
}
async function verify() {
  error.value = ''; message.value = ''; busy.value = true
  try { const r = await api.post('/api/admin/domain/verify'); info.value = r.info; (r.ok ? (message.value = r.message) : (error.value = r.message)) }
  catch (e) { error.value = e.message } finally { busy.value = false }
}
async function remove() {
  if (!confirmAction('Disconnect this domain? Your website will only be available on the default address.')) return
  info.value = await api.del('/api/admin/domain'); domain.value = ''
}
function copy(text) { navigator.clipboard?.writeText(text); toast('Copied') }
</script>

<template>
  <div v-if="info" class="mx-auto max-w-3xl space-y-6">
    <div class="card p-6">
      <p class="text-sm text-slate-500">Your free website address</p>
      <a :href="info.defaultUrl" target="_blank" class="mt-1 inline-flex items-center gap-2 font-semibold text-brand">{{ info.defaultUrl }}<Icon name="external" :size="16" /></a>
    </div>

    <div v-if="!info.allowed" class="card p-6">
      <h2 class="font-semibold text-slate-900">Use your own domain (e.g. www.yourcompany.com)</h2>
      <p class="mt-2 text-sm text-slate-600">Custom domains are included in the Business and Enterprise plans.</p>
      <RouterLink to="/admin/billing" class="btn-primary mt-4">Upgrade plan</RouterLink>
    </div>

    <template v-else>
      <form class="card space-y-4 p-6" @submit.prevent="setDomain">
        <div class="flex items-center justify-between"><h2 class="font-semibold text-slate-900">Your own domain</h2>
          <span v-if="info.domain" class="badge" :class="info.verified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'">{{ info.verified ? 'Connected' : 'Waiting for DNS' }}</span></div>
        <p class="text-sm text-slate-600">Buy a domain from any registrar (GoDaddy, Hostinger, BigRock, Namecheap…), then connect it here. HTTPS is set up automatically.</p>
        <div class="flex flex-col gap-2 sm:flex-row">
          <input v-model="domain" class="input" placeholder="yourcompany.com" aria-label="Domain" />
          <button class="btn-primary shrink-0" :disabled="busy">{{ info.domain ? 'Change domain' : 'Connect domain' }}</button>
        </div>
        <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
        <p v-if="message" class="text-sm font-medium text-emerald-700">{{ message }}</p>
      </form>

      <div v-if="info.domain" class="card p-6">
        <h2 class="font-semibold text-slate-900">Step 2: add these records at your domain registrar</h2>
        <p class="mt-1 text-sm text-slate-600">Open the DNS settings for <b>{{ info.domain }}</b> and add:</p>
        <div class="mt-4 space-y-3">
          <div v-for="r in info.records" :key="r.type + r.name" class="rounded-lg border border-slate-200 p-4">
            <div class="flex items-center justify-between"><span class="badge bg-slate-900 text-white">{{ r.type }}</span><span class="text-xs text-slate-500">{{ r.purpose }}</span></div>
            <dl class="mt-3 grid gap-2 text-sm sm:grid-cols-[80px_1fr]">
              <dt class="text-slate-500">Name / Host</dt>
              <dd class="flex items-center gap-2 font-mono text-xs"><span class="break-all">{{ r.name }}</span><button type="button" class="text-slate-400 hover:text-brand" aria-label="Copy" @click="copy(r.name)"><Icon name="copy" :size="14" /></button></dd>
              <dt class="text-slate-500">Value</dt>
              <dd class="flex items-center gap-2 font-mono text-xs"><span class="break-all">{{ r.value }}</span><button type="button" class="text-slate-400 hover:text-brand" aria-label="Copy" @click="copy(r.value)"><Icon name="copy" :size="14" /></button></dd>
            </dl>
          </div>
        </div>
        <p class="mt-4 text-xs text-slate-500">Some registrars want only the first part in "Name" (e.g. <code>_polytrade</code> or <code>www</code>). DNS changes can take from a few minutes up to 24 hours.</p>
        <div class="mt-5 flex flex-wrap gap-2">
          <button class="btn-primary" :disabled="busy" @click="verify"><Icon name="refresh" :size="18" />{{ busy ? 'Checking…' : 'Check DNS & connect' }}</button>
          <button class="btn-ghost text-red-600" @click="remove">Disconnect domain</button>
        </div>
      </div>
    </template>
  </div>
</template>
