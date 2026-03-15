<template>
  <div>
    <!-- Cabecera -->
    <div class="flex items-center justify-between mb-6 flex-wrap gap-4">
      <h1 class="text-[1.55rem] font-bold tracking-tight">Movimientos</h1>
      <button class="btn btn-primary" @click="openNew">+ Añadir</button>
    </div>

    <!-- Filtros -->
    <div class="bg-white rounded-xl shadow-sm overflow-hidden px-5 py-4 mb-4">
      <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-[2fr_repeat(5,1fr)] gap-3 items-end">
        <input v-model="filters.text" type="search" placeholder="Buscar por concepto…" class="input">
        <select v-model="filters.month" class="input">
          <option :value="0">Todos los meses</option>
          <option v-for="(name, i) in MONTHS" :key="i" :value="i + 1">{{ name }}</option>
        </select>
        <select v-model="filters.year" class="input">
          <option :value="0">Todos los años</option>
          <option v-for="y in availableYears" :key="y" :value="y">{{ y }}</option>
        </select>
        <select v-model="filters.type" class="input">
          <option value="">Todos los tipos</option>
          <option v-for="(v, k) in TYPES" :key="k" :value="k">{{ v.label }}</option>
        </select>
        <select v-model="filters.categoryId" class="input">
          <option value="">Todas las categorías</option>
          <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
        <select v-model="filters.bankId" class="input">
          <option value="">Todos los bancos</option>
          <option v-for="b in banks" :key="b.id" :value="b.id">{{ b.name }}</option>
        </select>
        <select v-model="filters.periodicity" class="input">
          <option value="">Todas las periodicidades</option>
          <option v-for="(v, k) in PERIODICITIES" :key="k" :value="k">{{ v }}</option>
        </select>
      </div>
    </div>

    <!-- Tabla -->
    <div class="bg-white rounded-xl shadow-sm overflow-hidden">
      <div class="flex items-center justify-between px-5 py-3 border-b border-slate-200 font-semibold text-sm bg-slate-50">
        <span>{{ filteredTx.length }} movimiento{{ filteredTx.length !== 1 ? 's' : '' }}</span>
      </div>
      <p v-if="filteredTx.length === 0" class="py-10 px-6 text-center text-slate-500 text-sm">
        No hay movimientos con los filtros seleccionados.
      </p>
      <template v-else>
        <!-- Mobile cards -->
        <div class="md:hidden divide-y divide-slate-100">
          <div v-for="tx in filteredTx" :key="tx.id" class="flex items-start gap-3 px-4 py-3 hover:bg-slate-50">
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 mb-0.5">
                <span class="badge" :style="{ background: TYPES[tx.type]?.color }">{{ TYPES[tx.type]?.label || tx.type }}</span>
                <span class="text-[0.72rem] text-slate-400">{{ fmt.date(tx.date) }}</span>
              </div>
              <div class="text-sm font-medium text-slate-800 truncate">{{ conceptsMap[tx.conceptId] ?? '—' }}</div>
              <div class="flex flex-wrap items-center gap-x-1.5 mt-0.5 text-[0.72rem] text-slate-400">
                <span>{{ catsMap[tx.categoryId]?.name ?? '—' }}</span>
                <template v-if="banksMap[tx.bankId]">
                  <span>·</span>
                  <span class="inline-flex items-center gap-1">
                    <span class="inline-block w-1.5 h-1.5 rounded-full" :style="{ background: banksMap[tx.bankId].color }"></span>
                    {{ banksMap[tx.bankId].name }}
                  </span>
                </template>
                <span>·</span>
                <span>{{ PERIODICITIES[tx.periodicity] }}{{ tx.periodicityMultiplier > 1 ? ` x${tx.periodicityMultiplier}` : '' }}{{ tx.repeatsAnnually ? ' ↺' : '' }}</span>
              </div>
            </div>
            <div class="flex-shrink-0 text-right">
              <div class="font-bold text-sm mb-1.5" :class="tx.type === 'ingreso' ? 'text-emerald-500' : 'text-red-500'">
                {{ fmt.currency(tx.amount) }}
              </div>
              <div class="flex gap-1 justify-end">
                <button class="btn btn-sm btn-secondary" title="Editar" @click="openEdit(tx)">✏️</button>
                <button class="btn btn-sm btn-danger" title="Eliminar" @click="deleteTx(tx)">🗑️</button>
              </div>
            </div>
          </div>
        </div>
        <!-- Desktop table -->
        <div class="hidden md:block overflow-x-auto">
          <table class="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th
                  class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap cursor-pointer select-none hover:text-indigo-500"
                  @click="toggleSort('date')"
                >Fecha{{ sortIndicator('date') }}</th>
                <th class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap">Tipo</th>
                <th class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap">Categoría</th>
                <th
                  class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap cursor-pointer select-none hover:text-indigo-500"
                  @click="toggleSort('concept')"
                >Concepto{{ sortIndicator('concept') }}</th>
                <th
                  class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap cursor-pointer select-none hover:text-indigo-500"
                  @click="toggleSort('amount')"
                >Importe{{ sortIndicator('amount') }}</th>
                <th class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap">Periodicidad</th>
                <th class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap">Banco</th>
                <th class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="tx in filteredTx" :key="tx.id" class="hover:bg-slate-50">
                <td class="px-4 py-3 border-b border-slate-200 align-middle">{{ fmt.date(tx.date) }}</td>
                <td class="px-4 py-3 border-b border-slate-200 align-middle">
                  <span class="badge" :style="{ background: TYPES[tx.type]?.color }">
                    {{ TYPES[tx.type]?.label || tx.type }}
                  </span>
                </td>
                <td class="px-4 py-3 border-b border-slate-200 align-middle">{{ catsMap[tx.categoryId]?.name || '—' }}</td>
                <td class="px-4 py-3 border-b border-slate-200 align-middle">{{ conceptsMap[tx.conceptId] ?? '—' }}</td>
                <td
                  class="px-4 py-3 border-b border-slate-200 align-middle font-bold"
                  :class="tx.type === 'ingreso' ? 'text-emerald-500' : 'text-red-500'"
                >{{ fmt.currency(tx.amount) }}</td>
                <td class="px-4 py-3 border-b border-slate-200 align-middle">
                  <span class="tag">
                    {{ PERIODICITIES[tx.periodicity] }}{{ tx.periodicityMultiplier > 1 ? ` x${tx.periodicityMultiplier}` : '' }}
                  </span>
                  <span v-if="tx.repeatsAnnually" class="tag ml-1" title="Se repite cada año">↺</span>
                </td>
                <td class="px-4 py-3 border-b border-slate-200 align-middle">
                  <template v-if="banksMap[tx.bankId]">
                    <span
                      class="inline-block w-2 h-2 rounded-full align-middle mr-1"
                      :style="{ background: banksMap[tx.bankId].color }"
                    ></span>
                    {{ banksMap[tx.bankId].name }}
                  </template>
                  <template v-else>—</template>
                </td>
                <td class="px-4 py-3 border-b border-slate-200 align-middle">
                  <div class="flex gap-1.5">
                    <button class="btn btn-sm btn-secondary" title="Editar" @click="openEdit(tx)">✏️</button>
                    <button class="btn btn-sm btn-danger"    title="Eliminar" @click="deleteTx(tx)">🗑️</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>

    <!-- Modal añadir / editar -->
    <AppModal
      v-if="showModal"
      :title="editingTx ? 'Editar movimiento' : 'Nuevo movimiento'"
      @close="closeModal"
    >
      <TransactionForm
        :tx="editingTx"
        :banks="banks"
        :categories="categories"
        :concepts="concepts"
        :show-split-buttons="!!(editingTx && editingTx.periodicity !== 'unico')"
        @submit="saveTx"
        @cancel="closeModal"
      />
    </AppModal>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute }        from 'vue-router'
