<script setup>
import { store } from '../../store'
</script>
<template>
  <div class="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center">
    <div class="max-w-md">
      <h1 class="text-2xl font-bold text-slate-900">Website not found</h1>
      <p class="mt-2 text-slate-600">No website is connected to this address yet.</p>
      <a v-if="store.platform.domain" :href="`//${store.platform.domain}`" class="btn-primary mt-6">Create your own website with {{ store.platform.name }}</a>
    </div>
  </div>
</template>
