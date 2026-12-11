<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../../api'
import { store, toast } from '../../store'
import { applyAppearance, applyBrand, loadFonts } from '../../utils'
import Icon from '../../components/Icon.vue'
import { biz } from '../../biz'

const p = ref(null), error = ref(''), saving = ref(false), options = ref({ themes: [], fonts: [] })
onMounted(async () => {
  const [profile, opts] = await Promise.all([api.get('/api/admin/profile'), api.get('/api/admin/appearance-options')])
  options.value = opts
  loadFonts(opts.previewFontsUrl, 'pt-fonts-preview') // so each font can be previewed in the lists below
  const look = store.site.appearance || {}
  p.value = { ...profile, theme: profile.theme || look.theme, fontHeading: profile.fontHeading || look.fontHeading, fontBody: profile.fontBody || look.fontBody }
})
const fontStyle = (name) => ({ fontFamily: `"${name}", system-ui, sans-serif` })
// Little preview of each theme's banner
const themePreview = {
  classic: { banner: 'bg-slate-900', title: 'bg-white/90', text: 'bg-white/40', btn: 'bg-brand', page: 'bg-white' },
  modern: { banner: 'bg-brand-light', title: 'bg-slate-800', text: 'bg-slate-400', btn: 'bg-brand rounded-full', page: 'bg-white' },
  elegant: { banner: 'bg-[#f3ece1]', title: 'bg-slate-800', text: 'bg-slate-400', btn: 'bg-slate-900 rounded-none', page: 'bg-[#fbf8f3]' },
  bold: { banner: 'bg-brand', title: 'bg-white', text: 'bg-white/60', btn: 'bg-slate-900', page: 'bg-white' },
}

