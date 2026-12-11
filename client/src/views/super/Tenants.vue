<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { api, qs } from '../../api'
import { store, toast } from '../../store'
import { formatDate, money, whatsappLink } from '../../utils'
import Icon from '../../components/Icon.vue'
import Modal from '../../components/Modal.vue'

const router = useRouter()
const list = ref([]), plans = ref([]), types = ref([]), f = ref({ search: '', status: '' })
const creating = ref(false), created = ref(null), error = ref(''), busy = ref(false), slugOk = ref(null)
const blank = () => ({ businessType: '', companyName: '', slug: '', ownerName: '', email: '', phone: '', whatsApp: '', password: '', address: '', gstNo: '',
  planId: plans.value[1]?.id || plans.value[0]?.id, years: 1, trial: false, amount: null, reference: '', customDomain: '', domainVerified: false })
const form = reactive({})

const load = async () => { list.value = await api.get('/api/super/tenants' + qs(f.value)) }
let t; watch(f, () => { clearTimeout(t); t = setTimeout(load, 250) }, { deep: true, immediate: true })
onMounted(async () => { [plans.value, types.value] = await Promise.all([api.get('/api/super/plans'), api.get('/api/super/business-types')]) })
const typeName = (key) => types.value.find(t => t.key === key)?.name || key

function openCreate() {
  Object.assign(form, blank(), { password: Math.random().toString(36).slice(2, 6) + Math.random().toString(36).slice(2, 8) })
  slugTouched = false; error.value = ''; created.value = null; creating.value = true
}
let slugTouched = false, st
watch(() => form.companyName, (v) => {
  if (creating.value && !slugTouched && v !== undefined)
    form.slug = v.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
})
watch(() => form.slug, (v) => {
  slugOk.value = null; clearTimeout(st)
  if (v && v.length >= 3) st = setTimeout(async () => { slugOk.value = (await api.get('/api/super/check-slug?slug=' + encodeURIComponent(v))).available }, 300)
})
const selectedPlan = computed(() => plans.value.find(p => p.id === form.planId))

