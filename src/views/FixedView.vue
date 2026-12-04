<template>
  <div class="flex flex-col gap-5 md:max-w-[720px]">
    <header>
      <h1 class="page-title">Fijos</h1>
      <p class="text-[15px] text-muted mt-1">Lo que se repite. Al tocar uno cambias la serie entera.</p>
    </header>

    <dl v-if="active.length" class="grid grid-cols-2 gap-2">
      <div class="rounded-2xl bg-wash px-4 py-3">
        <dt class="label">Entra al mes</dt>
        <dd class="num text-xl text-income">{{ fmt.amount(perMonth.in) }}</dd>
      </div>
      <div class="rounded-2xl bg-wash px-4 py-3">
        <dt class="label">Sale al mes</dt>
        <dd class="num text-xl">{{ fmt.amount(perMonth.out) }}</dd>
      </div>
    </dl>

    <p v-if="!active.length && !ended.length" class="rounded-2xl bg-wash px-4 py-6 text-center text-[15px]">
      No hay fijos. Al apuntar un movimiento, elige en «Repetir» cada cuánto se repite.
    </p>

    <section v-if="active.length" aria-labelledby="active-title">
      <h2 id="active-title" class="section-title mb-1">Activos</h2>
      <ul>
        <li v-for="s in active" :key="s.tx.id" class="border-b border-line last:border-b-0">
          <button class="flex items-center gap-3 w-full min-h-[62px] py-2 text-left hover:bg-[#F6F6F3] -mx-2 px-2 rounded-lg"
                  @click="sheet.edit(s.tx, false)">
            <span class="flex-1 min-w-0">
              <span class="block text-[16px] truncate">{{ nameOf(s.tx) }}</span>
              <span class="block text-[13px] text-muted truncate">
                {{ every(s.tx) }}<template v-if="s.next"> · próximo <span class="text-accent-ink font-bold">{{ shortDate(s.next) }}</span></template>
              </span>
            </span>
            <span class="num text-[16px] shrink-0" :class="toneOf(s.tx)">
              {{ s.tx.type === 'ingreso' ? '+' : '' }}{{ fmt.amount(s.tx.amount) }}
            </span>
          </button>
        </li>
      </ul>
    </section>

    <section v-if="ended.length" aria-labelledby="ended-title">
      <button id="ended-title" class="section-title flex items-center gap-1 min-h-11" :aria-expanded="showEnded" @click="showEnded = !showEnded">
        Terminados ({{ ended.length }})
        <AppIcon name="down" :size="18" :stroke="2" class="transition-transform" :class="showEnded && 'rotate-180'" />
      </button>
      <ul v-if="showEnded">
        <li v-for="s in ended" :key="s.tx.id" class="border-b border-line last:border-b-0">
          <button class="flex items-center gap-3 w-full min-h-[56px] py-2 text-left text-muted hover:bg-[#F6F6F3] -mx-2 px-2 rounded-lg"
                  @click="sheet.edit(s.tx, false)">
            <span class="flex-1 min-w-0">
              <span class="block text-[15px] truncate">{{ nameOf(s.tx) }}</span>
              <span class="block text-[13px]">{{ every(s.tx) }} · hasta {{ fmt.date(s.tx.endDate) }}</span>
            </span>
            <span class="num shrink-0">{{ fmt.amount(s.tx.amount) }}</span>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { db, onDataChange } from '../db.js'
import { fmt, todayISO } from '../utils.js'
import { nextOccurrence } from '../summary.js'
import { useTransactionSheet } from '../composables/useTransactionSheet.js'
import AppIcon from '../components/AppIcon.vue'

const sheet = useTransactionSheet()
const allTx      = ref([])
const categories = ref([])
const concepts   = ref([])
const showEnded  = ref(false)
const today      = todayISO()

const series = computed(() => allTx.value
  .filter((t) => t.periodicity !== 'unico')
  .map((tx) => ({ tx, next: nextOccurrence(tx, today) })))
const active = computed(() => series.value.filter((s) => s.next).sort((a, b) => a.next.localeCompare(b.next)))
const ended  = computed(() => series.value.filter((s) => !s.next).sort((a, b) => (b.tx.endDate ?? '').localeCompare(a.tx.endDate ?? '')))

// Rough monthly weight of each series, to compare them; the Resumen gives the exact month.
const PER_MONTH = { diario: 30.44, semanal: 4.35, mensual: 1, anual: 1 / 12 }
const perMonth = computed(() => {
  const acc = { in: 0, out: 0 }
  for (const { tx } of active.value) {
    const n = tx.amount * PER_MONTH[tx.periodicity] / (tx.periodicityMultiplier || 1)
    acc[tx.type === 'ingreso' ? 'in' : 'out'] += n
  }
  return acc
})

const UNIT = { diario: ['Cada día', 'días'], semanal: ['Cada semana', 'semanas'], mensual: ['Cada mes', 'meses'], anual: ['Cada año', 'años'] }
const every = (tx) => {
  const [one, many] = UNIT[tx.periodicity]
  return tx.periodicityMultiplier > 1 ? `Cada ${tx.periodicityMultiplier} ${many}` : one
}
const nameOf = (tx) => concepts.value.find((c) => c.id === tx.conceptId)?.name
  ?? categories.value.find((c) => c.id === tx.categoryId)?.name ?? 'Sin concepto'
const toneOf = (tx) => (tx.type === 'ingreso' ? 'text-income' : tx.type === 'gasto' ? '' : 'text-aside')
const shortDate = (iso) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(new Date(iso + 'T00:00:00')).replace('.', '')

async function loadData() {
  ;[allTx.value, categories.value, concepts.value] = await Promise.all([
    db.transactions.getAll(), db.categories.getAll(), db.concepts.getAll(),
  ])
}
let stop
onMounted(() => { loadData(); stop = onDataChange(loadData) })
onUnmounted(() => stop?.())
</script>