async function save() {
  error.value = ''; saving.value = true
  try {
    const saved = await api.put('/api/admin/profile', p.value)
    const { appearance, ...profile } = saved
    store.site.profile = { ...store.site.profile, ...profile }
    store.site.appearance = appearance
    applyBrand(saved.primaryColor); applyAppearance(appearance); toast('Website updated')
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
const colours = ['#0b5cad', '#0f766e', '#15803d', '#1d4ed8', '#7c3aed', '#be185d', '#9d174d', '#b91c1c', '#c2410c', '#a16207', '#1e293b', '#0f172a']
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
    </section>

    <section class="card space-y-6 p-6">
      <div>
        <h2 class="font-semibold text-slate-900">Look &amp; feel</h2>
        <p class="mt-1 text-sm text-slate-500">Choose how your website looks. Changes apply to your public website when you save.</p>
      </div>
      <div><span class="label">Theme</span>
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <button v-for="t in options.themes" :key="t.key" type="button" class="overflow-hidden rounded-xl border-2 text-left transition"
            :class="p.theme === t.key ? 'border-brand ring-2 ring-brand/20' : 'border-slate-200 hover:border-slate-300'" @click="p.theme = t.key">
            <div class="p-2" :class="themePreview[t.key]?.page">
              <div class="space-y-1.5 rounded p-3" :class="themePreview[t.key]?.banner">
                <div class="h-2 w-3/4 rounded-sm" :class="themePreview[t.key]?.title" /><div class="h-1.5 w-1/2 rounded-sm" :class="themePreview[t.key]?.text" />
                <div class="mt-2 h-3 w-10 rounded-sm" :class="themePreview[t.key]?.btn" />
              </div>
            </div>
            <div class="px-3 py-2"><div class="text-sm font-semibold text-slate-900">{{ t.name }}</div><div class="text-xs text-slate-500">{{ t.description }}</div></div>
          </button>
        </div>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div><label class="label" for="font-h">Heading font</label>
          <select id="font-h" v-model="p.fontHeading" class="input" :style="fontStyle(p.fontHeading)">
            <option v-for="f in options.fonts" :key="f.name" :value="f.name" :style="fontStyle(f.name)">{{ f.name }} · {{ f.kind }}</option>
          </select></div>
        <div><label class="label" for="font-b">Text font</label>
          <select id="font-b" v-model="p.fontBody" class="input" :style="fontStyle(p.fontBody)">
            <option v-for="f in options.fonts" :key="f.name" :value="f.name" :style="fontStyle(f.name)">{{ f.name }} · {{ f.kind }}</option>
          </select></div>
      </div>
      <div><span class="label">Brand colour</span>
        <div class="flex flex-wrap items-center gap-2">
          <button v-for="c in colours" :key="c" type="button" class="h-9 w-9 rounded-full border-2" :class="p.primaryColor === c ? 'border-slate-900' : 'border-white shadow'"
            :style="{ background: c }" :aria-label="c" @click="p.primaryColor = c" />
          <input v-model="p.primaryColor" type="color" class="h-9 w-14 cursor-pointer rounded border border-slate-300" aria-label="Custom colour" />
        </div></div>
      <!-- Live preview -->
      <div class="rounded-xl border border-slate-200 p-5" :style="{ borderTop: `4px solid ${p.primaryColor}` }">
        <p class="text-xs font-bold uppercase tracking-widest" :style="{ color: p.primaryColor, ...fontStyle(p.fontBody) }">{{ p.tagline }}</p>
        <p class="mt-2 text-2xl font-bold text-slate-900" :style="fontStyle(p.fontHeading)">{{ p.heroTitle || p.companyName }}</p>
        <p class="mt-2 text-sm text-slate-600" :style="fontStyle(p.fontBody)">{{ p.heroSubtitle }}</p>
        <span class="mt-4 inline-block px-4 py-2 text-sm font-semibold text-white" :class="p.theme === 'modern' ? 'rounded-full' : p.theme === 'elegant' ? 'rounded-none uppercase tracking-widest text-xs' : 'rounded-lg'"
          :style="{ background: p.primaryColor, ...fontStyle(p.fontBody) }">{{ p.ctaLabel || biz.cta }}</span>
      </div>
    </section>

    <section class="card space-y-4 p-6">
      <h2 class="font-semibold text-slate-900">Home page</h2>
      <div><label class="label">Main heading</label><input v-model="p.heroTitle" class="input" maxlength="200" /></div>
      <div><label class="label">Sub heading</label><textarea v-model="p.heroSubtitle" class="input" rows="2" maxlength="500" /></div>
      <div><label class="label">Main button text</label><input v-model="p.ctaLabel" class="input sm:max-w-xs" maxlength="40" :placeholder="biz.cta" /></div>
      <div>
        <span class="label">Numbers shown on the home page <span class="font-normal text-slate-400">(leave empty to hide)</span></span>
        <div class="grid gap-4 sm:grid-cols-4">
          <div><label class="text-xs text-slate-500" for="st-years">Years in business</label><input id="st-years" v-model.number="p.yearsInBusiness" type="number" min="0" class="input" /></div>
          <div><label class="text-xs text-slate-500" for="st-clients">{{ biz.clientsLabel }}</label><input id="st-clients" v-model.number="p.clientsServed" type="number" min="0" class="input" /></div>
          <div><label class="text-xs text-slate-500" for="st-val">Your own number</label><input id="st-val" v-model="p.statValue" class="input" maxlength="30" placeholder="e.g. 1,200 MT" /></div>
          <div><label class="text-xs text-slate-500" for="st-lab">…and its label</label><input id="st-lab" v-model="p.statLabel" class="input" maxlength="60" :placeholder="biz.statLabel" /></div>
        </div>
      </div>
      <div class="grid gap-4 sm:grid-cols-3">
        <div><label class="label">Highlights heading</label><input v-model="p.highlightsTitle" class="input" maxlength="100" :placeholder="biz.highlightsTitle" /></div>
        <div class="sm:col-span-2"><label class="label">Highlights <span class="font-normal text-slate-400">(one per line)</span></label><textarea v-model="p.industries" class="input" rows="4" /></div>
      </div>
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
        <div><label class="label">Opening hours <span class="font-normal text-slate-400">(one per line)</span></label><textarea v-model="p.openingHours" class="input" rows="3" maxlength="1000" placeholder="Mon – Sat: 10 am – 8 pm&#10;Sunday: Closed" /></div>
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
