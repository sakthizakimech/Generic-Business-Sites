<script setup>
import { store } from '../../store'
const year = new Date().getFullYear()
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header class="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div class="container-site flex h-16 items-center justify-between">
        <RouterLink to="/" class="flex items-center gap-2 font-bold text-slate-900">
          <img src="/favicon.svg" alt="" class="h-8 w-8" />{{ store.platform.name }}
        </RouterLink>
        <nav class="flex items-center gap-1 sm:gap-3">
          <a href="/#features" class="btn-ghost hidden sm:inline-flex">Features</a>
          <a href="/#pricing" class="btn-ghost hidden sm:inline-flex">Pricing</a>
          <RouterLink to="/signup" class="btn-primary">Start free trial</RouterLink>
        </nav>
      </div>
    </header>
    <main class="flex-1"><RouterView /></main>
    <footer class="border-t border-slate-200 bg-slate-50">
      <div class="container-site flex flex-col items-center justify-between gap-3 py-8 text-sm text-slate-500 sm:flex-row">
        <span>© {{ year }} {{ store.platform.name }}</span>
        <span class="flex gap-4"><a v-if="store.platform.supportEmail" :href="`mailto:${store.platform.supportEmail}`">{{ store.platform.supportEmail }}</a>
          <span v-if="store.platform.supportPhone">{{ store.platform.supportPhone }}</span>
          <RouterLink to="/super" class="hover:text-slate-800">Owner login</RouterLink></span>
      </div>
    </footer>
  </div>
</template>
