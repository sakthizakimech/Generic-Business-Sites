<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../../api'
import { store } from '../../store'
import { money } from '../../utils'
import Icon from '../../components/Icon.vue'

const route = useRoute()
const plans = ref([]), error = ref(''), busy = ref(false), done = ref(null), slugOk = ref(null)
const form = reactive({ companyName: '', slug: '', name: '', email: '', phone: '', password: '', planId: Number(route.query.plan) || null })
let slugTouched = false
onMounted(async () => { plans.value = await api.get('/api/platform/plans'); form.planId ||= plans.value[0]?.id })

watch(() => form.companyName, (v) => {
  if (!slugTouched) form.slug = v.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
})
let t
watch(() => form.slug, (v) => {
  slugOk.value = null; clearTimeout(t)
  if (v.length >= 3) t = setTimeout(async () => { slugOk.value = (await api.get('/api/platform/check-slug?slug=' + encodeURIComponent(v))).available }, 300)
})

async function submit() {
  error.value = ''; busy.value = true
  try { done.value = await api.post('/api/platform/signup', form) }
  catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>

<template>
  <div class="bg-slate-50 py-12">
    <div class="container-site max-w-xl">
      <div v-if="done" class="card p-8 text-center">
        <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white"><Icon name="check" :size="28" /></div>
        <h1 class="mt-4 text-2xl font-bold text-slate-900">Your website is ready!</h1>
        <p class="mt-2 text-slate-600">Free trial until {{ new Date(done.trialEnds).toLocaleDateString('en-IN', { dateStyle: 'medium' }) }}.</p>
        <div class="mt-6 space-y-3 text-left">
          <a :href="done.url" target="_blank" class="block rounded-lg border border-slate-200 p-4 hover:border-brand"><span class="block text-xs text-slate-500">Your website</span><span class="font-semibold text-brand">{{ done.url }}</span></a>
          <a :href="done.adminUrl" class="block rounded-lg border border-slate-200 p-4 hover:border-brand"><span class="block text-xs text-slate-500">Admin panel – log in with {{ form.email }}</span><span class="font-semibold text-brand">{{ done.adminUrl }}</span></a>
        </div>
        <a :href="done.adminUrl" class="btn-primary mt-6 w-full py-3">Go to my admin panel</a>
      </div>

      <form v-else class="card space-y-5 p-6 sm:p-8" @submit.prevent="submit">
        <div><h1 class="text-2xl font-bold text-slate-900">Create your website</h1><p class="mt-1 text-sm text-slate-500">Free for the first {{ store.platform.trialDays }} days. No payment needed now.</p></div>
        <div><label class="label">Company name *</label><input v-model="form.companyName" class="input" required maxlength="150" placeholder="e.g. Sri Polymers & Co." /></div>
        <div><label class="label">Website address *</label>
          <div class="flex items-stretch overflow-hidden rounded-lg border border-slate-300 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand">
            <input v-model="form.slug" class="min-w-0 flex-1 border-0 text-sm focus:ring-0" required minlength="3" maxlength="40" pattern="[a-z0-9\-]+" @input="slugTouched = true" aria-label="Sub-domain" />
            <span class="flex items-center bg-slate-50 px-3 text-sm text-slate-500">.{{ store.platform.domain }}</span>
          </div>
          <p v-if="slugOk === true" class="mt-1 text-xs text-emerald-600">✓ Available</p><p v-else-if="slugOk === false" class="mt-1 text-xs text-red-600">Not available. Try another name.</p>
          <p class="mt-1 text-xs text-slate-500">You can connect your own domain later.</p></div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div><label class="label">Your name</label><input v-model="form.name" class="input" maxlength="100" autocomplete="name" /></div>
          <div><label class="label">Mobile</label><input v-model="form.phone" class="input" type="tel" maxlength="40" autocomplete="tel" /></div>
        </div>
        <div><label class="label">Email (login) *</label><input v-model="form.email" class="input" type="email" required autocomplete="email" /></div>
        <div><label class="label">Password *</label><input v-model="form.password" class="input" type="password" required minlength="8" autocomplete="new-password" /><p class="mt-1 text-xs text-slate-500">At least 8 characters.</p></div>
        <div><span class="label">Plan after trial</span>
          <div class="grid gap-2 sm:grid-cols-3">
            <label v-for="p in plans" :key="p.id" class="cursor-pointer rounded-lg border p-3 text-sm" :class="form.planId === p.id ? 'border-brand bg-brand-light' : 'border-slate-300'">
              <input v-model="form.planId" type="radio" :value="p.id" class="sr-only" /><span class="block font-semibold">{{ p.name }}</span><span class="text-slate-500">{{ money(p.priceYearly, p.currency) }}/yr</span>
            </label>
          </div></div>
        <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
        <button class="btn-primary w-full py-3" :disabled="busy">{{ busy ? 'Creating your website…' : 'Create my website' }}</button>
      </form>
    </div>
  </div>
</template>
