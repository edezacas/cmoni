<template>
  <div>
    <!-- Cabecera -->
    <div class="flex items-center justify-between mb-6 flex-wrap gap-4">
      <h1 class="text-[1.55rem] font-bold tracking-tight">Bancos</h1>
      <button class="btn btn-primary" @click="openNew">+ Añadir banco</button>
    </div>

    <p v-if="banks.length === 0" class="py-10 px-6 text-center text-slate-500 text-sm">
      No hay bancos configurados. Añade el primero.
    </p>

    <div v-else class="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-4">
      <div
        v-for="bank in banks"
        :key="bank.id"
        class="bg-white rounded-xl shadow-sm flex items-center gap-4 p-[1.1rem_1.25rem] border border-slate-200 transition-shadow hover:shadow-md"
      >
        <div
          class="w-[42px] h-[42px] rounded-full flex items-center justify-center shrink-0
                 text-[0.8rem] font-black text-white tracking-tight"
          :style="{ background: bank.color }"
        >
          {{ bank.name.slice(0, 2).toUpperCase() }}
        </div>
        <div class="flex-1 min-w-0">
          <h3 class="text-[0.95rem] font-bold">{{ bank.name }}</h3>
          <p class="text-[0.78rem] text-slate-500 mt-0.5">
            {{ txByBank[bank.id] || 0 }} movimiento{{ txByBank[bank.id] !== 1 ? 's' : '' }}
          </p>
        </div>
        <div class="flex gap-1.5 shrink-0">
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
      <form class="flex flex-col gap-4" @submit.prevent="saveBank">
        <div class="flex flex-col gap-1.5">
          <label class="text-sm font-semibold text-slate-800">Nombre *</label>
          <input v-model="form.name" type="text" class="input" required placeholder="Ej: Santander, N26…">
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="text-sm font-semibold text-slate-800">Color identificativo</label>
          <div class="flex gap-3 items-center">
            <input v-model="form.color" type="color" class="input input-color">
            <small class="text-slate-500 text-xs">Se muestra junto al nombre en los movimientos</small>
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-2 border-t border-slate-200 mt-1">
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
    db.banks.getAll(),
    db.transactions.getAll(),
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
