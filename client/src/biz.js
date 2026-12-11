import { computed } from 'vue'
import { store } from './store'

/** The business type of the current website (labels, detail fields, default texts). Set by the server. */
export const biz = computed(() => store.site?.business || {})

/** Index of a product's variant (e.g. Virgin = 0, Recycled = 1), or -1 when the business has no variants. */
export function variantIndex(type) {
  return biz.value.variants?.options.findIndex(o => o.value === type) ?? -1
}
export function variantBadge(type) {
  const i = variantIndex(type)
  return i === 0 ? 'badge-v0' : i === 1 ? 'badge-v1' : 'badge bg-brand-light text-brand'
}
export const fill = (text, vars) => String(text || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')

/** "1 service", "3 designs": counts use the item word, not the menu label (which can be "Collection"). */
export function countLabel(n) {
  const one = (biz.value.item || 'Product').toLowerCase()
  return `${n} ${n === 1 ? one : one + 's'}`
}