import { db }                       from '../db.js'
import { TYPES, PERIODICITIES, MONTHS } from '../constants.js'
import { fmt }                      from '../utils.js'
import { expandTransactions }       from '../recurrence.js'
import { useToast }        from '../composables/useToast.js'
import AppModal            from '../components/AppModal.vue'
import TransactionForm     from '../components/TransactionForm.vue'

const toast = useToast()
const route = useRoute()

const transactions = ref([])
const banks        = ref([])
const categories   = ref([])
const concepts     = ref([])
const showModal    = ref(false)
const editingTx    = ref(null)

const sortField = ref('date')
const sortDir   = ref(-1)

const now = new Date()
const filters = reactive({
  text: '', type: '', categoryId: '', bankId: '', periodicity: '',
  month: route.query.month ? Number(route.query.month) : now.getMonth() + 1,
  year:  route.query.year  ? Number(route.query.year)  : now.getFullYear(),
})

const banksMap    = computed(() => Object.fromEntries(banks.value.map((b) => [b.id, b])))
const conceptsMap = computed(() => Object.fromEntries(concepts.value.map((co) => [co.id, co.name])))

const availableYears = computed(() => {
  const end = now.getFullYear() + 5
  return Array.from({ length: end - 2026 + 1 }, (_, i) => 2026 + i)
})
const catsMap  = computed(() => Object.fromEntries(categories.value.map((c) => [c.id, c])))

