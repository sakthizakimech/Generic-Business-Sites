<script setup>
import { store } from '../../store'
import AdminShell from '../../components/AdminShell.vue'
const nav = [
  { to: '/super', label: 'Overview', icon: 'chart' },
  { to: '/super/tenants', label: 'Traders', icon: 'building' },
  { to: '/super/plans', label: 'Plans & pricing', icon: 'card' },
  { to: '/super/account', label: 'My account', icon: 'lock' },
]
</script>
<template>
  <AdminShell :nav="nav" :title="store.platform.name" subtitle="Platform owner" site-url="/" login-path="/super/login"><RouterView /></AdminShell>
</template>
