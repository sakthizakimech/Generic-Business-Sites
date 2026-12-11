<script setup>
import { computed } from 'vue'
import { polymerCode } from '../utils'
import { biz, variantIndex } from '../biz'
import Icon from './Icon.vue'
const props = defineProps({ product: Object, src: String, rounded: { type: String, default: '' } })

// Shown until the owner uploads a photo: short code + first detail, in the variant or brand colour.
const code = computed(() => {
  const p = props.product || {}
  if (biz.value.key === 'plastics') return polymerCode(p)
  const words = (p.name || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?').slice(0, 2)).toUpperCase()
})
const sub = computed(() => props.product?.specs?.[0]?.value || props.product?.category || '')
const tone = computed(() => {
  const i = variantIndex(props.product?.type)
  if (i === 0) return { bg: 'from-sky-50 to-blue-100', dot: '#3b82f6', text: 'text-blue-800', subText: 'text-blue-600' }
  if (i === 1) return { bg: 'from-emerald-50 to-emerald-100', dot: '#10b981', text: 'text-emerald-700', subText: 'text-emerald-600' }
  return { bg: 'from-brand-light to-white', dot: 'rgb(var(--brand))', text: 'text-brand-dark', subText: 'text-brand' }
})
</script>

<template>
  <div class="relative aspect-[4/3] w-full overflow-hidden bg-slate-100" :class="rounded">
    <img v-if="src" :src="src" :alt="product?.name" loading="lazy" class="h-full w-full object-cover" />
    <div v-else class="flex h-full w-full items-center justify-center bg-gradient-to-br" :class="tone.bg">
      <svg class="absolute inset-0 h-full w-full opacity-60" viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g :fill="tone.dot" fill-opacity="0.16">
          <ellipse cx="20" cy="20" rx="9" ry="7" /><ellipse cx="60" cy="35" rx="8" ry="6" /><ellipse cx="170" cy="25" rx="9" ry="7" />
          <ellipse cx="140" cy="120" rx="10" ry="7" /><ellipse cx="30" cy="115" rx="8" ry="6" /><ellipse cx="185" cy="85" rx="7" ry="5" />
          <ellipse cx="95" cy="135" rx="8" ry="6" /><ellipse cx="15" cy="70" rx="7" ry="5" /><ellipse cx="120" cy="15" rx="7" ry="5" />
        </g>
      </svg>
      <Icon v-if="biz.key !== 'plastics' && biz.icon" :name="biz.icon" :size="120" class="absolute -bottom-4 -right-4 opacity-[0.07]" :class="tone.text" />
      <div class="relative px-3 text-center">
        <div class="text-4xl font-black tracking-tight" :class="tone.text">{{ code }}</div>
        <div v-if="sub" class="mt-1 line-clamp-1 text-[10px] font-bold uppercase tracking-[0.2em]" :class="tone.subText">{{ sub }}</div>
      </div>
    </div>
  </div>
</template>
