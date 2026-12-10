<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../../api'
import { store } from '../../store'
import { money, lines } from '../../utils'
import Icon from '../../components/Icon.vue'

const plans = ref([])
onMounted(async () => { plans.value = await api.get('/api/platform/plans') })
const features = [
  { icon: 'box', title: 'Product catalogue', text: 'List virgin and recycled grades with MFI, density, grade, packaging and photos. Buyers filter by polymer, type and form.' },
  { icon: 'inbox', title: 'Enquiries to your inbox', text: 'Every product has an enquiry form and WhatsApp button. Get email alerts and track each lead from New to Closed.' },
  { icon: 'users', title: 'Customer list', text: 'Keep all your buyers with GSTIN, contacts and notes. Turn any enquiry into a customer in one click.' },
  { icon: 'globe', title: 'Your own domain', text: 'Start on a free sub-domain, then connect www.yourcompany.com with free HTTPS.' },
  { icon: 'chart', title: 'Visitor statistics', text: 'See daily visitors, devices and which products buyers look at most.' },
  { icon: 'phone', title: 'Mobile first', text: 'Looks professional on phones, tablets and desktops. Fast loading and Google friendly.' },
]
</script>

<template>
  <section class="relative overflow-hidden bg-gradient-to-br from-slate-900 via-brand-dark to-brand text-white">
    <div class="container-site relative py-20 text-center md:py-28">
      <p class="text-xs font-bold uppercase tracking-[0.2em] text-white/70">For plastic raw material traders</p>
      <h1 class="mx-auto mt-4 max-w-3xl text-4xl font-extrabold leading-tight md:text-5xl">A professional website for your polymer business. Ready in 2 minutes.</h1>
      <p class="mx-auto mt-5 max-w-2xl text-lg text-white/80">List your virgin and recycled products, receive enquiries, manage customers and use your own domain. No technical skills needed.</p>
      <div class="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <RouterLink to="/signup" class="btn bg-white px-6 py-3 text-brand hover:bg-slate-100">Start {{ store.platform.trialDays }}-day free trial <Icon name="arrow-right" :size="18" /></RouterLink>
        <a href="/?site=demo" class="btn border border-white/40 px-6 py-3 text-white hover:bg-white/10">See a demo website</a>
      </div>
    </div>
  </section>

  <section id="features" class="scroll-mt-16 py-20">
    <div class="container-site">
      <div class="mx-auto max-w-2xl text-center"><p class="eyebrow">Everything you need</p><h2 class="section-title mt-2">Built for how polymer traders sell</h2></div>
      <div class="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div v-for="f in features" :key="f.title" class="card p-6">
          <div class="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-light text-brand"><Icon :name="f.icon" /></div>
          <h3 class="mt-4 font-semibold text-slate-900">{{ f.title }}</h3><p class="mt-2 text-sm leading-relaxed text-slate-600">{{ f.text }}</p>
        </div>
      </div>
    </div>
  </section>

  <section id="pricing" class="scroll-mt-16 bg-slate-50 py-20">
    <div class="container-site">
      <div class="mx-auto max-w-2xl text-center"><p class="eyebrow">Simple yearly pricing</p><h2 class="section-title mt-2">One payment a year. No hidden charges.</h2></div>
      <div class="mx-auto mt-12 grid max-w-5xl gap-6 md:grid-cols-3">
        <div v-for="(p, i) in plans" :key="p.id" class="card relative flex flex-col p-7" :class="i === 1 ? 'ring-2 ring-brand md:-mt-4 md:mb-4' : ''">
          <span v-if="i === 1" class="badge absolute -top-3 left-1/2 -translate-x-1/2 bg-brand text-white">Most popular</span>
          <h3 class="text-lg font-bold text-slate-900">{{ p.name }}</h3><p class="text-sm text-slate-500">{{ p.description }}</p>
          <p class="mt-5"><span class="text-4xl font-extrabold text-slate-900">{{ money(p.priceYearly, p.currency) }}</span><span class="text-slate-500"> /year</span></p>
          <ul class="mt-6 flex-1 space-y-3 text-sm text-slate-600">
            <li v-for="f in lines(p.features)" :key="f" class="flex gap-2"><Icon name="check" :size="18" class="shrink-0 text-emerald-600" />{{ f }}</li>
          </ul>
          <RouterLink :to="`/signup?plan=${p.id}`" class="mt-7" :class="i === 1 ? 'btn-primary' : 'btn-outline'">Start free trial</RouterLink>
        </div>
      </div>
      <p class="mt-8 text-center text-sm text-slate-500">All plans start with a free trial. Pay by UPI, card or net banking.</p>
    </div>
  </section>

  <section class="py-16">
    <div class="container-site text-center">
      <h2 class="section-title">Get your website online today</h2>
      <p class="mt-2 text-slate-600">Questions? Call {{ store.platform.supportPhone }} or email {{ store.platform.supportEmail }}.</p>
      <RouterLink to="/signup" class="btn-primary mt-6 px-6 py-3">Create my website</RouterLink>
    </div>
  </section>
</template>
