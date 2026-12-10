<script setup>
import Icon from './Icon.vue'
defineProps({ label: String, value: [String, Number], icon: String, hint: String, tone: { type: String, default: 'brand' } })
const tones = { brand: 'bg-brand-light text-brand', green: 'bg-emerald-50 text-emerald-600', amber: 'bg-amber-50 text-amber-600', red: 'bg-red-50 text-red-600', slate: 'bg-slate-100 text-slate-600' }
</script>

<template>
  <div class="card flex items-start gap-4 p-4 sm:p-5">
    <div v-if="icon" class="hidden h-11 w-11 shrink-0 items-center justify-center rounded-lg sm:flex" :class="tones[tone]"><Icon :name="icon" /></div>
    <div class="min-w-0">
      <p class="text-sm font-medium text-slate-500">{{ label }}</p>
      <p class="mt-0.5 text-2xl font-bold tabular-nums text-slate-900">{{ value }}</p>
      <p v-if="hint" class="mt-0.5 truncate text-xs text-slate-400">{{ hint }}</p>
    </div>
  </div>
</template>
