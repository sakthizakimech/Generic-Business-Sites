<script setup>
import { computed } from 'vue'
import { store } from '../../store'
import { lines } from '../../utils'
import Icon from '../../components/Icon.vue'
import { biz } from '../../biz'
const p = computed(() => store.site.profile)
</script>

<template>
  <section class="py-14" :class="store.site.appearance?.theme === 'elegant' ? 'bg-[#f3ece1] text-slate-900' : store.site.appearance?.theme === 'modern' ? 'bg-brand-light text-slate-900' : store.site.appearance?.theme === 'bold' ? 'bg-brand text-white' : 'bg-slate-900 text-white'">
    <div class="container-site">
      <p class="text-xs font-bold uppercase tracking-[0.2em] opacity-60">About us</p>
      <h1 class="mt-2 text-3xl font-bold md:text-4xl">{{ p.companyName }}</h1>
      <p class="mt-3 max-w-2xl opacity-75">{{ p.tagline }}</p>
    </div>
  </section>
  <section class="container-site grid gap-12 py-14 lg:grid-cols-3">
    <div class="lg:col-span-2">
      <h2 class="section-title">Who we are</h2>
      <p class="prose-plain mt-4 text-base">{{ p.aboutText }}</p>
      <template v-if="p.mission">
        <h2 class="section-title mt-12">Our mission</h2>
        <p class="prose-plain mt-4 text-base">{{ p.mission }}</p>
      </template>
    </div>
    <aside class="space-y-5">
      <div class="card p-6">
        <h3 class="font-semibold text-slate-900">At a glance</h3>
        <dl class="mt-4 space-y-3 text-sm">
          <div v-if="p.yearsInBusiness" class="flex justify-between"><dt class="text-slate-500">Experience</dt><dd class="font-semibold">{{ p.yearsInBusiness }}+ years</dd></div>
          <div v-if="p.clientsServed" class="flex justify-between"><dt class="text-slate-500">{{ biz.clientsLabel }}</dt><dd class="font-semibold">{{ p.clientsServed.toLocaleString('en-IN') }}+</dd></div>
          <div v-if="p.statValue" class="flex justify-between gap-4"><dt class="text-slate-500">{{ p.statLabel || biz.statLabel }}</dt><dd class="text-right font-semibold">{{ p.statValue }}</dd></div>
          <div v-if="p.gstNo" class="flex justify-between"><dt class="text-slate-500">GSTIN</dt><dd class="font-semibold">{{ p.gstNo }}</dd></div>
        </dl>
      </div>
      <div v-if="lines(p.certifications).length" class="card p-6">
        <h3 class="font-semibold text-slate-900">Certifications &amp; registrations</h3>
        <ul class="mt-4 space-y-2">
          <li v-for="c in lines(p.certifications)" :key="c" class="flex items-center gap-2 text-sm text-slate-700"><Icon name="shield" :size="18" class="text-brand" />{{ c }}</li>
        </ul>
      </div>
      <div v-if="lines(p.openingHours).length" class="card p-6">
        <h3 class="font-semibold text-slate-900">Opening hours</h3>
        <ul class="mt-3 space-y-1 text-sm text-slate-700"><li v-for="h in lines(p.openingHours)" :key="h">{{ h }}</li></ul>
      </div>
      <RouterLink to="/contact" class="btn-primary w-full py-3">{{ p.ctaLabel || biz.cta }}</RouterLink>
    </aside>
  </section>
  <section v-if="lines(p.industries).length" class="bg-slate-50 py-14">
    <div class="container-site">
      <h2 class="section-title">{{ p.highlightsTitle || biz.highlightsTitle }}</h2>
      <div class="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div v-for="i in lines(p.industries)" :key="i" class="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium"><Icon :name="biz.highlightIcon || 'check'" class="shrink-0 text-brand" />{{ i }}</div>
      </div>
    </div>
  </section>
</template>
