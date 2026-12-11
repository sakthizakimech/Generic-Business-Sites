<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api'
import { toast } from '../../store'
import Icon from '../../components/Icon.vue'
import { biz } from '../../biz'

const route = useRoute(), router = useRouter()
const isNew = computed(() => !route.params.id)
const categories = ref([]), images = ref([]), error = ref(''), saving = ref(false), uploading = ref(false)
const form = reactive({
  name: '', type: biz.value.variants?.options[0]?.value || '', categoryId: null, applications: '',
  price: '', shortDescription: '', description: '', isFeatured: false, isActive: true,
})
// Details: the business type's suggested fields first, then any extra rows the owner adds.
const suggested = computed(() => biz.value.specFields || [])
const fixed = reactive({})           // label -> value for suggested fields
const extra = ref([])                // [{ label, value }]
const item = computed(() => (biz.value.item || 'Product').toLowerCase())
function setSpecs(specs) {
  suggested.value.forEach(f => { fixed[f.label] = '' })
  extra.value = []
  for (const x of specs || []) {
    if (suggested.value.some(f => f.label === x.label)) fixed[x.label] = x.value
    else extra.value.push({ ...x })
  }
}
setSpecs([])
const specs = () => [...suggested.value.map(f => ({ label: f.label, value: fixed[f.label] })), ...extra.value]
  .filter(x => (x.label || '').trim() && (x.value || '').trim())

onMounted(async () => {
  categories.value = await api.get('/api/admin/categories')
  if (!isNew.value) {
    const p = await api.get('/api/admin/products/' + route.params.id)
    Object.keys(form).forEach(k => { if (p[k] !== undefined) form[k] = p[k] ?? (typeof form[k] === 'boolean' ? false : '') })
    setSpecs(p.specs)
    images.value = p.images
  }
})

async function save() {
  error.value = ''; saving.value = true
  try {
    const body = { ...form, categoryId: form.categoryId || null, specs: specs() }
    if (isNew.value) {
      const p = await api.post('/api/admin/products', body)
      toast('Saved. Now upload photos.')
      router.replace('/admin/products/' + p.id)
    } else {
      await api.put('/api/admin/products/' + route.params.id, body)
      toast('Saved')
    }
  } catch (e) { error.value = e.message; window.scrollTo({ top: 0, behavior: 'smooth' }) }
  finally { saving.value = false }
}

async function upload(e) {
  const files = [...e.target.files]; if (!files.length) return
  const fd = new FormData(); files.forEach(f => fd.append('files', f))
  uploading.value = true
  try {
    const res = await api.upload(`/api/admin/products/${route.params.id}/images`, fd)
    images.value = res.images
    if (res.errors.length) toast(res.errors.join(' '), 'error'); else toast('Photos uploaded')
  } catch (err) { toast(err.message, 'error') }
  finally { uploading.value = false; e.target.value = '' }
}
async function removeImage(img) {
  await api.del(`/api/admin/products/${route.params.id}/images/${img.id}`)
  images.value = images.value.filter(i => i.id !== img.id)
}
async function makePrimary(img) {
  await api.post(`/api/admin/products/${route.params.id}/images/${img.id}/primary`)
  images.value = [img, ...images.value.filter(i => i.id !== img.id)]
}
</script>

