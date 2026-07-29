<template>
  <div>
    <!-- Cabecera de página -->
    <div class="flex items-center justify-between mb-6 flex-wrap gap-4">
      <h1 class="text-[1.55rem] font-bold tracking-tight">Resumen</h1>
      <div class="flex gap-2 items-center">
        <select v-model="selMonth" class="input input-sm">
          <option :value="0">Todos los meses</option>
          <option v-for="(m, i) in MONTHS" :key="i" :value="i + 1">{{ m }}</option>
        </select>
        <select v-model="selYear" class="input input-sm">
          <option v-for="y in yearOptions" :key="y" :value="y">{{ y }}</option>
        </select>
      </div>
    </div>

    <!-- KPI cards -->
    <div class="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
      <div class="bg-white rounded-xl p-5 shadow-sm border-l-4 border-l-emerald-500">
        <div class="text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 font-semibold mb-2">Ingresos</div>
        <div class="text-[1.45rem] font-bold text-emerald-500">{{ fmt.currency(totals.ingreso) }}</div>
      </div>
      <div class="bg-white rounded-xl p-5 shadow-sm border-l-4 border-l-red-500">
        <div class="text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 font-semibold mb-2">Gastos</div>
        <div class="text-[1.45rem] font-bold text-red-500">{{ fmt.currency(totals.gasto) }}</div>
      </div>
      <div
        class="bg-white rounded-xl p-5 shadow-sm border-l-4"
        :class="balance >= 0 ? 'border-l-emerald-500' : 'border-l-red-500'"
      >
        <div class="text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 font-semibold mb-2">Balance</div>
        <div class="text-[1.45rem] font-bold" :class="balance >= 0 ? 'text-emerald-500' : 'text-red-500'">
          {{ fmt.currency(balance) }}
        </div>
      </div>
      <div class="bg-white rounded-xl p-5 shadow-sm border-l-4 border-l-violet-500">
        <div class="text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 font-semibold mb-2">Ahorro + Inversión</div>
        <div class="text-[1.45rem] font-bold text-violet-500">{{ fmt.currency(totals.ahorro + totals.inversion) }}</div>
      </div>
      <div class="bg-white rounded-xl p-5 shadow-sm border-l-4 border-l-blue-500">
        <div class="text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 font-semibold mb-2">Neto</div>
        <div class="text-[1.45rem] font-bold text-blue-500">
          {{ fmt.currency(neto) }}
        </div>
      </div>
    </div>

    <!-- Gráficas -->
    <div class="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-4 mb-6">
      <div class="bg-white rounded-xl shadow-sm overflow-hidden p-5">
        <h3 class="text-[0.85rem] uppercase tracking-[0.05em] text-slate-500 font-semibold mb-4">
          Ingresos vs Gastos — {{ selYear }}
        </h3>
        <canvas ref="barChartRef"></canvas>
      </div>
      <div class="bg-white rounded-xl shadow-sm overflow-hidden p-5">
        <h3 class="text-[0.85rem] uppercase tracking-[0.05em] text-slate-500 font-semibold mb-4">
          Gastos por Categoría — {{ periodLabel }}
        </h3>
        <canvas v-if="Object.keys(gastosByCat).length > 0" ref="doughnutChartRef"></canvas>
        <p v-else class="py-10 px-6 text-center text-slate-500 text-sm">Sin gastos registrados{{ selMonth === 0 ? ' este año' : ' este mes' }}</p>
      </div>
    </div>

    <!-- Totales por banco -->
    <div v-if="totalsByBank.length > 0" class="bg-white rounded-xl shadow-sm overflow-hidden mb-6">
      <div class="px-5 py-3 border-b border-slate-200 font-semibold text-sm bg-slate-50">
        Capital por banco — {{ periodLabel }} {{ selYear }}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
        <div
          v-for="entry in totalsByBank"
          :key="entry.bankId"
          class="rounded-lg p-4 border border-slate-200"
        >
          <div class="flex items-center gap-2 mb-3">
            <span
              class="inline-block w-3 h-3 rounded-full flex-shrink-0"
              :style="{ background: entry.color }"
            ></span>
            <span class="text-[0.8rem] uppercase tracking-[0.06em] text-slate-600 font-bold truncate">{{ entry.name }}</span>
          </div>
          <div class="flex gap-4">
            <div v-if="entry.ingreso > 0">
              <div class="text-[0.68rem] uppercase tracking-[0.06em] text-slate-400 font-semibold mb-0.5">Ingresos</div>
              <div class="text-[1rem] font-bold text-emerald-500">{{ fmt.currency(entry.ingreso) }}</div>
            </div>
            <div v-if="entry.gasto > 0">
              <div class="text-[0.68rem] uppercase tracking-[0.06em] text-slate-400 font-semibold mb-0.5">Gastos</div>
              <div class="text-[1rem] font-bold text-red-500">{{ fmt.currency(entry.gasto) }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Últimos movimientos -->
    <div class="bg-white rounded-xl shadow-sm overflow-hidden">
      <div class="flex items-center justify-between px-5 py-3 border-b border-slate-200 font-semibold text-sm bg-slate-50">
        <span>Movimientos — {{ periodLabel }} {{ selYear }}</span>
        <RouterLink :to="{ path: '/movimientos', query: { month: selMonth, year: selYear } }" class="btn btn-sm btn-primary">Gestionar</RouterLink>
      </div>
      <!-- Filtros de movimientos -->
      <div class="bg-white shadow-sm overflow-hidden px-5 py-4 mb-4">
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
          <select v-model="filters.type" class="input">
            <option value="">Todos los tipos</option>
            <option v-for="(v, k) in TYPES" :key="k" :value="k">{{ v.label }}</option>
          </select>
          <select v-model="filters.categoryId" class="input" @change="filters.conceptId = ''">
            <option value="">Todas las categorías</option>
            <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
          <select v-model="filters.conceptId" class="input">
            <option value="">Todos los conceptos</option>
            <option v-for="c in filterConcepts" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
          <select v-model="filters.bankId" class="input">
            <option value="">Todos los bancos</option>
            <option v-for="b in banks" :key="b.id" :value="b.id">{{ b.name }}</option>
          </select>
        </div>
      </div>
      <p v-if="filteredRecent.length === 0" class="py-10 px-6 text-center text-slate-500 text-sm">
        <template v-if="recent.length === 0">
          Sin movimientos{{ selMonth === 0 ? ' este año' : ' este mes' }}.
          <RouterLink :to="{ path: '/movimientos', query: { month: selMonth, year: selYear } }">Añadir uno</RouterLink>.
        </template>
        <template v-else>No hay movimientos con los filtros seleccionados.</template>
      </p>
      <template v-else>
        <!-- Mobile cards -->
        <div class="md:hidden divide-y divide-slate-100">
          <div v-for="tx in filteredRecent" :key="tx.id" class="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 mb-0.5">
                <span class="badge" :style="{ background: TYPES[tx.type]?.color }">{{ TYPES[tx.type]?.label }}</span>
                <span class="text-[0.72rem] text-slate-400">{{ fmt.date(tx.date) }}</span>
              </div>
              <div class="text-sm font-medium text-slate-800 truncate">{{ conceptsMap[tx.conceptId] ?? '—' }}</div>
              <div class="text-[0.72rem] text-slate-400 mt-0.5 flex items-center gap-1">
                <span>{{ catsMap[tx.categoryId]?.name ?? '—' }}</span>
                <template v-if="banksMap[tx.bankId]">
                  <span>·</span>
                  <span class="inline-flex items-center gap-1">
                    <span class="inline-block w-1.5 h-1.5 rounded-full" :style="{ background: banksMap[tx.bankId].color }"></span>
                    {{ banksMap[tx.bankId].name }}
                  </span>
                </template>
              </div>
            </div>
            <div class="font-bold text-sm flex-shrink-0" :class="tx.type === 'ingreso' ? 'text-emerald-500' : 'text-red-500'">
              {{ fmt.currency(tx.amount) }}
            </div>
          </div>
        </div>
        <!-- Desktop table -->
        <div class="hidden md:block overflow-x-auto">
          <table class="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap">Fecha</th>
                <th class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap">Tipo</th>
                <th class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap">Categoría</th>
                <th class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap">Concepto</th>
                <th class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap">Banco</th>
                <th class="px-4 py-3 text-left border-b border-slate-200 text-[0.72rem] uppercase tracking-[0.06em] text-slate-500 bg-slate-50 font-bold whitespace-nowrap">Importe</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="tx in filteredRecent" :key="tx.id" class="hover:bg-slate-50">
                <td class="px-4 py-3 text-left border-b border-slate-200 align-middle last:border-b-0">{{ fmt.date(tx.date) }}</td>
                <td class="px-4 py-3 text-left border-b border-slate-200 align-middle last:border-b-0">
                  <span class="badge" :style="{ background: TYPES[tx.type]?.color }">
                    {{ TYPES[tx.type]?.label }}
                  </span>
                </td>
                <td class="px-4 py-3 text-left border-b border-slate-200 align-middle last:border-b-0">{{ catsMap[tx.categoryId]?.name ?? '—' }}</td>
                <td class="px-4 py-3 text-left border-b border-slate-200 align-middle last:border-b-0">{{ conceptsMap[tx.conceptId] ?? '—' }}</td>
                <td class="px-4 py-3 text-left border-b border-slate-200 align-middle last:border-b-0">
                  <template v-if="banksMap[tx.bankId]">
                    <span
                      class="inline-block w-2 h-2 rounded-full align-middle mr-1"
                      :style="{ background: banksMap[tx.bankId].color }"
                    ></span>
                    {{ banksMap[tx.bankId].name }}
                  </template>
                  <template v-else>—</template>
                </td>
                <td
                  class="px-4 py-3 text-left border-b border-slate-200 align-middle last:border-b-0 font-bold"
                  :class="tx.type === 'ingreso' ? 'text-emerald-500' : 'text-red-500'"
                >
                  {{ fmt.currency(tx.amount) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { RouterLink } from 'vue-router'
import Chart from 'chart.js/auto'
import { db }                    from '../db.js'
import { TYPES, MONTHS }         from '../constants.js'
import { fmt }                   from '../utils.js'
import { expandTransactions }    from '../recurrence.js'

const now      = new Date()
const selYear  = ref(now.getFullYear())
const selMonth = ref(now.getMonth() + 1)

const allTx      = ref([])
const categories = ref([])
const banks      = ref([])
const concepts   = ref([])

const barChartRef      = ref(null)
const doughnutChartRef = ref(null)
let barChart      = null
let doughnutChart = null

const yearOptions = computed(() => {
  const end = now.getFullYear() + 5
  return Array.from({ length: end - 2026 + 1 }, (_, i) => 2026 + i)
})

const catsMap = computed(() =>
  Object.fromEntries(categories.value.map((c) => [c.id, c]))
)

const conceptsMap = computed(() =>
  Object.fromEntries(concepts.value.map((co) => [co.id, co.name]))
)

const periodLabel = computed(() =>
  selMonth.value === 0 ? 'Todo el año' : MONTHS[selMonth.value - 1]
)

const monthTx = computed(() =>
  expandTransactions(allTx.value, selYear.value, selMonth.value)
)

const totals = computed(() => {
  const t = { ingreso: 0, gasto: 0, ahorro: 0, inversion: 0 }
  monthTx.value.forEach((tx) => { t[tx.type] = (t[tx.type] || 0) + (tx.amount || 0) })
  return t
})

const balance = computed(() => totals.value.ingreso - totals.value.gasto)

const neto = computed(() =>
  totals.value.ingreso - totals.value.gasto - totals.value.ahorro - totals.value.inversion
)

const gastosByCat = computed(() => {
  const acc = {}
  monthTx.value
    .filter((tx) => tx.type === 'gasto')
    .forEach((tx) => {
      const name = catsMap.value[tx.categoryId]?.name || 'Sin categoría'
      acc[name] = (acc[name] || 0) + tx.amount
    })
  return acc
})

const yearMonthly = computed(() =>
  Array.from({ length: 12 }, (_, i) => {
    const m   = i + 1
    const txs = expandTransactions(allTx.value, selYear.value, m)
    return {
      ingreso: txs.filter((t) => t.type === 'ingreso').reduce((s, t) => s + t.amount, 0),
      gasto:   txs.filter((t) => t.type === 'gasto').reduce((s, t) => s + t.amount, 0),
    }
  })
)

const recent = computed(() => {
  const sorted = [...monthTx.value].sort((a, b) => new Date(b.date) - new Date(a.date))
  if (selMonth.value !== 0) return sorted

  // Vista anual: agrupar las ocurrencias de cada movimiento recurrente en una
  // sola fila con el importe anual, en vez de una fila por ocurrencia mensual.
  // Se agrupa por concepto (no por id) para fusionar también transacciones
  // distintas que comparten concepto pero cubren periodos diferentes.
  // Sin concepto asignado, se agrupa por id para no mezclar movimientos sueltos.
  const grouped = new Map()
  for (const tx of sorted) {
    const key = tx.conceptId ?? `id:${tx.id}`
    const existing = grouped.get(key)
    if (existing) existing.amount += tx.amount || 0
    else grouped.set(key, { ...tx })
  }
  return [...grouped.values()]
})

const filters = reactive({ type: '', categoryId: '', conceptId: '', bankId: '' })

const filterConcepts = computed(() =>
  filters.categoryId
    ? concepts.value.filter((c) => c.category_id === Number(filters.categoryId))
    : concepts.value
)

const filteredRecent = computed(() =>
  recent.value.filter((tx) => {
    if (filters.type       && tx.type       !== filters.type)               return false
    if (filters.categoryId && tx.categoryId !== Number(filters.categoryId)) return false
    if (filters.conceptId  && tx.conceptId  !== Number(filters.conceptId))  return false
    if (filters.bankId     && tx.bankId     !== Number(filters.bankId))     return false
    return true
  })
)

const banksMap = computed(() =>
  Object.fromEntries(banks.value.map((b) => [b.id, b]))
)

const totalsByBank = computed(() => {
  const acc = {}
  monthTx.value.forEach((tx) => {
    const key = tx.bankId ?? '__none__'
    if (!acc[key]) {
      const bank = banksMap.value[tx.bankId]
      acc[key] = { bankId: key, name: bank?.name ?? 'Sin banco', color: bank?.color ?? '#94a3b8', ingreso: 0, gasto: 0 }
    }
    if (tx.type === 'ingreso') acc[key].ingreso += tx.amount || 0
    else if (tx.type === 'gasto') acc[key].gasto += tx.amount || 0
  })
  return Object.values(acc)
    .filter((e) => e.ingreso > 0 || e.gasto > 0)
    .sort((a, b) => (b.ingreso + b.gasto) - (a.ingreso + a.gasto))
})

async function loadData() {
  ;[allTx.value, categories.value, banks.value, concepts.value] = await Promise.all([
    db.transactions.getAll(),
    db.categories.getAll(),
    db.banks.getAll(),
    db.concepts.getAll(),
  ])
}

function drawCharts() {
  barChart?.destroy()
  doughnutChart?.destroy()
  barChart = null
  doughnutChart = null

  if (barChartRef.value) {
    barChart = new Chart(barChartRef.value, {
      type: 'line',
      data: {
        labels: MONTHS.map((m) => m.slice(0, 3)),
        datasets: [
          {
            label: 'Ingresos',
            data: yearMonthly.value.map((d) => d.ingreso),
            backgroundColor: '#10b98126',
            borderColor: '#10b981',
            borderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            tension: 0.3,
            fill: true,
          },
          {
            label: 'Gastos',
            data: yearMonthly.value.map((d) => d.gasto),
            backgroundColor: '#ef444426',
            borderColor: '#ef4444',
            borderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            tension: 0.3,
            fill: true,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'top' },
          tooltip: { callbacks: { label: (ctx) => fmt.currency(ctx.raw) } },
        },
        scales: { y: { ticks: { callback: (v) => fmt.currency(v) } } },
      },
    })
  }

  const catKeys = Object.keys(gastosByCat.value)
  if (doughnutChartRef.value && catKeys.length > 0) {
    const palette = ['#ef4444','#f97316','#eab308','#22c55e','#06b6d4','#6366f1','#ec4899','#8b5cf6','#14b8a6']
    doughnutChart = new Chart(doughnutChartRef.value, {
      type: 'doughnut',
      data: {
        labels: catKeys,
        datasets: [{
          data: Object.values(gastosByCat.value),
          backgroundColor: palette.slice(0, catKeys.length),
          borderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'right' },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${fmt.currency(ctx.raw)}` } },
        },
      },
    })
  }
}

watch([selYear, selMonth], async () => {
  await loadData()
  await nextTick()
  drawCharts()
})

onMounted(async () => {
  await loadData()
  await nextTick()
  drawCharts()
})

onUnmounted(() => {
  barChart?.destroy()
  doughnutChart?.destroy()
})
</script>
