<script setup>
import { reactive, ref } from 'vue'
import { api } from '../api'
import { store, toast } from '../store'
const form = reactive({ currentPassword: '', newPassword: '', confirm: '' })
const error = ref('')
async function save() {
  error.value = ''
  if (form.newPassword !== form.confirm) { error.value = 'New passwords do not match.'; return }
  try {
    await api.post('/api/auth/password', { currentPassword: form.currentPassword, newPassword: form.newPassword })
    toast('Password changed'); Object.assign(form, { currentPassword: '', newPassword: '', confirm: '' })
  } catch (e) { error.value = e.message }
}
</script>

<template>
  <div class="max-w-lg space-y-6">
    <div class="card p-6"><p class="text-sm text-slate-500">Signed in as</p><p class="font-semibold">{{ store.user?.name }} · {{ store.user?.email }}</p></div>
    <form class="card space-y-4 p-6" @submit.prevent="save">
      <h2 class="font-semibold text-slate-900">Change password</h2>
      <div><label class="label">Current password</label><input v-model="form.currentPassword" type="password" class="input" required autocomplete="current-password" /></div>
      <div><label class="label">New password (min 8 characters)</label><input v-model="form.newPassword" type="password" class="input" required minlength="8" autocomplete="new-password" /></div>
      <div><label class="label">Confirm new password</label><input v-model="form.confirm" type="password" class="input" required autocomplete="new-password" /></div>
      <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
      <button class="btn-primary">Update password</button>
    </form>
  </div>
</template>
