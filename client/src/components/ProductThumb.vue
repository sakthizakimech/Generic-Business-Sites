<script setup>
import { computed } from 'vue'
import { polymerCode } from '../utils'
const props = defineProps({ product: Object, src: String, rounded: { type: String, default: '' } })
const code = computed(() => polymerCode(props.product || {}))
const recycled = computed(() => props.product?.type === 'Recycled')
</script>

<template>
  <div class="relative aspect-[4/3] w-full overflow-hidden bg-slate-100" :class="rounded">
    <img v-if="src" :src="src" :alt="product?.name" loading="lazy" class="h-full w-full object-cover" />
    <!-- Placeholder: a field of polymer pellets with the resin code -->
    <div v-else class="flex h-full w-full items-center justify-center"
      :class="recycled ? 'bg-gradient-to-br from-emerald-50 to-emerald-100' : 'bg-gradient-to-br from-sky-50 to-blue-100'">
      <svg class="absolute inset-0 h-full w-full opacity-60" viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g :fill="recycled ? '#10b981' : '#3b82f6'" fill-opacity="0.18">
          <ellipse cx="20" cy="20" rx="9" ry="7" /><ellipse cx="60" cy="35" rx="8" ry="6" /><ellipse cx="170" cy="25" rx="9" ry="7" />
          <ellipse cx="140" cy="120" rx="10" ry="7" /><ellipse cx="30" cy="115" rx="8" ry="6" /><ellipse cx="185" cy="85" rx="7" ry="5" />
          <ellipse cx="95" cy="135" rx="8" ry="6" /><ellipse cx="15" cy="70" rx="7" ry="5" /><ellipse cx="120" cy="15" rx="7" ry="5" />
        </g>
      </svg>
      <div class="relative text-center">
        <div class="text-4xl font-black tracking-tight" :class="recycled ? 'text-emerald-700' : 'text-blue-800'">{{ code }}</div>
        <div class="mt-1 text-[10px] font-bold uppercase tracking-[0.2em]" :class="recycled ? 'text-emerald-600' : 'text-blue-600'">
          {{ product?.form || 'Granules' }}
        </div>
      </div>
    </div>
  </div>
</template>
