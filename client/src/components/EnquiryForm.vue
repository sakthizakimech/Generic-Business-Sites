<script setup>
import { reactive, ref } from 'vue'
import { api } from '../api'
import Icon from './Icon.vue'
import { biz, fill } from '../biz'

const props = defineProps({ product: Object, compact: Boolean })
const form = reactive({ name: '', company: '', email: '', phone: '', quantity: '', message: '', website: '' })
const sending = ref(false), sent = ref(false), error = ref('')

if (props.product) form.message = fill(biz.value.enquiry?.message, { name: props.product.name })

async function submit() {
  error.value = ''
  sending.value = true
  try {
    await api.post('/api/site/enquiries', { ...form, productId: props.product?.id ?? null })
    sent.value = true
  } catch (e) { error.value = e.message }
  finally { sending.value = false }
}
</script>

<template>
  <div v-if="sent" class="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
    <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white"><Icon name="check" /></div>
    <h3 class="mt-3 text-lg font-semibold text-emerald-900">Thank you! Your message has been sent.</h3>
    <p class="mt-1 text-sm text-emerald-800">{{ biz.enquiry?.done }}</p>
  </div>
  <form v-else class="grid gap-4" :class="compact ? '' : 'sm:grid-cols-2'" @submit.prevent="submit">
    <div :class="!biz.b2b && !compact ? 'sm:col-span-2' : ''"><label class="label" for="eq-name">Your name *</label><input id="eq-name" v-model="form.name" class="input" required maxlength="120" autocomplete="name" /></div>
    <div v-if="biz.b2b"><label class="label" for="eq-company">Company</label><input id="eq-company" v-model="form.company" class="input" maxlength="200" autocomplete="organization" /></div>
    <div><label class="label" for="eq-phone">Phone / WhatsApp *</label><input id="eq-phone" v-model="form.phone" class="input" type="tel" maxlength="40" autocomplete="tel" /></div>
    <div><label class="label" for="eq-email">Email</label><input id="eq-email" v-model="form.email" class="input" type="email" maxlength="200" autocomplete="email" /></div>
    <div :class="compact ? '' : 'sm:col-span-2'"><label class="label" for="eq-qty">{{ biz.enquiry?.qtyLabel }}</label><input id="eq-qty" v-model="form.quantity" class="input" :placeholder="biz.enquiry?.qtyPlaceholder" maxlength="100" /></div>
    <div :class="compact ? '' : 'sm:col-span-2'"><label class="label" for="eq-msg">Message</label><textarea id="eq-msg" v-model="form.message" class="input" rows="4" maxlength="4000" /></div>
    <!-- Honeypot field for spam bots; hidden from people -->
    <input v-model="form.website" type="text" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true" />
    <p v-if="error" class="text-sm text-red-600" :class="compact ? '' : 'sm:col-span-2'">{{ error }}</p>
    <div :class="compact ? '' : 'sm:col-span-2'">
      <button class="btn-primary w-full sm:w-auto" :disabled="sending">
        <Icon name="mail" :size="18" /> {{ sending ? 'Sending…' : (product ? biz.enquiry?.title : 'Send message') }}
      </button>
      <p class="mt-2 text-xs text-slate-400">Please give a phone number or an email so we can reply.</p>
    </div>
  </form>
</template>
