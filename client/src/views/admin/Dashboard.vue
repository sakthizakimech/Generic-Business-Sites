<script setup>
import { biz } from '../../biz'
import { onMounted, ref } from 'vue'
import { api } from '../../api'
import { formatDate } from '../../utils'
import StatCard from '../../components/StatCard.vue'
import BarChart from '../../components/BarChart.vue'
import Icon from '../../components/Icon.vue'

const d = ref(null)
onMounted(async () => { d.value = await api.get('/api/admin/dashboard') })
const statusClass = { New: 'bg-amber-100 text-amber-800', Contacted: 'bg-sky-100 text-sky-800', Quoted: 'bg-violet-100 text-violet-800', Closed: 'bg-slate-100 text-slate-600' }
</script>

<template>
  <div v-if="!d" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><div v-for="i in 4" :key="i" class="h-24 animate-pulse rounded-xl bg-slate-200" /></div>
  <div v-else class="space-y-6">
    <!-- Subscription banner -->
    <div v-if="!d.subscription.active" class="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center">
      <p class="flex-1 text-sm text-red-800"><strong>Your website is offline.</strong> The subscription ended on {{ formatDate(d.subscription.endsAt) }}. Renew to bring it back online.</p>
      <RouterLink to="/admin/billing" class="btn-danger">Renew now</RouterLink>
    </div>
    <div v-else-if="d.subscription.daysLeft <= 30" class="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
      <p class="flex-1 text-sm text-amber-900">
        <strong>{{ d.subscription.isTrial ? 'Free trial' : d.subscription.plan + ' plan' }}</strong>
        {{ d.subscription.daysLeft > 0 ? `ends in ${d.subscription.daysLeft} days` : 'has ended (grace period)' }} ({{ formatDate(d.subscription.endsAt) }}).
      </p>
      <RouterLink to="/admin/billing" class="btn-primary">{{ d.subscription.isTrial ? 'Choose a plan' : 'Renew' }}</RouterLink>
    </div>

    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <StatCard label="Visitors today" :value="d.visits.today" icon="eye" :hint="`${d.visits.uniqueToday} unique · ${d.visits.month} this month`" />
      <StatCard label="New enquiries" :value="d.enquiries.new" icon="inbox" tone="amber" :hint="`${d.enquiries.month} this month · ${d.enquiries.total} total`" />
      <StatCard :label="biz.items" :value="d.products.total" icon="box" tone="green" :hint="d.products.byType.length ? d.products.byType.map(x => `${x.count} ${x.type.toLowerCase()}`).join(' · ') : `${d.products.active} live on website`" />
      <StatCard label="Customers" :value="d.customers" icon="users" tone="slate" :hint="`${d.visits.total.toLocaleString('en-IN')} visits all time`" />
    </div>

    <div class="grid gap-6 xl:grid-cols-3">
      <div class="card p-5 xl:col-span-2">
        <div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-semibold text-slate-900">Website visitors – last 30 days</h2>
          <div class="flex gap-3 text-xs text-slate-500"><span v-for="dv in d.visits.devices" :key="dv.device">{{ dv.device }}: <b>{{ dv.count }}</b></span></div></div>
        <div class="mt-6"><BarChart :data="d.visits.daily" /></div>
      </div>
      <div class="card p-5">
        <h2 class="font-semibold text-slate-900">Most viewed</h2>
        <ol class="mt-4 space-y-3">
          <li v-for="(p, i) in d.products.top" :key="p.id" class="flex items-center gap-3 text-sm">
            <span class="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-500">{{ i + 1 }}</span>
            <RouterLink :to="`/admin/products/${p.id}`" class="flex-1 truncate hover:text-brand">{{ p.name }}</RouterLink>
            <span class="tabular-nums text-slate-500">{{ p.views }}</span>
          </li>
        </ol>
      </div>
    </div>

    <div class="card">
      <div class="flex items-center justify-between border-b border-slate-100 p-5">
        <h2 class="font-semibold text-slate-900">Recent enquiries</h2>
        <RouterLink to="/admin/enquiries" class="text-sm font-medium text-brand">View all</RouterLink>
      </div>
      <p v-if="!d.enquiries.recent.length" class="p-5 text-sm text-slate-500">No enquiries yet. Share your website link with customers to get started.</p>
      <ul class="divide-y divide-slate-100">
        <li v-for="e in d.enquiries.recent" :key="e.id" class="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
          <span class="font-medium text-slate-900">{{ e.name }}</span><span v-if="e.company" class="text-slate-500">{{ e.company }}</span>
          <span v-if="e.product" class="flex items-center gap-1 text-slate-500"><Icon name="box" :size="14" />{{ e.product }}</span>
          <span class="ml-auto flex items-center gap-3"><span class="badge" :class="statusClass[e.status]">{{ e.status }}</span><span class="text-xs text-slate-400">{{ formatDate(e.createdAt, true) }}</span></span>
        </li>
      </ul>
    </div>
    <p class="text-center text-sm text-slate-500">Your website: <a :href="d.siteUrl" target="_blank" class="font-medium text-brand">{{ d.siteUrl }}</a></p>
  </div>
</template>
