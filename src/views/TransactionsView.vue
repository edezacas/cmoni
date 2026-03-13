<template>
  <div>
    <div class="page-header">
      <h1>Movimientos</h1>
      <button class="btn btn-primary" @click="openNew">+ Añadir</button>
    </div>

    <!-- Filtros -->
    <div class="card filters-card">
      <div class="filters-grid">
        <input v-model="filters.text" type="search" placeholder="Buscar por concepto…" class="input">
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
    <div class="card">
      <div class="card-header">
        <span>{{ filteredTx.length }} movimiento{{ filteredTx.length !== 1 ? 's' : '' }}</span>
      </div>
      <p v-if="filteredTx.length === 0" class="empty-msg">
        No hay movimientos con los filtros seleccionados.
      </p>
      <div v-else style="overflow-x:auto">
        <table class="table">
          <thead>
            <tr>
              <th class="sortable" @click="toggleSort('date')">
                Fecha{{ sortIndicator('date') }}
              </th>
              <th>Tipo</th>
              <th>Categoría</th>
              <th class="sortable" @click="toggleSort('concept')">
                Concepto{{ sortIndicator('concept') }}
              </th>
              <th class="sortable" @click="toggleSort('amount')">
                Importe{{ sortIndicator('amount') }}
              </th>
              <th>Periodicidad</th>
              <th>Banco</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tx in filteredTx" :key="tx.id">
              <td>{{ fmt.date(tx.date) }}</td>
              <td>
                <span class="badge" :style="{ background: TYPES[tx.type]?.color }">
                  {{ TYPES[tx.type]?.label || tx.type }}
                </span>
              </td>
              <td>{{ catsMap[tx.categoryId]?.name || '—' }}</td>
              <td>{{ tx.concept }}</td>
              <td
                :class="tx.type === 'ingreso' ? 'text-success' : 'text-danger'"
                class="fw-bold"
              >
                {{ fmt.currency(tx.amount) }}
              </td>
              <td><span class="tag">{{ PERIODICITIES[tx.periodicity] }}</span></td>
              <td>
                <template v-if="banksMap[tx.bankId]">
                  <span class="bank-dot" :style="{ background: banksMap[tx.bankId].color }"></span>
                  {{ banksMap[tx.bankId].name }}
                </template>
                <template v-else>—</template>
              </td>
              <td class="actions">
                <button class="btn btn-sm btn-secondary" title="Editar" @click="openEdit(tx)">✏️</button>
                <button class="btn btn-sm btn-danger"    title="Eliminar" @click="deleteTx(tx)">🗑️</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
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
        @submit="saveTx"
        @cancel="closeModal"
      />
    </AppModal>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { db }              from '../db.js'
import { TYPES, PERIODICITIES } from '../constants.js'
import { fmt }             from '../utils.js'
import { useToast }        from '../composables/useToast.js'
import AppModal            from '../components/AppModal.vue'
import TransactionForm     from '../components/TransactionForm.vue'

const toast = useToast()

const transactions = ref([])
const banks        = ref([])
const categories   = ref([])
const showModal    = ref(false)
const editingTx    = ref(null)

const sortField = ref('date')
const sortDir   = ref(-1)

const filters = reactive({
  text: '', type: '', categoryId: '', bankId: '', periodicity: '',
})

const banksMap = computed(() => Object.fromEntries(banks.value.map((b) => [b.id, b])))
const catsMap  = computed(() => Object.fromEntries(categories.value.map((c) => [c.id, c])))

const filteredTx = computed(() =>
  transactions.value
    .filter((tx) => {
      if (filters.type        && tx.type        !== filters.type)               return false
      if (filters.categoryId  && tx.categoryId  !== Number(filters.categoryId)) return false
      if (filters.bankId      && tx.bankId      !== Number(filters.bankId))     return false
      if (filters.periodicity && tx.periodicity !== filters.periodicity)        return false
      if (filters.text        && !tx.concept?.toLowerCase().includes(filters.text.toLowerCase())) return false
      return true
    })
    .sort((a, b) => {
      let va = a[sortField.value]
      let vb = b[sortField.value]
      if (sortField.value === 'date')   { va = new Date(va); vb = new Date(vb) }
      if (sortField.value === 'amount') { va = Number(va);   vb = Number(vb)   }
      if (va < vb) return -sortDir.value
      if (va > vb) return sortDir.value
      return 0
    })
)

async function loadData() {
  ;[transactions.value, banks.value, categories.value] = await Promise.all([
    db.transactions.orderBy('date').reverse().toArray(),
    db.banks.toArray(),
    db.categories.toArray(),
  ])
}

onMounted(loadData)

function openNew()    { editingTx.value = null;      showModal.value = true }
function openEdit(tx) { editingTx.value = { ...tx }; showModal.value = true }
function closeModal() { showModal.value = false;      editingTx.value = null }

async function saveTx(data) {
  if (editingTx.value) {
    await db.transactions.update(editingTx.value.id, data)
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
