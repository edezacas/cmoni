<template>
  <div>
    <div class="page-header">
      <h1>Bancos</h1>
      <button class="btn btn-primary" @click="openNew">+ Añadir banco</button>
    </div>

    <p v-if="banks.length === 0" class="empty-msg">No hay bancos configurados. Añade el primero.</p>

    <div v-else class="card-grid">
      <div v-for="bank in banks" :key="bank.id" class="bank-card">
        <div class="bank-avatar" :style="{ background: bank.color }">
          {{ bank.name.slice(0, 2).toUpperCase() }}
        </div>
        <div class="bank-card-body">
          <h3>{{ bank.name }}</h3>
          <p>{{ txByBank[bank.id] || 0 }} movimiento{{ txByBank[bank.id] !== 1 ? 's' : '' }}</p>
        </div>
        <div class="bank-card-actions">
          <button class="btn btn-sm btn-secondary" title="Editar"   @click="openEdit(bank)">✏️</button>
          <button
            class="btn btn-sm btn-danger"
            title="Eliminar"
            :disabled="!!txByBank[bank.id]"
            @click="deleteBank(bank)"
          >🗑️</button>
        </div>
      </div>
    </div>

    <!-- Modal -->
    <AppModal
      v-if="showModal"
      :title="editingBank ? 'Editar banco' : 'Nuevo banco'"
      @close="closeModal"
    >
      <form class="form" @submit.prevent="saveBank">
        <div class="form-group">
          <label>Nombre *</label>
          <input v-model="form.name" type="text" class="input" required placeholder="Ej: Santander, N26…">
        </div>
        <div class="form-group">
          <label>Color identificativo</label>
          <div style="display:flex;gap:.75rem;align-items:center">
            <input v-model="form.color" type="color" class="input input-color">
            <small class="text-muted">Se muestra junto al nombre en los movimientos</small>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" @click="closeModal">Cancelar</button>
          <button type="submit" class="btn btn-primary">
            {{ editingBank ? 'Guardar cambios' : 'Añadir banco' }}
          </button>
        </div>
      </form>
    </AppModal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { db }       from '../db.js'
import { useToast } from '../composables/useToast.js'
import AppModal     from '../components/AppModal.vue'

const toast = useToast()

const banks        = ref([])
const transactions = ref([])
const showModal    = ref(false)
const editingBank  = ref(null)

const form = ref({ name: '', color: '#6366f1' })

const txByBank = computed(() => {
  const acc = {}
  transactions.value.forEach((tx) => {
    if (tx.bankId) acc[tx.bankId] = (acc[tx.bankId] || 0) + 1
  })
  return acc
})

async function loadData() {
  ;[banks.value, transactions.value] = await Promise.all([
    db.banks.toArray(),
    db.transactions.toArray(),
  ])
}

onMounted(loadData)

function openNew() {
  editingBank.value = null
  form.value = { name: '', color: '#6366f1' }
  showModal.value = true
}

function openEdit(bank) {
  editingBank.value = bank
  form.value = { name: bank.name, color: bank.color }
  showModal.value = true
}

function closeModal() {
  showModal.value  = false
  editingBank.value = null
}

async function saveBank() {
  const data = { name: form.value.name.trim(), color: form.value.color }
  if (!data.name) { toast.error('El nombre es obligatorio.'); return }

  if (editingBank.value) {
    await db.banks.update(editingBank.value.id, data)
    toast.success('Banco actualizado')
  } else {
    await db.banks.add(data)
    toast.success('Banco añadido')
  }
  closeModal()
  await loadData()
}

async function deleteBank(bank) {
  if (txByBank.value[bank.id]) {
    toast.error('No puedes eliminar un banco con movimientos asociados.')
    return
  }
  if (!confirm('¿Eliminar este banco?')) return
  await db.banks.delete(bank.id)
  toast.success('Banco eliminado')
  await loadData()
}
</script>
