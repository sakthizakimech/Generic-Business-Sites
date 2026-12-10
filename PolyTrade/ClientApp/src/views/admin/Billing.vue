<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../../api'
import { toast } from '../../store'
import { formatDate, money, lines } from '../../utils'
import Icon from '../../components/Icon.vue'

const b = ref(null), busy = ref(0)
const load = async () => { b.value = await api.get('/api/admin/billing') }
onMounted(load)

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = resolve; s.onerror = () => reject(new Error('Could not load payment window. Check your internet connection.'))
    document.head.appendChild(s)
  })
}

async function pay(plan) {
  busy.value = plan.id
  try {
    const order = await api.post('/api/admin/billing/order', { planId: plan.id })
    await loadRazorpay()
    const rzp = new window.Razorpay({
      key: order.keyId, order_id: order.orderId, amount: order.amount, currency: order.currency,
      name: order.name, description: order.description, prefill: order.prefill,
      handler: async (r) => {
        try {
          await api.post('/api/admin/billing/verify', { orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature })
          toast('Payment successful. Thank you!'); load()
        } catch (e) { toast(e.message, 'error') }
      },
    })
    rzp.open()
  } catch (e) { toast(e.message, 'error') }
  finally { busy.value = 0 }
}
</script>

<template>
  <div v-if="b" class="mx-auto max-w-5xl space-y-6">
    <div class="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
      <div class="flex-1">
        <p class="text-sm text-slate-500">Current plan</p>
        <p class="text-xl font-bold text-slate-900">{{ b.plan?.name }} <span v-if="b.isTrial" class="badge bg-amber-100 text-amber-800">Free trial</span></p>
        <p class="mt-1 text-sm" :class="b.active ? 'text-slate-600' : 'font-semibold text-red-600'">
          {{ b.active ? (b.daysLeft > 0 ? `Active until ${formatDate(b.endsAt)} (${b.daysLeft} days left)` : `Expired ${formatDate(b.endsAt)} – in grace period, please renew`) : `Expired on ${formatDate(b.endsAt)}. Your website is offline.` }}
        </p>
      </div>
    </div>

    <div>
      <h2 class="text-lg font-semibold text-slate-900">{{ b.isTrial ? 'Choose a plan' : 'Renew or upgrade' }}</h2>
      <p class="text-sm text-slate-500">Yearly subscription. Renewing early adds one year to your current end date.</p>
      <div class="mt-4 grid gap-4 md:grid-cols-3">
        <div v-for="pl in b.plans" :key="pl.id" class="card flex flex-col p-6" :class="pl.id === b.plan?.id ? 'ring-2 ring-brand' : ''">
          <h3 class="font-bold text-slate-900">{{ pl.name }}</h3>
          <p class="text-sm text-slate-500">{{ pl.description }}</p>
          <p class="mt-4"><span class="text-3xl font-extrabold text-slate-900">{{ money(pl.priceYearly, pl.currency) }}</span><span class="text-sm text-slate-500"> / year</span></p>
          <ul class="mt-4 flex-1 space-y-2 text-sm text-slate-600">
            <li v-for="f in lines(pl.features)" :key="f" class="flex gap-2"><Icon name="check" :size="18" class="shrink-0 text-emerald-600" />{{ f }}</li>
          </ul>
          <button v-if="b.onlinePayment" class="btn-primary mt-6" :disabled="busy === pl.id" @click="pay(pl)">
            {{ busy === pl.id ? 'Please wait…' : pl.id === b.plan?.id && !b.isTrial ? 'Renew for 1 year' : 'Choose ' + pl.name }}</button>
        </div>
      </div>
    </div>

    <div v-if="!b.onlinePayment" class="card p-6">
      <h2 class="font-semibold text-slate-900">How to pay</h2>
      <p class="prose-plain mt-2 text-sm">{{ b.manualInstructions || 'Please contact us to renew your subscription.' }}</p>
      <p class="mt-3 text-sm text-slate-600">Questions? <a v-if="b.support.email" :href="`mailto:${b.support.email}`" class="font-medium text-brand">{{ b.support.email }}</a>
        <span v-if="b.support.phone"> · {{ b.support.phone }}</span></p>
    </div>

    <div class="card">
      <h2 class="border-b border-slate-100 p-5 font-semibold text-slate-900">Payment history</h2>
      <div class="overflow-x-auto">
        <table class="table">
          <thead><tr><th>Date</th><th>Plan</th><th>Period</th><th>Amount</th><th>Method</th></tr></thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="h in b.history" :key="h.id">
              <td class="whitespace-nowrap">{{ formatDate(h.createdAt) }}</td><td>{{ h.plan }}</td>
              <td class="whitespace-nowrap text-slate-500">{{ formatDate(h.periodStart) }} – {{ formatDate(h.periodEnd) }}</td>
              <td class="tabular-nums">{{ money(h.amount, h.currency) }}</td><td>{{ h.method }}<span v-if="h.reference" class="block text-xs text-slate-400">{{ h.reference }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
