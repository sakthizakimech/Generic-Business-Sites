<script setup>
import { reactive, ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { store, setAuth } from '../store'

const route = useRoute(), router = useRouter()
const isSuper = computed(() => !!route.meta.super)
const form = reactive({ email: '', password: '' })
const error = ref(''), busy = ref(false)
const name = computed(() => isSuper.value ? store.platform.name : store.site?.profile?.companyName)

async function submit() {
  error.value = ''; busy.value = true
  try {
    const res = await api.post('/api/auth/login', form)
    setAuth(res.token, res.user)
    const next = route.query.next
    router.replace(typeof next === 'string' && next.startsWith('/') ? next : (isSuper.value ? '/super' : '/admin'))
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 to-brand-light p-4">
    <div class="w-full max-w-sm">
      <div class="mb-6 text-center">
        <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-xl font-black text-white">{{ (name || '?')[0] }}</div>
        <h1 class="mt-4 text-xl font-bold text-slate-900">{{ name }}</h1>
        <p class="text-sm text-slate-500">{{ isSuper ? 'Super user login' : 'Website admin login' }}</p>
      </div>
      <form class="card space-y-4 p-6" @submit.prevent="submit">
        <div><label class="label" for="email">Email</label><input id="email" v-model="form.email" type="email" class="input" required autocomplete="username" /></div>
        <div><label class="label" for="password">Password</label><input id="password" v-model="form.password" type="password" class="input" required autocomplete="current-password" /></div>
        <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
        <button class="btn-primary w-full" :disabled="busy">{{ busy ? 'Signing in…' : 'Sign in' }}</button>
      </form>
      <p v-if="!isSuper" class="mt-4 text-center text-sm"><RouterLink to="/" class="text-slate-500 hover:text-brand">← Back to website</RouterLink></p>
    </div>
  </div>
</template>
