<script setup>
import { onMounted, onBeforeUnmount } from 'vue'
import Icon from './Icon.vue'
const props = defineProps({ title: String, wide: Boolean })
const emit = defineEmits(['close'])
const onKey = (e) => { if (e.key === 'Escape') emit('close') }
onMounted(() => { document.addEventListener('keydown', onKey); document.body.style.overflow = 'hidden' })
onBeforeUnmount(() => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' })
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" @mousedown.self="emit('close')">
      <div class="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl" :class="wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'"
        role="dialog" aria-modal="true" :aria-label="title">
        <div class="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
          <h2 class="text-lg font-semibold text-slate-900">{{ title }}</h2>
          <button class="btn-ghost p-2" aria-label="Close" @click="emit('close')"><Icon name="x" /></button>
        </div>
        <div class="p-5"><slot /></div>
      </div>
    </div>
  </Teleport>
</template>
