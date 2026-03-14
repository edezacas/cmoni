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
            <button
              class="btn btn-sm btn-secondary"
              title="Gestionar conceptos"
              @click="openConcepts(cat)"
            >Conceptos ({{ conceptsByCat[cat.id]?.length || 0 }})</button>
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

    <!-- Modal categoría -->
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

    <!-- Modal conceptos -->
    <AppModal
      v-if="showConceptsModal"
      :title="`Conceptos — ${conceptsCat?.name}`"
      @close="closeConceptsModal"
    >
      <div class="flex flex-col gap-4">
        <!-- Lista de conceptos existentes -->
        <div v-if="conceptsByCat[conceptsCat?.id]?.length" class="flex flex-col gap-1">
          <div
            v-for="co in conceptsByCat[conceptsCat?.id]"
            :key="co.id"
            class="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
          >
            <span v-if="editingConceptId !== co.id" class="flex-1 text-sm">{{ co.name }}</span>
            <input
              v-else
              v-model="editingConceptName"
              type="text"
              class="input flex-1 text-sm py-1"
              @keydown.enter.prevent="saveConceptEdit(co)"
              @keydown.escape="cancelConceptEdit"
            >
            <span class="text-[0.72rem] text-slate-400 shrink-0">
              {{ txByConceptId[co.id] || 0 }} mov.
            </span>
            <div class="flex gap-1 shrink-0">
              <template v-if="editingConceptId !== co.id">
                <button class="btn btn-sm btn-secondary" @click="startConceptEdit(co)">✏️</button>
                <button
                  class="btn btn-sm btn-danger"
                  :disabled="!!txByConceptId[co.id]"
                  :title="txByConceptId[co.id] ? 'Tiene movimientos asociados' : 'Eliminar'"
                  @click="deleteConcept(co)"
                >🗑️</button>
              </template>
              <template v-else>
                <button class="btn btn-sm btn-primary" @click="saveConceptEdit(co)">✓</button>
                <button class="btn btn-sm btn-secondary" @click="cancelConceptEdit">✕</button>
              </template>
            </div>
          </div>
        </div>
        <p v-else class="text-sm text-slate-500 text-center py-2">Sin conceptos todavía.</p>

        <!-- Formulario añadir nuevo concepto -->
        <form class="flex gap-2 pt-2 border-t border-slate-200" @submit.prevent="addConcept">
          <input
            v-model="newConceptName"
            type="text"
            class="input flex-1"
            placeholder="Nuevo concepto…"
            required
          >
          <button type="submit" class="btn btn-primary shrink-0">Añadir</button>
        </form>
      </div>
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
const concepts     = ref([])
const showModal    = ref(false)
const editingCat   = ref(null)

const form = ref({ name: '', type: 'gasto' })

// Concepts modal state
const showConceptsModal  = ref(false)
const conceptsCat        = ref(null)
const newConceptName     = ref('')
const editingConceptId   = ref(null)
const editingConceptName = ref('')

const txByCat = computed(() => {
  const acc = {}
  transactions.value.forEach((tx) => {
    if (tx.categoryId) acc[tx.categoryId] = (acc[tx.categoryId] || 0) + 1
  })
  return acc
})

const txByConceptId = computed(() => {
  const acc = {}
  transactions.value.forEach((tx) => {
    if (tx.conceptId) acc[tx.conceptId] = (acc[tx.conceptId] || 0) + 1
  })
  return acc
})

const byType = computed(() => {
  const groups = Object.fromEntries(Object.keys(TYPES).map((t) => [t, []]))
  categories.value.forEach((c) => { if (groups[c.type]) groups[c.type].push(c) })
  return groups
})

const conceptsByCat = computed(() => {
  const acc = {}
  concepts.value.forEach((co) => {
    if (!acc[co.category_id]) acc[co.category_id] = []
    acc[co.category_id].push(co)
  })
  return acc
})

async function loadData() {
  ;[categories.value, transactions.value, concepts.value] = await Promise.all([
    db.categories.getAll(),
    db.transactions.getAll(),
    db.concepts.getAll(),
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

// ── Concepts modal ────────────────────────────────────────────

function openConcepts(cat) {
  conceptsCat.value       = cat
  newConceptName.value    = ''
  editingConceptId.value  = null
  editingConceptName.value = ''
  showConceptsModal.value = true
}

function closeConceptsModal() {
  showConceptsModal.value = false
  conceptsCat.value = null
}

async function addConcept() {
  const name = newConceptName.value.trim()
  if (!name) return
  await db.concepts.add({ category_id: conceptsCat.value.id, name })
  newConceptName.value = ''
  await loadData()
  toast.success('Concepto añadido')
}

function startConceptEdit(co) {
  editingConceptId.value   = co.id
  editingConceptName.value = co.name
}

function cancelConceptEdit() {
  editingConceptId.value   = null
  editingConceptName.value = ''
}

async function saveConceptEdit(co) {
  const name = editingConceptName.value.trim()
  if (!name) return
  await db.concepts.update(co.id, { name })
  cancelConceptEdit()
  await loadData()
  toast.success('Concepto actualizado')
}

async function deleteConcept(co) {
  if (txByConceptId.value[co.id]) {
    toast.error('No puedes eliminar un concepto con movimientos asociados.')
    return
  }
  if (!confirm('¿Eliminar este concepto?')) return
  await db.concepts.delete(co.id)
  await loadData()
  toast.success('Concepto eliminado')
}
</script>
