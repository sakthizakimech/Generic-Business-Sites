<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../../api'
import { formatDate, money } from '../../utils'
import StatCard from '../../components/StatCard.vue'
const s = ref(null)
onMounted(async () => { s.value = await api.get('/api/super/stats') })
</script>

<template>
  <div v-if="s" class="space-y-6">
    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <StatCard label="Paying customers" :value="s.active" icon="building" tone="green" :hint="`${s.tenants} websites in total`" />
      <StatCard label="On free trial" :value="s.trials" icon="clock" tone="amber" />
      <StatCard label="Expired / suspended" :value="`${s.expired} / ${s.suspended}`" icon="lock" tone="red" />
      <StatCard label="Revenue this year" :value="money(s.revenueThisYear)" icon="rupee" :hint="`${money(s.revenueTotal)} all time`" />
    </div>
    <div class="grid gap-6 lg:grid-cols-2">
      <div class="card">
        <h2 class="border-b border-slate-100 p-5 font-semibold">Renewals due in the next 30 days</h2>
        <ul class="divide-y divide-slate-100">
          <li v-for="t in s.expiringIn30" :key="t.id" class="flex items-center justify-between px-5 py-3 text-sm">
            <RouterLink :to="`/super/tenants/${t.id}`" class="font-medium hover:text-brand">{{ t.name }}</RouterLink>
            <span class="text-slate-500">{{ t.isTrial ? 'Trial ends' : 'Renews' }} {{ formatDate(t.subscriptionEndsAt) }}</span>
          </li>
          <li v-if="!s.expiringIn30.length" class="px-5 py-3 text-sm text-slate-500">Nothing due.</li>
        </ul>
      </div>
      <div class="card">
        <h2 class="border-b border-slate-100 p-5 font-semibold">Recent payments</h2>
        <ul class="divide-y divide-slate-100">
          <li v-for="p in s.recentPayments" :key="p.id" class="flex items-center justify-between px-5 py-3 text-sm">
            <span><span class="font-medium">{{ p.tenant }}</span> <span class="text-slate-400">· {{ p.method }}</span></span>
            <span class="tabular-nums">{{ money(p.amount, p.currency) }} <span class="text-xs text-slate-400">{{ formatDate(p.createdAt) }}</span></span>
          </li>
          <li v-if="!s.recentPayments.length" class="px-5 py-3 text-sm text-slate-500">No payments yet.</li>
        </ul>
      </div>
    </div>
  </div>
</template>