function status(t) {
  if (t.isSuspended) return ['Suspended', 'bg-red-100 text-red-700']
  if (new Date(t.subscriptionEndsAt) < new Date()) return ['Expired', 'bg-red-100 text-red-700']
  if (t.isTrial) return ['Trial', 'bg-amber-100 text-amber-800']
  return ['Active', 'bg-emerald-100 text-emerald-700']
}
async function create() {
  error.value = ''
  if (!form.businessType) { error.value = 'Please choose the type of business.'; return }
  busy.value = true
  try {
    const r = await api.post('/api/super/tenants', form)
    created.value = { ...r, email: form.email, password: form.password, company: form.companyName, phone: form.whatsApp || form.phone }
    load()
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
const welcomeText = computed(() => created.value &&
  `Welcome to ${store.platform.name}!\n\nYour website: ${created.value.url}\nAdmin panel: ${created.value.adminUrl}\nLogin email: ${created.value.email}\nPassword: ${created.value.password}\n\nPlease change your password after first login.`)
function copyWelcome() { navigator.clipboard?.writeText(welcomeText.value); toast('Copied') }
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-2">
      <button v-for="s in ['', 'active', 'trial', 'expired', 'suspended']" :key="s" class="rounded-full border px-3 py-1.5 text-sm font-medium capitalize"
        :class="f.status === s ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white text-slate-600'" @click="f.status = s">{{ s || 'All' }}</button>
      <input v-model="f.search" type="search" class="input max-w-xs" placeholder="Search name, email, domain" aria-label="Search" />
      <button class="btn-primary ml-auto" @click="openCreate"><Icon name="plus" :size="18" />Add customer</button>
    </div>
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>Customer</th><th class="hidden md:table-cell">Plan</th><th>Status</th><th class="hidden sm:table-cell">Paid until</th><th class="hidden lg:table-cell">Items</th><th class="hidden lg:table-cell">Enquiries</th></tr></thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="t in list" :key="t.id" class="cursor-pointer hover:bg-slate-50" @click="router.push('/super/tenants/' + t.id)">
            <td><div class="font-medium text-slate-900">{{ t.name }}</div><div class="text-xs text-slate-500">{{ typeName(t.businessType) }} · {{ t.url.replace(/^https?:\/\//, '') }} · {{ t.ownerEmail }}</div></td>
            <td class="hidden md:table-cell">{{ t.plan }}</td>
            <td><span class="badge" :class="status(t)[1]">{{ status(t)[0] }}</span></td>
            <td class="hidden whitespace-nowrap sm:table-cell">{{ formatDate(t.subscriptionEndsAt) }}</td>
            <td class="hidden tabular-nums lg:table-cell">{{ t.products }}</td>
            <td class="hidden tabular-nums lg:table-cell">{{ t.enquiries }}</td>
          </tr>
          <tr v-if="!list.length"><td colspan="6" class="py-10 text-center text-slate-500">No customers yet. Click <b>Add customer</b> to onboard your first one.</td></tr>
        </tbody>
      </table>
    </div>

    <Modal v-if="creating" :title="created ? 'Customer added' : 'Add customer (onboard a new website)'" wide @close="creating = false">
      <!-- Success: login details to hand over -->
      <div v-if="created" class="space-y-4">
        <div class="flex items-center gap-3 rounded-lg bg-emerald-50 p-4 text-emerald-900"><Icon name="check" />Website for <b>{{ created.company }}</b> is live.</div>
        <pre class="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">{{ welcomeText }}</pre>
        <div class="flex flex-wrap gap-2">
          <button class="btn-outline" @click="copyWelcome"><Icon name="copy" :size="18" />Copy login details</button>
          <a v-if="created.phone" :href="whatsappLink(created.phone, welcomeText)" target="_blank" class="btn bg-[#25D366] text-white"><Icon name="whatsapp" :size="18" />Send on WhatsApp</a>
          <a :href="`mailto:${created.email}?subject=${encodeURIComponent('Your website is ready')}&body=${encodeURIComponent(welcomeText)}`" class="btn-outline"><Icon name="mail" :size="18" />Email</a>
          <button class="btn-primary ml-auto" @click="router.push('/super/tenants/' + created.id)">Open customer</button>
        </div>
      </div>

      <form v-else class="space-y-6" @submit.prevent="create">
        <section class="grid gap-4 sm:grid-cols-2">
          <h3 class="font-semibold text-slate-900 sm:col-span-2">1. Business details</h3>
          <div class="sm:col-span-2">
            <span class="label">Type of business * <span class="font-normal text-slate-400">(sets the starting text, categories, theme and fonts; all can be changed later)</span></span>
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <button v-for="bt in types" :key="bt.key" type="button" class="flex flex-col items-start gap-1 rounded-lg border-2 p-3 text-left transition"
                :class="form.businessType === bt.key ? 'border-brand bg-brand-light' : 'border-slate-200 hover:border-slate-300'" @click="form.businessType = bt.key">
                <span class="flex h-8 w-8 items-center justify-center rounded-md text-white" :style="{ background: bt.color }"><Icon :name="bt.icon" :size="18" /></span>
                <span class="text-sm font-semibold leading-tight text-slate-900">{{ bt.name }}</span>
                <span class="text-xs leading-snug text-slate-500">{{ bt.description }}</span>
              </button>
            </div>
          </div>
          <div><label class="label">Company name *</label><input v-model="form.companyName" class="input" required maxlength="150" /></div>
          <div><label class="label">GSTIN</label><input v-model="form.gstNo" class="input uppercase" maxlength="30" /></div>
          <div class="sm:col-span-2"><label class="label">Address</label><input v-model="form.address" class="input" maxlength="500" /></div>
        </section>

        <section class="grid gap-4 sm:grid-cols-2">
          <h3 class="font-semibold text-slate-900 sm:col-span-2">2. Admin login (the customer who bought the website)</h3>
          <div><label class="label">Contact person</label><input v-model="form.ownerName" class="input" maxlength="100" /></div>
          <div><label class="label">Mobile</label><input v-model="form.phone" class="input" type="tel" maxlength="40" /></div>
          <div><label class="label">Email (login) *</label><input v-model="form.email" type="email" class="input" required /></div>
          <div><label class="label">Password *</label><input v-model="form.password" class="input font-mono" required minlength="8" /></div>
          <div><label class="label">WhatsApp for website</label><input v-model="form.whatsApp" class="input" type="tel" maxlength="40" placeholder="Same as mobile if empty" /></div>
        </section>

        <section class="grid gap-4 sm:grid-cols-2">
          <h3 class="font-semibold text-slate-900 sm:col-span-2">3. Website address</h3>
          <div><label class="label">Web address *</label>
            <div class="flex items-center gap-1">
              <span v-if="store.platform.urlMode !== 'subdomain'" class="shrink-0 text-sm text-slate-500">{{ store.platform.domain }}/</span>
              <input v-model="form.slug" class="input" required pattern="[a-z0-9\-]{3,40}" @input="slugTouched = true" />
              <span v-if="store.platform.urlMode === 'subdomain'" class="shrink-0 text-sm text-slate-500">.{{ store.platform.domain }}</span></div>
            <p v-if="slugOk === true" class="mt-1 text-xs text-emerald-600">✓ Available</p><p v-else-if="slugOk === false" class="mt-1 text-xs text-red-600">Not available</p></div>
          <div><label class="label">Customer's own domain <span class="font-normal text-slate-400">(optional)</span></label><input v-model="form.customDomain" class="input" placeholder="yourbusiness.com" /></div>
          <label v-if="form.customDomain" class="flex items-center gap-2 text-sm sm:col-span-2"><input v-model="form.domainVerified" type="checkbox" class="rounded text-brand" />DNS is already pointed to our server; activate the domain now</label>
        </section>

        <section class="grid gap-4 sm:grid-cols-2">
          <h3 class="font-semibold text-slate-900 sm:col-span-2">4. Yearly subscription</h3>
          <div><label class="label">Plan</label><select v-model="form.planId" class="input"><option v-for="p in plans" :key="p.id" :value="p.id">{{ p.name }} – {{ money(p.priceYearly, p.currency) }}/yr</option></select></div>
          <div class="flex items-end"><label class="flex items-center gap-2 text-sm"><input v-model="form.trial" type="checkbox" class="rounded text-brand" />Free trial first ({{ store.platform.trialDays }} days), payment later</label></div>
          <template v-if="!form.trial">
            <div><label class="label">Years paid</label><input v-model.number="form.years" type="number" min="1" max="10" class="input" /></div>
            <div><label class="label">Amount received</label><input v-model.number="form.amount" type="number" min="0" class="input" :placeholder="selectedPlan ? String(selectedPlan.priceYearly * (form.years || 1)) : ''" /></div>
            <div class="sm:col-span-2"><label class="label">Payment reference</label><input v-model="form.reference" class="input" placeholder="UPI / UTR / cheque no." /></div>
          </template>
        </section>

        <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
        <div class="flex justify-end gap-2"><button type="button" class="btn-outline" @click="creating = false">Cancel</button><button class="btn-primary" :disabled="busy">{{ busy ? 'Creating…' : 'Create website' }}</button></div>
      </form>
    </Modal>
  </div>
</template>
