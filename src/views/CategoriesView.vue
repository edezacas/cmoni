<template>
  <div>
    <!-- Cabecera -->
    <div class="flex items-center justify-between mb-6 flex-wrap gap-4">
      <h1 class="text-[1.55rem] font-bold tracking-tight">Categorías</h1>
      <button class="btn btn-primary" @click="openNew">+ Añadir categoría</button>
    </div>

    <div v-for="(cats, type) in byType" :key="type" class="bg-white rounded-xl shadow-sm overflow-hidden mb-4">
      <div class="flex items-center justify-between px-5 py-3 border-b border-slate-200 font-semibold text-sm bg-slate-50">
        <span class="badge" :style="{ background: TYPES[type].color }">{{ TYPES[type].label }}</span>
        <span class="text-slate-500 text-[0.8rem]">
          {{ cats.length }} categoría{{ cats.length !== 1 ? 's' : '' }}
        </span>
      </div>
      <p v-if="cats.length === 0" class="py-10 px-6 text-center text-slate-500 text-sm">Sin categorías de este tipo.</p>
      <div v-else class="py-1">
        <div
          v-for="cat in cats"
          :key="cat.id"
          class="flex items-center gap-3 px-5 py-[0.65rem] border-b border-slate-200 last:border-b-0"
        >
          <span class="flex-1 text-[0.9rem] font-medium">{{ cat.name }}</span>
          <span class="text-[0.78rem] text-slate-500 shrink-0">{{ txByCat[cat.id] || 0 }} mov.</span>
          <div class="flex gap-1.5 shrink-0">
            <button class="btn btn-sm btn-secondary" title="Editar"   @click="openEdit(cat)">✏️</button>
            <button
              class="btn btn-sm btn-danger"
              title="Eliminar"
              :disabled="!!txByCat[cat.id]"
              @click="deleteCategory(cat)"
            >🗑️</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal -->
    <AppModal
      v-if="showModal"
      :title="editingCat ? 'Editar categoría' : 'Nueva categoría'"
      @close="closeModal"
    >
      <form class="flex flex-col gap-4" @submit.prevent="saveCategory">
        <div class="flex flex-col gap-1.5">
          <label class="text-sm font-semibold text-slate-800">Nombre *</label>
          <input v-model="form.name" type="text" class="input" required placeholder="Ej: Alimentación, Seguros…">
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="text-sm font-semibold text-slate-800">Tipo *</label>
          <select v-model="form.type" class="input" required>
            <option v-for="(v, k) in TYPES" :key="k" :value="k">{{ v.label }}</option>
          </select>
        </div>
        <div class="flex justify-end gap-2 pt-2 border-t border-slate-200 mt-1">
          <button type="button" class="btn btn-secondary" @click="closeModal">Cancelar</button>
          <button type="submit" class="btn btn-primary">
            {{ editingCat ? 'Guardar cambios' : 'Añadir categoría' }}
          </button>
        </div>
      </form>
    </AppModal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { db }       from '../db.js'
import { TYPES }    from '../constants.js'
import { useToast } from '../composables/useToast.js'
import AppModal     from '../components/AppModal.vue'

const toast = useToast()

const categories   = ref([])
const transactions = ref([])
const showModal    = ref(false)
const editingCat   = ref(null)

const form = ref({ name: '', type: 'gasto' })

const txByCat = computed(() => {
  const acc = {}
  transactions.value.forEach((tx) => {
    if (tx.categoryId) acc[tx.categoryId] = (acc[tx.categoryId] || 0) + 1
  })
  return acc
})

const byType = computed(() => {
  const groups = Object.fromEntries(Object.keys(TYPES).map((t) => [t, []]))
  categories.value.forEach((c) => { if (groups[c.type]) groups[c.type].push(c) })
  return groups
})

async function loadData() {
  ;[categories.value, transactions.value] = await Promise.all([
    db.categories.getAll(),
    db.transactions.getAll(),
  ])
}

onMounted(loadData)

function openNew() {
  editingCat.value = null
  form.value = { name: '', type: 'gasto' }
  showModal.value = true
}

function openEdit(cat) {
  editingCat.value = cat
  form.value = { name: cat.name, type: cat.type }
  showModal.value = true
}

function closeModal() {
  showModal.value = false
  editingCat.value = null
}

async function saveCategory() {
  const data = { name: form.value.name.trim(), type: form.value.type }
  if (!data.name) { toast.error('El nombre es obligatorio.'); return }

  if (editingCat.value) {
    await db.categories.update(editingCat.value.id, data)
    toast.success('Categoría actualizada')
  } else {
    await db.categories.add(data)
    toast.success('Categoría añadida')
  }
  closeModal()
  await loadData()
}

async function deleteCategory(cat) {
  if (txByCat.value[cat.id]) {
    toast.error('No puedes eliminar una categoría con movimientos asociados.')
    return
  }
  if (!confirm('¿Eliminar esta categoría?')) return
  await db.categories.delete(cat.id)
  toast.success('Categoría eliminada')
  await loadData()
}
</script>
