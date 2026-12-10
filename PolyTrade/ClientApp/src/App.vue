<script setup>
import { store } from './store'
</script>

<template>
  <RouterView />
  <div class="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite">
    <div v-for="t in store.toasts" :key="t.id"
      class="pointer-events-auto rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg"
      :class="t.type === 'error' ? 'bg-red-600' : 'bg-slate-900'">
      {{ t.message }}
    </div>
  </div>
</template>
