<script setup>
import { biz } from '../biz'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { store, logout } from '../store'
import Icon from './Icon.vue'

const props = defineProps({ nav: Array, title: String, subtitle: String, siteUrl: String, loginPath: String })
const route = useRoute(), router = useRouter()
// Page titles follow the business type (e.g. "Services" / "Add service" for a salon).
const pageTitle = computed(() => (route.meta.title || '').replace('Products', biz.value.items || 'Products')
  .replace(/product$/, (biz.value.item || 'product').toLowerCase()))
const open = ref(false)
watch(() => route.fullPath, () => { open.value = false })
const isActive = (to) => to === props.nav[0].to ? route.path === to : route.path.startsWith(to)
function signOut() { logout(); router.push(props.loginPath) }
</script>

<template>
  <div class="min-h-screen bg-slate-50">
    <!-- Sidebar -->
    <aside class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-300 transition-transform lg:translate-x-0"
      :class="open ? 'translate-x-0' : '-translate-x-full'">
      <div class="flex h-16 items-center gap-3 border-b border-slate-800 px-5">
        <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand font-black text-white">{{ (title || '?')[0] }}</div>
        <div class="min-w-0"><div class="truncate text-sm font-bold text-white">{{ title }}</div><div class="truncate text-xs text-slate-400">{{ subtitle }}</div></div>
      </div>
      <nav class="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Admin">
        <RouterLink v-for="item in nav" :key="item.to" :to="item.to"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition"
          :class="isActive(item.to) ? 'bg-brand text-white' : 'hover:bg-slate-800 hover:text-white'">
          <Icon :name="item.icon" :size="18" />{{ item.label }}
          <span v-if="item.badge" class="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-900">{{ item.badge }}</span>
        </RouterLink>
      </nav>
      <div class="border-t border-slate-800 p-3">
        <a v-if="siteUrl" :href="siteUrl" target="_blank" class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-slate-800 hover:text-white"><Icon name="external" :size="18" />View website</a>
        <button class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-slate-800 hover:text-white" @click="signOut"><Icon name="logout" :size="18" />Sign out</button>
      </div>
    </aside>
    <div v-if="open" class="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" @click="open = false" />

    <div class="lg:pl-64">
      <header class="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
        <button class="btn-ghost -ml-2 p-2 lg:hidden" aria-label="Open menu" @click="open = true"><Icon name="menu" :size="22" /></button>
        <h1 class="truncate text-lg font-semibold text-slate-900">{{ pageTitle }}</h1>
        <div class="ml-auto flex items-center gap-3 text-sm">
          <RouterLink :to="nav.find(n => n.icon === 'lock')?.to || '#'" class="hidden text-slate-500 hover:text-slate-900 sm:block">{{ store.user?.name }}</RouterLink>
        </div>
      </header>
      <main class="p-4 sm:p-6"><slot /></main>
    </div>
  </div>
</template>
