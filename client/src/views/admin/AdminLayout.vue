<script setup>
import { biz } from '../../biz'
import { computed, onMounted, ref } from 'vue'
import { store } from '../../store'
import { api } from '../../api'
import AdminShell from '../../components/AdminShell.vue'

const newEnquiries = ref(0)
onMounted(async () => {
  try { newEnquiries.value = (await api.get('/api/admin/enquiries?status=New')).length } catch { /* ignore */ }
})
const nav = computed(() => [
  { to: '/admin', label: 'Dashboard', icon: 'chart' },
  { to: '/admin/products', label: biz.value.items || 'Products', icon: 'box' },
  { to: '/admin/categories', label: 'Categories', icon: 'tag' },
  { to: '/admin/enquiries', label: 'Enquiries', icon: 'inbox', badge: newEnquiries.value || null },
  { to: '/admin/customers', label: 'Customers', icon: 'users' },
  { to: '/admin/settings', label: 'Website settings', icon: 'settings' },
  { to: '/admin/domain', label: 'Custom domain', icon: 'globe' },
  { to: '/admin/billing', label: 'Subscription', icon: 'card' },
  { to: '/admin/account', label: 'My account', icon: 'lock' },
])
</script>

<template>
  <AdminShell :nav="nav" :title="store.site.profile.companyName" subtitle="Website admin" :site-url="store.base + '/'" login-path="/admin/login">
    <RouterView />
  </AdminShell>
</template>
