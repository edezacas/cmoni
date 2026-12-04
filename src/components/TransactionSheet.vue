<template>
  <!-- Añadir o editar -->
  <AppModal v-if="showForm" :title="formTitle" :dismissable="false" @close="close">
    <TransactionForm
      :key="formKey"
      :tx="editing?.formTx ?? null"
      :banks="data.banks"
      :categories="data.categories"
      :concepts="data.concepts"
      :transactions="data.transactions"
      :deletable="!!editing"
      @type="formType = $event"
      @submit="saveTx"
      @cancel="close"
      @delete="deleteFromForm"
    />
  </AppModal>

  <!-- Qué ocurrencias de un recurrente cambiar o eliminar -->
  <AppModal
    v-if="choosing"
    :title="choosing.action === 'edit' ? 'Editar un fijo' : 'Eliminar un fijo'"
    @close="close"
  >
    <p class="text-[15px] text-muted mb-4">
      «{{ txName(choosing.tx) }}» se repite {{ seriesLabel(choosing.tx) }}.
      ¿Qué quieres {{ choosing.action === 'edit' ? 'cambiar' : 'eliminar' }}?
    </p>
    <div class="flex flex-col border-t border-line">
      <button class="choice" @click="chooseScope('one')">
        <span>Solo la del {{ fmt.date(choosing.date) }}</span><AppIcon name="right" :size="18" />
      </button>
      <button v-if="!choosing.tx.repeatsAnnually" class="choice" @click="chooseScope('future')">
        <span>La del {{ fmt.date(choosing.date) }} y las siguientes</span><AppIcon name="right" :size="18" />
      </button>
      <button class="choice" :class="choosing.action === 'delete' && 'text-accent-ink'" @click="chooseScope('all')">
        <span class="flex flex-col items-start text-left">
          <span>Toda la serie</span>
          <span class="text-sm text-muted font-normal">{{ seriesRange(choosing.tx) }}</span>
        </span>
        <AppIcon name="right" :size="18" />
      </button>
    </div>
  </AppModal>

  <!-- Confirmar la eliminación de un movimiento único o de una serie entera -->
  <AppModal v-if="confirmingDelete" title="Eliminar movimiento" @close="close">
    <p class="text-[15px] text-muted">
      <template v-if="confirmingDelete.periodicity === 'unico'">
        Se eliminará «{{ txName(confirmingDelete) }}» del {{ fmt.date(confirmingDelete.date) }}.
      </template>
      <template v-else>
        Se eliminará toda la serie «{{ txName(confirmingDelete) }}» ({{ seriesRange(confirmingDelete) }}).
      </template>
      No se puede deshacer.
    </p>
    <div class="grid grid-cols-2 gap-2 mt-6">
      <button class="btn btn-secondary" @click="close">Cancelar</button>
      <button class="btn btn-primary !bg-accent-ink hover:!bg-accent-deep" @click="deleteSeries(confirmingDelete)">Eliminar</button>
    </div>
  </AppModal>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { db } from '../db.js'
import { TYPES } from '../constants.js'
import { fmt } from '../utils.js'
import { useToast } from '../composables/useToast.js'
import { useTransactionSheet } from '../composables/useTransactionSheet.js'
import AppModal from './AppModal.vue'
import AppIcon from './AppIcon.vue'
import TransactionForm from './TransactionForm.vue'

const toast = useToast()
const sheet = useTransactionSheet()

const data = reactive({ transactions: [], banks: [], categories: [], concepts: [] })
const showForm         = ref(false)
const formKey          = ref(0)
const formType         = ref('gasto')
// { scope: 'one' | 'future' | 'all', id, date, formTx } while editing; null for a new one
const editing          = ref(null)
const choosing         = ref(null) // { action: 'edit' | 'delete', tx, date }
const confirmingDelete = ref(null)

const formTitle = computed(() =>
  editing.value ? 'Editar movimiento' : `Nuevo ${TYPES[formType.value].label.toLowerCase()}`)

async function loadData() {
  ;[data.transactions, data.banks, data.categories, data.concepts] = await Promise.all([
    db.transactions.getAll(), db.banks.getAll(), db.categories.getAll(), db.concepts.getAll(),
  ])
}

