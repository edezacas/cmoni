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
      :title="editing ? 'Editar movimiento' : 'Nuevo movimiento'"
      @close="closeModal"
    >
      <TransactionForm
        :tx="editing?.formTx ?? null"
        :banks="banks"
        :categories="categories"
        :concepts="concepts"
        @submit="saveTx"
        @cancel="closeModal"
      />
    </AppModal>

    <!-- Qué ocurrencias de un recurrente cambiar o eliminar -->
    <AppModal
      v-if="choosing"
      :title="choosing.action === 'edit' ? 'Editar movimiento recurrente' : 'Eliminar movimiento recurrente'"
      @close="choosing = null"
    >
      <p class="text-sm text-slate-600 mb-4">
        «{{ txName(choosing.tx) }}» se repite {{ seriesLabel(choosing.tx) }}.
        ¿Qué quieres {{ choosing.action === 'edit' ? 'cambiar' : 'eliminar' }}?
      </p>
      <div class="flex flex-col gap-2">
        <button class="btn btn-secondary" @click="chooseScope('one')">
          Solo la del {{ fmt.date(choosing.date) }}
        </button>
        <button
          v-if="!choosing.tx.repeatsAnnually"
          class="btn btn-secondary"
          @click="chooseScope('future')"
        >
          La del {{ fmt.date(choosing.date) }} y las siguientes
        </button>
        <button
          class="btn"
          :class="choosing.action === 'edit' ? 'btn-secondary' : 'btn-danger'"
          @click="chooseScope('all')"
        >
          Toda la serie ({{ seriesRange(choosing.tx) }})
        </button>
      </div>
      <div class="flex justify-end pt-4 mt-4 border-t border-slate-200">
        <button class="btn btn-secondary" @click="choosing = null">Cancelar</button>
      </div>
    </AppModal>

    <!-- Confirmar la eliminación de un movimiento único o de una serie entera -->
    <AppModal v-if="confirmingDelete" title="Eliminar movimiento" @close="confirmingDelete = null">
      <p class="text-sm text-slate-600">
        <template v-if="confirmingDelete.periodicity === 'unico'">
          Se eliminará «{{ txName(confirmingDelete) }}» del {{ fmt.date(confirmingDelete.date) }}.
        </template>
        <template v-else>
          Se eliminará toda la serie «{{ txName(confirmingDelete) }}» ({{ seriesRange(confirmingDelete) }}).
        </template>
        No se puede deshacer.
      </p>
      <div class="flex justify-end gap-2 pt-4 mt-4 border-t border-slate-200">
        <button class="btn btn-secondary" @click="confirmingDelete = null">Cancelar</button>
        <button class="btn btn-danger" @click="deleteSeries(confirmingDelete)">Eliminar</button>
      </div>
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
// { scope: 'one' | 'future' | 'all', id, date, formTx } while editing; null for a new one
const editing          = ref(null)
const choosing         = ref(null) // { action: 'edit' | 'delete', tx, date }
const confirmingDelete = ref(null)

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

const EVERY = {
  diario:  ['cada día',    'días'],
  semanal: ['cada semana', 'semanas'],
  mensual: ['cada mes',    'meses'],
  anual:   ['cada año',    'años'],
}

const txName = (tx) =>
  conceptsMap.value[tx.conceptId] ?? tx.concept ?? catsMap.value[tx.categoryId]?.name ?? TYPES[tx.type]?.label

function seriesLabel(tx) {
  const [one, many] = EVERY[tx.periodicity] ?? ['', '']
  return tx.periodicityMultiplier > 1 ? `cada ${tx.periodicityMultiplier} ${many}` : one
}

function seriesRange(tx) {
  if (!tx.endDate) return `desde el ${fmt.date(tx.date)}, sin fecha de fin`
  const range = `del ${fmt.date(tx.date)} al ${fmt.date(tx.endDate)}`
  return tx.repeatsAnnually ? `${range}, todos los años` : range
}

// The occurrences in the list are virtual copies; changes go to the record they came from.
const originalOf = (occ) => transactions.value.find((t) => t.id === occ.id) ?? occ
// Without a year filter the list shows the records themselves, not dated occurrences.
const isOccurrence = (tx) => tx.periodicity !== 'unico' && filters.year !== 0

function openNew() { editing.value = null; showModal.value = true }

function openEdit(occ) {
  const tx = originalOf(occ)
  if (isOccurrence(tx)) choosing.value = { action: 'edit', tx, date: occ.date }
  else startEdit('all', tx, occ.date)
}

function deleteTx(occ) {
  const tx = originalOf(occ)
  if (isOccurrence(tx)) choosing.value = { action: 'delete', tx, date: occ.date }
  else confirmingDelete.value = tx
}

function chooseScope(scope) {
  const { action, tx, date } = choosing.value
  choosing.value = null
  if (action === 'edit') startEdit(scope, tx, date)
  else if (scope === 'one') run(() => db.transactions.skipOccurrence(tx.id, date), 'Ocurrencia eliminada')
  else if (scope === 'future') run(() => db.transactions.endBefore(tx.id, date), 'Serie terminada')
  else deleteSeries(tx)
}

function startEdit(scope, tx, date) {
  const formTx = scope === 'one'
    ? { ...tx, periodicity: 'unico', periodicityMultiplier: 1, date, endDate: null, repeatsAnnually: false }
    : scope === 'future' ? { ...tx, date } : { ...tx }
  editing.value = { scope, id: tx.id, date, formTx }
  showModal.value = true
}

function closeModal() { showModal.value = false; editing.value = null }

async function saveTx(data) {
  const e = editing.value
  const done = await run(() => {
    if (!e)                 return db.transactions.add(data)
    if (e.scope === 'one')    return db.transactions.replaceOccurrence(e.id, e.date, data)
    if (e.scope === 'future') return db.transactions.splitAt(e.id, data)
    return db.transactions.update(e.id, data)
  }, e ? 'Movimiento actualizado' : 'Movimiento añadido')
  if (done) closeModal()
}

function deleteSeries(tx) {
  confirmingDelete.value = null
  run(() => db.transactions.delete(tx.id), tx.periodicity === 'unico' ? 'Movimiento eliminado' : 'Serie eliminada')
}

/** Runs a write, reloads and reports it; returns whether it worked. */
async function run(write, message) {
  try {
    await write()
  } catch (err) {
    toast.error('No se pudo guardar: ' + err.message)
    return false
  }
  toast.success(message)
  await loadData()
  return true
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