<template>
  <form class="mx-auto max-w-4xl space-y-6" @submit.prevent="save">
    <RouterLink to="/admin/products" class="text-sm text-slate-500 hover:text-brand">← All {{ biz.items?.toLowerCase() }}</RouterLink>
    <p v-if="error" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>

    <section class="card space-y-4 p-6">
      <h2 class="font-semibold text-slate-900">Basic details</h2>
      <div><label class="label">Name *</label><input v-model="form.name" class="input" required maxlength="150" /></div>
      <div class="grid gap-4" :class="biz.variants ? 'sm:grid-cols-2' : ''">
        <div v-if="biz.variants">
          <span class="label">{{ biz.variants.label }} *</span>
          <div class="flex gap-2">
            <label v-for="(o, i) in biz.variants.options" :key="o.value" class="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-center text-sm font-medium"
              :class="form.type === o.value ? (i === 0 ? 'border-sky-500 bg-sky-50 text-sky-800' : 'border-emerald-500 bg-emerald-50 text-emerald-800') : 'border-slate-300'">
              <input v-model="form.type" type="radio" :value="o.value" class="sr-only" />{{ o.value }}
            </label>
          </div>
        </div>
        <div><label class="label">Category</label>
          <select v-model="form.categoryId" class="input"><option :value="null">— None —</option><option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option></select></div>
      </div>
      <div><label class="label">Price <span class="font-normal text-slate-400">(leave empty for "{{ biz.priceEmpty }}")</span></label><input v-model="form.price" class="input" maxlength="100" :placeholder="biz.pricePlaceholder" /></div>
      <div><label class="label">Short description <span class="font-normal text-slate-400">(shown on cards and in Google)</span></label>
        <input v-model="form.shortDescription" class="input" maxlength="300" /></div>
      <div><label class="label">Full description</label><textarea v-model="form.description" class="input" rows="6" maxlength="8000" /></div>
    </section>

    <section class="card space-y-4 p-6">
      <div>
        <h2 class="font-semibold text-slate-900">{{ biz.specsTitle }}</h2>
        <p class="mt-1 text-sm text-slate-500">Fill in what applies and leave the rest empty. Add your own rows for anything else.</p>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div v-for="f in suggested" :key="f.label"><label class="label">{{ f.label }}</label><input v-model="fixed[f.label]" class="input" maxlength="300" :placeholder="f.placeholder" /></div>
      </div>
      <div v-for="(x, i) in extra" :key="i" class="flex gap-2">
        <input v-model="x.label" class="input w-2/5" maxlength="60" placeholder="Detail (e.g. Warranty)" aria-label="Detail name" />
        <input v-model="x.value" class="input flex-1" maxlength="300" placeholder="Value" aria-label="Detail value" />
        <button type="button" class="btn-ghost p-2 text-red-600" aria-label="Remove row" @click="extra.splice(i, 1)"><Icon name="trash" :size="18" /></button>
      </div>
      <button type="button" class="btn-outline btn-sm" @click="extra.push({ label: '', value: '' })"><Icon name="plus" :size="16" />Add a detail</button>
      <div><label class="label">{{ biz.tagsLabel }} <span class="font-normal text-slate-400">(comma separated)</span></label><input v-model="form.applications" class="input" maxlength="1000" /></div>
    </section>

    <section class="card p-6">
      <h2 class="font-semibold text-slate-900">Photos</h2>
      <p v-if="isNew" class="mt-2 text-sm text-slate-500">Save first, then you can upload photos.</p>
      <template v-else>
        <p class="mt-1 text-sm text-slate-500">JPG, PNG or WEBP, up to 5 MB each, max 10 photos. The first photo is the main image.</p>
        <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div v-for="(img, i) in images" :key="img.id" class="group relative overflow-hidden rounded-lg border border-slate-200">
            <img :src="img.filePath" alt="" class="aspect-square w-full object-cover" />
            <span v-if="i === 0" class="badge absolute left-2 top-2 bg-brand text-white">Main</span>
            <div class="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/60 p-2">
              <button v-if="i > 0" type="button" class="btn-sm rounded bg-white/90 font-medium" @click="makePrimary(img)">Make main</button>
              <button type="button" class="rounded bg-white/90 p-1 text-red-600" aria-label="Delete photo" @click="removeImage(img)"><Icon name="trash" :size="16" /></button>
            </div>
          </div>
          <label class="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 text-sm text-slate-500 hover:border-brand hover:text-brand">
            <Icon name="upload" :size="24" />{{ uploading ? 'Uploading…' : 'Add photos' }}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple class="sr-only" :disabled="uploading" @change="upload" />
          </label>
        </div>
      </template>
    </section>

    <section class="card flex flex-wrap gap-6 p-6">
      <label class="flex items-center gap-2 text-sm font-medium"><input v-model="form.isActive" type="checkbox" class="rounded text-brand" />Show on website</label>
      <label class="flex items-center gap-2 text-sm font-medium"><input v-model="form.isFeatured" type="checkbox" class="rounded text-brand" />Featured on home page</label>
    </section>

    <div class="sticky bottom-0 -mx-4 flex justify-end gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
      <RouterLink to="/admin/products" class="btn-outline">Cancel</RouterLink>
      <button class="btn-primary" :disabled="saving">{{ saving ? 'Saving…' : isNew ? 'Add ' + item : 'Save changes' }}</button>
    </div>
  </form>
</template>
