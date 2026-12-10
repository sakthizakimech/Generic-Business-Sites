<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../../api'
import { store, toast } from '../../store'
import { applyBrand } from '../../utils'
import Icon from '../../components/Icon.vue'

const p = ref(null), error = ref(''), saving = ref(false)
onMounted(async () => { p.value = await api.get('/api/admin/profile') })

async function save() {
  error.value = ''; saving.value = true
  try {
    const saved = await api.put('/api/admin/profile', p.value)
    store.site.profile = { ...store.site.profile, ...saved }
    applyBrand(saved.primaryColor); toast('Website updated')
  } catch (e) { error.value = e.message; window.scrollTo({ top: 0, behavior: 'smooth' }) }
  finally { saving.value = false }
}
async function uploadLogo(e) {
  const file = e.target.files[0]; if (!file) return
  const fd = new FormData(); fd.append('file', file)
  try { const r = await api.upload('/api/admin/profile/logo', fd); p.value.logoPath = r.logoPath; store.site.profile.logoPath = r.logoPath; toast('Logo updated') }
  catch (err) { toast(err.message, 'error') }
  e.target.value = ''
}
async function removeLogo() { await api.del('/api/admin/profile/logo'); p.value.logoPath = null; store.site.profile.logoPath = null }
const colours = ['#0b5cad', '#0f766e', '#15803d', '#1d4ed8', '#7c3aed', '#b91c1c', '#c2410c', '#0f172a']
</script>

<template>
  <form v-if="p" class="mx-auto max-w-4xl space-y-6" @submit.prevent="save">
    <p v-if="error" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>

    <section class="card space-y-4 p-6">
      <h2 class="font-semibold text-slate-900">Branding</h2>
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex h-20 w-40 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
          <img v-if="p.logoPath" :src="p.logoPath" alt="Logo" class="max-h-full max-w-full object-contain" /><span v-else class="text-xs text-slate-400">No logo</span>
        </div>
        <label class="btn-outline cursor-pointer"><Icon name="upload" :size="18" />Upload logo<input type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" @change="uploadLogo" /></label>
        <button v-if="p.logoPath" type="button" class="btn-ghost text-red-600" @click="removeLogo">Remove</button>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div><label class="label">Company name *</label><input v-model="p.companyName" class="input" required maxlength="150" /></div>
        <div><label class="label">Tagline</label><input v-model="p.tagline" class="input" maxlength="200" /></div>
      </div>
      <div><span class="label">Brand colour</span>
        <div class="flex flex-wrap items-center gap-2">
          <button v-for="c in colours" :key="c" type="button" class="h-9 w-9 rounded-full border-2" :class="p.primaryColor === c ? 'border-slate-900' : 'border-white shadow'"
            :style="{ background: c }" :aria-label="c" @click="p.primaryColor = c" />
          <input v-model="p.primaryColor" type="color" class="h-9 w-14 cursor-pointer rounded border border-slate-300" aria-label="Custom colour" />
        </div></div>
    </section>

    <section class="card space-y-4 p-6">
      <h2 class="font-semibold text-slate-900">Home page</h2>
      <div><label class="label">Main heading</label><input v-model="p.heroTitle" class="input" maxlength="200" /></div>
      <div><label class="label">Sub heading</label><textarea v-model="p.heroSubtitle" class="input" rows="2" maxlength="500" /></div>
      <div class="grid gap-4 sm:grid-cols-3">
        <div><label class="label">Years in business</label><input v-model.number="p.yearsInBusiness" type="number" min="0" class="input" /></div>
        <div><label class="label">Clients served</label><input v-model.number="p.clientsServed" type="number" min="0" class="input" /></div>
        <div><label class="label">Tonnes per month</label><input v-model.number="p.tonnesPerMonth" type="number" min="0" class="input" /></div>
      </div>
      <div><label class="label">Industries served <span class="font-normal text-slate-400">(one per line)</span></label><textarea v-model="p.industries" class="input" rows="4" /></div>
    </section>

    <section class="card space-y-4 p-6">
      <h2 class="font-semibold text-slate-900">About us page</h2>
      <div><label class="label">About the company</label><textarea v-model="p.aboutText" class="input" rows="6" maxlength="8000" /></div>
      <div><label class="label">Mission</label><textarea v-model="p.mission" class="input" rows="3" maxlength="2000" /></div>
      <div><label class="label">Certifications <span class="font-normal text-slate-400">(one per line)</span></label><textarea v-model="p.certifications" class="input" rows="3" /></div>
    </section>

    <section class="card space-y-4 p-6">
      <h2 class="font-semibold text-slate-900">Contact details</h2>
      <div class="grid gap-4 sm:grid-cols-2">
        <div><label class="label">Phone</label><input v-model="p.phone" class="input" type="tel" maxlength="40" /></div>
        <div><label class="label">WhatsApp number <span class="font-normal text-slate-400">(with country code)</span></label><input v-model="p.whatsApp" class="input" type="tel" maxlength="40" placeholder="+91 98765 43210" /></div>
        <div><label class="label">Public email</label><input v-model="p.email" class="input" type="email" maxlength="200" /></div>
        <div><label class="label">Send enquiry alerts to</label><input v-model="p.notifyEmail" class="input" type="email" maxlength="200" /></div>
        <div><label class="label">GSTIN</label><input v-model="p.gstNo" class="input uppercase" maxlength="30" /></div>
      </div>
      <div><label class="label">Address</label><textarea v-model="p.address" class="input" rows="2" maxlength="500" /></div>
      <div><label class="label">Google Maps embed link</label><input v-model="p.mapEmbedUrl" class="input" placeholder="https://www.google.com/maps/embed?pb=…" />
        <p class="mt-1 text-xs text-slate-500">In Google Maps: Share → Embed a map → copy only the link inside src="…".</p></div>
    </section>

    <section class="card space-y-4 p-6">
      <h2 class="font-semibold text-slate-900">Social media &amp; Google</h2>
      <div class="grid gap-4 sm:grid-cols-3">
        <div><label class="label">Facebook URL</label><input v-model="p.facebookUrl" class="input" type="url" /></div>
        <div><label class="label">LinkedIn URL</label><input v-model="p.linkedInUrl" class="input" type="url" /></div>
        <div><label class="label">Instagram URL</label><input v-model="p.instagramUrl" class="input" type="url" /></div>
      </div>
      <div><label class="label">Google search description <span class="font-normal text-slate-400">(max 300 characters)</span></label><textarea v-model="p.metaDescription" class="input" rows="2" maxlength="300" /></div>
    </section>

    <div class="sticky bottom-0 -mx-4 flex justify-end border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
      <button class="btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Save changes' }}</button>
    </div>
  </form>
</template>
