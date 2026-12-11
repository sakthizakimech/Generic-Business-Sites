<script setup>
import { computed } from 'vue'
import { store } from '../../store'
import { whatsappLink } from '../../utils'
import Icon from '../../components/Icon.vue'
import EnquiryForm from '../../components/EnquiryForm.vue'
import { biz } from '../../biz'
import { lines } from '../../utils'
const p = computed(() => store.site.profile)
</script>

<template>
  <section class="border-b border-slate-200 bg-slate-50">
    <div class="container-site py-10">
      <h1 class="text-3xl font-bold text-slate-900">Contact us</h1>
      <p class="mt-2 max-w-2xl text-slate-600">{{ biz.contactIntro }}</p>
    </div>
  </section>
  <section class="container-site grid gap-10 py-12 lg:grid-cols-3">
    <div class="space-y-4">
      <a v-if="p.phone" :href="`tel:${p.phone}`" class="card flex items-start gap-4 p-5 hover:border-brand">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand"><Icon name="phone" /></span>
        <span><span class="block text-sm text-slate-500">Call us</span><span class="font-semibold text-slate-900">{{ p.phone }}</span></span>
      </a>
      <a v-if="p.whatsApp" :href="whatsappLink(p.whatsApp)" target="_blank" rel="noopener" class="card flex items-start gap-4 p-5 hover:border-emerald-400">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600"><Icon name="whatsapp" /></span>
        <span><span class="block text-sm text-slate-500">WhatsApp</span><span class="font-semibold text-slate-900">{{ p.whatsApp }}</span></span>
      </a>
      <a v-if="p.email" :href="`mailto:${p.email}`" class="card flex items-start gap-4 p-5 hover:border-brand">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand"><Icon name="mail" /></span>
        <span class="min-w-0"><span class="block text-sm text-slate-500">Email</span><span class="break-all font-semibold text-slate-900">{{ p.email }}</span></span>
      </a>
      <div v-if="p.address" class="card flex items-start gap-4 p-5">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand"><Icon name="map" /></span>
        <span><span class="block text-sm text-slate-500">Address</span><span class="font-medium text-slate-900">{{ p.address }}</span></span>
      </div>
      <div v-if="lines(p.openingHours).length" class="card flex items-start gap-4 p-5">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand"><Icon name="clock" /></span>
        <span><span class="block text-sm text-slate-500">Opening hours</span>
          <span v-for="h in lines(p.openingHours)" :key="h" class="block font-medium text-slate-900">{{ h }}</span></span>
      </div>
    </div>
    <div class="card p-6 lg:col-span-2 md:p-8">
      <h2 class="text-xl font-bold text-slate-900">Send us a message</h2>
      <p class="mb-6 mt-1 text-sm text-slate-500">Fields marked * are required.</p>
      <EnquiryForm />
    </div>
  </section>
  <section v-if="p.mapEmbedUrl" class="container-site pb-14">
    <iframe :src="p.mapEmbedUrl" title="Our location on Google Maps" class="h-80 w-full rounded-xl border border-slate-200" loading="lazy" referrerpolicy="no-referrer-when-downgrade" />
  </section>
</template>
