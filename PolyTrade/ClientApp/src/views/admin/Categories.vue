<script setup>
import { onMounted, reactive, ref } from 'vue'
import { api } from '../../api'
import { toast } from '../../store'
import { confirmAction } from '../../components/Confirm'
import Icon from '../../components/Icon.vue'
import Modal from '../../components/Modal.vue'

const list = ref([]), editing = ref(null), error = ref('')
const form = reactive({ name: '', description: '', sortOrder: 0 })
const load = async () => { list.value = await api.get('/api/admin/categories') }
onMounted(load)
function open(c) { error.value = ''; editing.value = c || {}; Object.assign(form, { name: c?.name || '', description: c?.description || '', sortOrder: c?.sortOrder ?? list.value.length }) }
async function save() {
  try {
    if (editing.value.id) await api.put('/api/admin/categories/' + editing.value.id, form)
    else await api.post('/api/admin/categories', form)
    editing.value = null; toast('Category saved'); load()
  } catch (e) { error.value = e.message }
}
async function remove(c) {
  if (!confirmAction(`Delete category "${c.name}"? Its ${c.count} products will become uncategorised.`)) return
  await api.del('/api/admin/categories/' + c.id); toast('Category deleted'); load()
}
</script>

<template>
  <div class="max-w-3xl space-y-4">
    <div class="flex items-center justify-between"><p class="text-sm text-slate-500">Group your products, e.g. PP, HDPE, PVC.</p>
      <button class="btn-primary" @click="open(null)"><Icon name="plus" :size="18" />Add category</button></div>
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>Order</th><th>Name</th><th>Products</th><th></th></tr></thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="c in list" :key="c.id">
            <td class="w-16 text-slate-400">{{ c.sortOrder }}</td>
            <td><div class="font-medium">{{ c.name }}</div><div v-if="c.description" class="text-xs text-slate-500">{{ c.description }}</div></td>
            <td class="tabular-nums">{{ c.count }}</td>
            <td class="whitespace-nowrap text-right">
              <button class="btn-ghost p-2" aria-label="Edit" @click="open(c)"><Icon name="edit" :size="18" /></button>
              <button class="btn-ghost p-2 text-red-600" aria-label="Delete" @click="remove(c)"><Icon name="trash" :size="18" /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <Modal v-if="editing" :title="editing.id ? 'Edit category' : 'Add category'" @close="editing = null">
      <form class="space-y-4" @submit.prevent="save">
        <div><label class="label">Name *</label><input v-model="form.name" class="input" required maxlength="100" /></div>
        <div><label class="label">Description</label><textarea v-model="form.description" class="input" rows="3" maxlength="1000" /></div>
        <div><label class="label">Display order</label><input v-model.number="form.sortOrder" type="number" class="input w-32" /></div>
        <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
        <div class="flex justify-end gap-2"><button type="button" class="btn-outline" @click="editing = null">Cancel</button><button class="btn-primary">Save</button></div>
      </form>
    </Modal>
  </div>
</template>
