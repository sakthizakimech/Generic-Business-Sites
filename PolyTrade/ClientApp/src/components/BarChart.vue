<script setup>
import { computed, ref } from 'vue'
// Simple column chart of daily counts: [{ day: 'yyyy-mm-dd', count }]
const props = defineProps({ data: { type: Array, default: () => [] }, height: { type: Number, default: 160 } })
const max = computed(() => Math.max(1, ...props.data.map(d => d.count)))
const hover = ref(null)
const label = (d) => new Date(d.day + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
</script>

<template>
  <div>
    <div class="relative flex items-end gap-[3px]" :style="{ height: height + 'px' }" @mouseleave="hover = null">
      <div v-for="(d, i) in data" :key="d.day" class="group relative flex h-full flex-1 items-end" @mouseenter="hover = i">
        <div class="w-full rounded-t-sm transition-colors" :class="hover === i ? 'bg-brand' : 'bg-brand/60'"
          :style="{ height: Math.max(2, (d.count / max) * 100) + '%' }" />
      </div>
      <div v-if="hover !== null" class="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white">
        {{ label(data[hover]) }}: {{ data[hover].count }} visits
      </div>
    </div>
    <div class="mt-2 flex justify-between text-xs text-slate-400">
      <span>{{ data[0] && label(data[0]) }}</span><span>{{ data.length && label(data[data.length - 1]) }}</span>
    </div>
  </div>
</template>
