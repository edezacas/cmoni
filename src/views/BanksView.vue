<template>
  <div>
    <!-- Cabecera -->
    <div class="flex items-center justify-between mb-5 flex-wrap gap-3">
      <h1 class="page-title">Bancos</h1>
      <button class="btn btn-secondary" @click="openNew"><AppIcon name="plus" :size="18" :stroke="2.2" />Añadir banco</button>
    </div>

    <p v-if="banks.length === 0" class="rounded-2xl bg-wash px-4 py-6 text-center text-[15px]">
      No hay bancos configurados. Añade el primero.
    </p>

    <ul v-else class="md:max-w-[720px] border-t border-line">
      <li
        v-for="bank in banks"
        :key="bank.id"
        class="flex items-center gap-3 min-h-[64px] py-2 border-b border-line"
      >
        <div
          class="w-10 h-10 rounded-full flex items-center justify-center shrink-0
                 text-[13px] font-bold text-white"
          :style="{ background: bank.color }"
        >
          {{ bank.name.slice(0, 2).toUpperCase() }}
        </div>
        <div class="flex-1 min-w-0">
          <h2 class="text-[16px] font-bold">{{ bank.name }}</h2>
          <p class="text-[13px] text-muted">
            {{ txByBank[bank.id] || 0 }} movimiento{{ txByBank[bank.id] !== 1 ? 's' : '' }}
          </p>
        </div>
        <button class="btn btn-sm btn-ghost" :aria-label="`Editar ${bank.name}`" @click="openEdit(bank)">Editar</button>
      </li>
    </ul>

    <!-- Modal -->
    <AppModal
      v-if="showModal"
      :title="editingBank ? 'Editar banco' : 'Nuevo banco'"
      @close="closeModal"
    >
      <form class="flex flex-col gap-4" @submit.prevent="saveBank">
        <label class="flex flex-col gap-1.5">
          <span class="label">Nombre</span>
          <input v-model="form.name" type="text" class="input" required placeholder="Ej: Santander, N26…" autofocus>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="label">Color</span>
          <span class="flex gap-3 items-center">
            <input v-model="form.color" type="color" class="input input-color">
            <span class="text-[13px] text-muted">Se ve junto al nombre en los movimientos</span>
          </span>
        </label>
        <div class="flex flex-col gap-2 pt-2">
          <button type="submit" class="btn btn-primary h-12">
            {{ editingBank ? 'Guardar cambios' : 'Añadir banco' }}
          </button>
          <template v-if="editingBank">
            <button v-if="!txByBank[editingBank.id]" type="button" class="btn btn-ghost text-accent-ink" @click="deleteBank(editingBank)">
              <AppIcon name="trash" :size="18" />Eliminar banco
            </button>
            <p v-else class="text-[13px] text-muted text-center">
              No se puede eliminar: tiene {{ txByBank[editingBank.id] }} movimiento{{ txByBank[editingBank.id] === 1 ? '' : 's' }}.
            </p>
          </template>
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
import AppIcon      from '../components/AppIcon.vue'
import { useConfirm } from '../composables/useConfirm.js'

const toast = useToast()
const { confirm } = useConfirm()

const banks        = ref([])
const transactions = ref([])
const showModal    = ref(false)
const editingBank  = ref(null)

const form = ref({ name: '', color: '#2E5AA8' })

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
  form.value = { name: '', color: '#2E5AA8' }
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
  closeModal()
  if (!await confirm({ title: 'Eliminar banco', message: `Se eliminará «${bank.name}».`, action: 'Eliminar', danger: true })) return
  await db.banks.delete(bank.id)
  toast.success('Banco eliminado')
  await loadData()
}
</script>