watch(() => sheet.request.id, async () => {
  const { action, occurrence, dated } = sheet.request
  reset()
  if (!action) return
  await loadData()
  if (action === 'add') return openForm(null)
  const tx = data.transactions.find((t) => t.id === occurrence.id) ?? occurrence
  const isOccurrence = dated && tx.periodicity !== 'unico'
  if (isOccurrence) choosing.value = { action, tx, date: occurrence.date }
  else if (action === 'edit') startEdit('all', tx, occurrence.date)
  else confirmingDelete.value = tx
})

function reset() {
  showForm.value = false
  editing.value = null
  choosing.value = null
  confirmingDelete.value = null
}

function close() { reset(); sheet.close() }

function openForm(edit) {
  editing.value = edit
  formKey.value++
  showForm.value = true
}

const EVERY = {
  diario: ['cada día', 'días'], semanal: ['cada semana', 'semanas'],
  mensual: ['cada mes', 'meses'], anual: ['cada año', 'años'],
}

const txName = (tx) =>
  data.concepts.find((c) => c.id === tx.conceptId)?.name ?? tx.concept
  ?? data.categories.find((c) => c.id === tx.categoryId)?.name ?? TYPES[tx.type]?.label

function seriesLabel(tx) {
  const [one, many] = EVERY[tx.periodicity] ?? ['', '']
  return tx.periodicityMultiplier > 1 ? `cada ${tx.periodicityMultiplier} ${many}` : one
}

function seriesRange(tx) {
  if (!tx.endDate) return `desde el ${fmt.date(tx.date)}, sin fecha de fin`
  const range = `del ${fmt.date(tx.date)} al ${fmt.date(tx.endDate)}`
  return tx.repeatsAnnually ? `${range}, todos los años` : range
}

function chooseScope(scope) {
  const { action, tx, date } = choosing.value
  choosing.value = null
  if (action === 'edit') startEdit(scope, tx, date)
  else deleteScope(scope, tx, date)
}

function startEdit(scope, tx, date) {
  const formTx = scope === 'one'
    ? { ...tx, periodicity: 'unico', periodicityMultiplier: 1, date, endDate: null, repeatsAnnually: false }
    : scope === 'future' ? { ...tx, date } : { ...tx }
  openForm({ scope, id: tx.id, date, formTx, tx })
}

function deleteScope(scope, tx, date) {
  if (scope === 'one') run(() => db.transactions.skipOccurrence(tx.id, date), 'Eliminado solo ese día')
  else if (scope === 'future') run(() => db.transactions.endBefore(tx.id, date), 'El fijo termina antes de esa fecha')
  else confirmingDelete.value = tx
}

function deleteFromForm() {
  const e = editing.value
  showForm.value = false
  editing.value = null
  if (e.scope === 'all') confirmingDelete.value = e.tx
  else deleteScope(e.scope, e.tx, e.date)
}

async function saveTx(payload) {
  const e = editing.value
  await run(() => {
    if (!e)                   return db.transactions.add(payload)
    if (e.scope === 'one')    return db.transactions.replaceOccurrence(e.id, e.date, payload)
    if (e.scope === 'future') return db.transactions.splitAt(e.id, payload)
    return db.transactions.update(e.id, payload)
  }, e ? 'Cambios guardados' : 'Movimiento guardado')
}

function deleteSeries(tx) {
  run(() => db.transactions.delete(tx.id), tx.periodicity === 'unico' ? 'Movimiento eliminado' : 'Serie eliminada')
}

/** Runs a write and reports it; the panel closes only when it worked. */
async function run(write, message) {
  try {
    await write()
  } catch (err) {
    toast.error('No se pudo guardar: ' + err.message)
    return
  }
  toast.success(message)
  close()
}
</script>

<style scoped>
@reference "../assets/styles.css";
.choice { @apply flex items-center justify-between gap-3 min-h-[56px] py-2 border-b border-line text-[16px] font-medium text-left hover:bg-wash -mx-2 px-2 rounded-lg; }
</style>
