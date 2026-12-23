<template>
  <div class="md:max-w-[720px]">
    <div class="flex items-center justify-between mb-5 flex-wrap gap-3">
      <h1 class="page-title">Categorías</h1>
      <button class="btn btn-secondary" @click="openNew"><AppIcon name="plus" :size="18" :stroke="2.2" />Añadir categoría</button>
    </div>

    <section v-for="(cats, type) in byType" :key="type" :aria-labelledby="`type-${type}`" class="mb-6">
      <h2 :id="`type-${type}`" class="flex items-baseline justify-between px-4 py-1.5 -mx-4 md:mx-0 md:rounded-lg bg-wash text-[13px]">
        <span class="font-bold">{{ TYPES[type].label }}</span>
        <span class="text-muted">{{ cats.length }} categoría{{ cats.length !== 1 ? 's' : '' }}</span>
      </h2>
      <p v-if="cats.length === 0" class="py-4 text-[15px] text-muted">Sin categorías de este tipo.</p>
      <ul v-else>
        <li v-for="cat in cats" :key="cat.id" class="flex items-center gap-2 min-h-[60px] border-b border-line last:border-b-0">
          <button class="flex-1 min-w-0 min-h-[60px] text-left" @click="openConcepts(cat)">
            <span class="block text-[16px] truncate">{{ cat.name }}</span>
            <span class="block text-[13px] text-muted">
              {{ conceptsByCat[cat.id]?.length || 0 }} concepto{{ (conceptsByCat[cat.id]?.length || 0) === 1 ? '' : 's' }}
              · {{ txByCat[cat.id] || 0 }} mov.
            </span>
          </button>
          <button class="btn btn-sm btn-ghost" :aria-label="`Editar ${cat.name}`" @click="openEdit(cat)">Editar</button>
        </li>
      </ul>
    </section>

    <!-- Modal categoría -->
    <AppModal v-if="showModal" :title="editingCat ? 'Editar categoría' : 'Nueva categoría'" @close="closeModal">
      <form class="flex flex-col gap-4" @submit.prevent="saveCategory">
        <label class="flex flex-col gap-1.5">
          <span class="label">Nombre</span>
          <input v-model="form.name" type="text" class="input" required placeholder="Ej: Alimentación, Seguros…" autofocus>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="label">Tipo</span>
          <select v-model="form.type" class="input" required>
            <option v-for="(v, k) in TYPES" :key="k" :value="k">{{ v.label }}</option>
          </select>
        </label>
        <div v-if="form.type === 'ingreso'">
          <label class="flex items-center justify-between gap-3 min-h-11 cursor-pointer">
            <span class="label">Se gasta el mes siguiente</span>
            <input v-model="form.spentNextMonth" type="checkbox" class="w-5 h-5 shrink-0 accent-ink"
                   aria-describedby="spent-next-month-help">
          </label>
          <p id="spent-next-month-help" class="text-[13px] text-muted">
            Lo que cobras un mes cuenta como disponible en el siguiente, como un sueldo.
          </p>
        </div>
        <div class="flex flex-col gap-2 pt-2">
          <button type="submit" class="btn btn-primary h-12">{{ editingCat ? 'Guardar cambios' : 'Añadir categoría' }}</button>
          <template v-if="editingCat">
            <button v-if="!txByCat[editingCat.id]" type="button" class="btn btn-ghost text-accent-ink" @click="deleteCategory(editingCat)">
              <AppIcon name="trash" :size="18" />Eliminar categoría
            </button>
            <p v-else class="text-[13px] text-muted text-center">
              No se puede eliminar: tiene {{ txByCat[editingCat.id] }} movimiento{{ txByCat[editingCat.id] === 1 ? '' : 's' }}.
            </p>
          </template>
        </div>
      </form>
    </AppModal>

    <!-- Modal conceptos -->
    <AppModal v-if="showConceptsModal" :title="conceptsCat?.name ?? 'Conceptos'" @close="closeConceptsModal">
      <div class="flex flex-col gap-4">
        <ul v-if="conceptsByCat[conceptsCat?.id]?.length" class="border-t border-line">
          <li v-for="co in conceptsByCat[conceptsCat?.id]" :key="co.id" class="flex items-center gap-2 min-h-[56px] border-b border-line">
            <template v-if="editingConceptId !== co.id">
              <span class="flex-1 min-w-0">
                <span class="block text-[15px] truncate">{{ co.name }}</span>
                <span class="block text-[13px] text-muted">{{ txByConceptId[co.id] || 0 }} mov.</span>
              </span>
              <button class="btn btn-sm btn-ghost" :aria-label="`Renombrar ${co.name}`" @click="startConceptEdit(co)">Renombrar</button>
              <button v-if="!txByConceptId[co.id]" class="btn btn-sm btn-ghost btn-icon text-accent-ink"
                      :aria-label="`Eliminar ${co.name}`" @click="deleteConcept(co)">
                <AppIcon name="trash" :size="18" />
              </button>
            </template>
            <form v-else class="flex flex-1 items-center gap-2 py-1.5" @submit.prevent="saveConceptEdit(co)">
              <label class="flex-1"><span class="sr-only">Nombre del concepto</span>
                <input v-model="editingConceptName" type="text" class="input" autofocus @keydown.escape.stop="cancelConceptEdit">
              </label>
              <button class="btn btn-sm btn-primary">Guardar</button>
              <button type="button" class="btn btn-sm btn-ghost" @click="cancelConceptEdit">Cancelar</button>
            </form>
          </li>
        </ul>
        <p v-else class="text-[15px] text-muted">Sin conceptos todavía. Añade los que uses al apuntar, como «Mercadona» o «Gasolina».</p>

        <form class="flex gap-2" @submit.prevent="addConcept">
          <label class="flex-1"><span class="sr-only">Nuevo concepto</span>
            <input v-model="newConceptName" type="text" class="input" placeholder="Nuevo concepto" required>
          </label>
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
import AppIcon      from '../components/AppIcon.vue'
import { useConfirm } from '../composables/useConfirm.js'

const toast = useToast()
const { confirm } = useConfirm()

const categories   = ref([])
const transactions = ref([])
const concepts     = ref([])
const showModal    = ref(false)
const editingCat   = ref(null)

const form = ref({ name: '', type: 'gasto', spentNextMonth: false })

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
  form.value = { name: '', type: 'gasto', spentNextMonth: false }
  showModal.value = true
}

function openEdit(cat) {
  editingCat.value = cat
  form.value = { name: cat.name, type: cat.type, spentNextMonth: !!cat.spent_next_month }
  showModal.value = true
}

function closeModal() {
  showModal.value = false
  editingCat.value = null
}

async function saveCategory() {
  const { type, spentNextMonth } = form.value
  const data = { name: form.value.name.trim(), type, spent_next_month: type === 'ingreso' && spentNextMonth ? 1 : 0 }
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
  closeModal()
  if (!await confirm({ title: 'Eliminar categoría', message: `Se eliminará «${cat.name}» y sus conceptos.`, action: 'Eliminar', danger: true })) return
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
  if (!await confirm({ title: 'Eliminar concepto', message: `Se eliminará «${co.name}».`, action: 'Eliminar', danger: true })) return
  await db.concepts.delete(co.id)
  await loadData()
  toast.success('Concepto eliminado')
}
</script>