const expandedTx = computed(() =>
  expandTransactions(transactions.value, filters.year, filters.month)
)

const filteredTx = computed(() =>
  expandedTx.value
    .filter((tx) => {
      if (filters.type        && tx.type        !== filters.type)               return false
      if (filters.categoryId  && tx.categoryId  !== Number(filters.categoryId)) return false
      if (filters.bankId      && tx.bankId      !== Number(filters.bankId))     return false
      if (filters.periodicity && tx.periodicity !== filters.periodicity)        return false
      if (filters.text) {
        const conceptName = conceptsMap.value[tx.conceptId] ?? ''
        if (!conceptName.toLowerCase().includes(filters.text.toLowerCase())) return false
      }
      return true
    })
    .sort((a, b) => {
      let va = a[sortField.value]
      let vb = b[sortField.value]
      if (sortField.value === 'date')    { va = new Date(va); vb = new Date(vb) }
      if (sortField.value === 'amount')  { va = Number(va);   vb = Number(vb)   }
      if (sortField.value === 'concept') { va = conceptsMap.value[a.conceptId] ?? ''; vb = conceptsMap.value[b.conceptId] ?? '' }
      if (va < vb) return -sortDir.value
      if (va > vb) return sortDir.value
      return 0
    })
)

async function loadData() {
  ;[transactions.value, banks.value, categories.value, concepts.value] = await Promise.all([
    db.transactions.getAll(),
    db.banks.getAll(),
    db.categories.getAll(),
    db.concepts.getAll(),
  ])
}

onMounted(loadData)

function openNew()    { editingTx.value = null; showModal.value = true }
function openEdit(tx) {
  // Always edit the original record, even when tx is a virtual occurrence
  const original = transactions.value.find((t) => t.id === tx.id) ?? tx
  editingTx.value = { ...original }
  showModal.value = true
}
function closeModal() { showModal.value = false; editingTx.value = null }

function dayBefore(isoDate) {
  const d = new Date(isoDate + 'T00:00:00')
  d.setDate(d.getDate() - 1)
  return d.toISOString().slice(0, 10)
}

async function saveTx({ data, scope, startDate }) {
  if (editingTx.value) {
    if (scope === 'future' && startDate) {
      // Split: close the original at the day before the new start
      await db.transactions.update(editingTx.value.id, {
        ...editingTx.value,
        endDate: dayBefore(startDate),
      })
      // Create new record from the chosen start date onward
      await db.transactions.add({
        ...data,
        date:    startDate,
        endDate: editingTx.value.endDate ?? null,
      })
    } else {
      await db.transactions.update(editingTx.value.id, data)
    }
    toast.success('Movimiento actualizado')
  } else {
    await db.transactions.add(data)
    toast.success('Movimiento añadido')
  }
  closeModal()
  await loadData()
}

async function deleteTx(tx) {
  if (!confirm('¿Eliminar este movimiento?')) return
  await db.transactions.delete(tx.id)
  transactions.value = transactions.value.filter((t) => t.id !== tx.id)
  toast.success('Movimiento eliminado')
}

function toggleSort(field) {
  if (sortField.value === field) sortDir.value *= -1
  else { sortField.value = field; sortDir.value = -1 }
}

function sortIndicator(field) {
  if (sortField.value !== field) return ''
  return sortDir.value > 0 ? ' ↑' : ' ↓'
}
</script>
