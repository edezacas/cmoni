<template>
  <div>
    <div class="page-header">
      <h1>Resumen</h1>
      <div class="period-selector">
        <select v-model="selMonth" class="input input-sm">
          <option v-for="(m, i) in MONTHS" :key="i" :value="i + 1">{{ m }}</option>
        </select>
        <select v-model="selYear" class="input input-sm">
          <option v-for="y in yearOptions" :key="y" :value="y">{{ y }}</option>
        </select>
      </div>
    </div>

    <!-- KPI cards -->
    <div class="kpi-grid">
      <div class="kpi-card kpi-income">
        <div class="kpi-label">Ingresos</div>
        <div class="kpi-value">{{ fmt.currency(totals.ingreso) }}</div>
      </div>
      <div class="kpi-card kpi-expense">
        <div class="kpi-label">Gastos</div>
        <div class="kpi-value">{{ fmt.currency(totals.gasto) }}</div>
      </div>
      <div class="kpi-card" :class="balance >= 0 ? 'kpi-positive' : 'kpi-negative'">
        <div class="kpi-label">Balance</div>
        <div class="kpi-value">{{ fmt.currency(balance) }}</div>
      </div>
      <div class="kpi-card kpi-savings">
        <div class="kpi-label">Ahorro + Inversión</div>
        <div class="kpi-value">{{ fmt.currency(totals.ahorro + totals.inversion) }}</div>
      </div>
    </div>

    <!-- Gráficas -->
    <div class="charts-grid">
      <div class="card chart-card">
        <h3>Ingresos vs Gastos — {{ selYear }}</h3>
        <canvas ref="barChartRef"></canvas>
      </div>
      <div class="card chart-card">
        <h3>Gastos por Categoría — {{ MONTHS[selMonth - 1] }}</h3>
        <canvas v-if="Object.keys(gastosByCat).length > 0" ref="doughnutChartRef"></canvas>
        <p v-else class="empty-msg">Sin gastos registrados este mes</p>
      </div>
    </div>

    <!-- Últimos movimientos -->
    <div class="card">
      <div class="card-header">
        <span>Últimos movimientos del mes</span>
        <RouterLink to="/movimientos" class="btn btn-sm btn-primary">Ver todos</RouterLink>
      </div>
      <p v-if="recent.length === 0" class="empty-msg">
        Sin movimientos este mes.
        <RouterLink to="/movimientos">Añadir uno</RouterLink>.
      </p>
      <table v-else class="table">
        <thead>
          <tr><th>Fecha</th><th>Tipo</th><th>Concepto</th><th>Importe</th></tr>
        </thead>
        <tbody>
          <tr v-for="tx in recent" :key="tx.id">
            <td>{{ fmt.date(tx.date) }}</td>
            <td>
              <span class="badge" :style="{ background: TYPES[tx.type]?.color }">
                {{ TYPES[tx.type]?.label }}
              </span>
            </td>
            <td>{{ tx.concept }}</td>
            <td :class="tx.type === 'ingreso' ? 'text-success' : 'text-danger'" class="fw-bold">
              {{ fmt.currency(tx.amount) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { RouterLink } from 'vue-router'
import Chart from 'chart.js/auto'
import { db } from '../db.js'
import { TYPES, MONTHS } from '../constants.js'
import { fmt } from '../utils.js'

const now      = new Date()
const selYear  = ref(now.getFullYear())
const selMonth = ref(now.getMonth() + 1)

const allTx      = ref([])
const categories = ref([])

const barChartRef      = ref(null)
const doughnutChartRef = ref(null)
let barChart      = null
let doughnutChart = null

const yearOptions = computed(() => [selYear.value - 1, selYear.value, selYear.value + 1])

const catsMap = computed(() =>
  Object.fromEntries(categories.value.map((c) => [c.id, c]))
)

const monthTx = computed(() =>
  allTx.value.filter((tx) => {
    const d = new Date(tx.date)
    return d.getFullYear() === selYear.value && d.getMonth() + 1 === selMonth.value
  })
)

const totals = computed(() => {
  const t = { ingreso: 0, gasto: 0, ahorro: 0, inversion: 0 }
  monthTx.value.forEach((tx) => { t[tx.type] = (t[tx.type] || 0) + (tx.amount || 0) })
  return t
})

const balance = computed(() => totals.value.ingreso - totals.value.gasto)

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
    const txs = allTx.value.filter((tx) => {
      const d = new Date(tx.date)
      return d.getFullYear() === selYear.value && d.getMonth() + 1 === m
    })
    return {
      ingreso: txs.filter((t) => t.type === 'ingreso').reduce((s, t) => s + t.amount, 0),
      gasto:   txs.filter((t) => t.type === 'gasto').reduce((s, t) => s + t.amount, 0),
    }
  })
)

const recent = computed(() =>
  [...monthTx.value].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5)
)

async function loadData() {
  ;[allTx.value, categories.value] = await Promise.all([
    db.transactions.toArray(),
    db.categories.toArray(),
  ])
}

function drawCharts() {
  barChart?.destroy()
  doughnutChart?.destroy()
  barChart = null
  doughnutChart = null

  if (barChartRef.value) {
    barChart = new Chart(barChartRef.value, {
      type: 'bar',
      data: {
        labels: MONTHS.map((m) => m.slice(0, 3)),
        datasets: [
          {
            label: 'Ingresos',
            data: yearMonthly.value.map((d) => d.ingreso),
            backgroundColor: '#10b98126',
            borderColor: '#10b981',
            borderWidth: 2,
            borderRadius: 4,
          },
          {
            label: 'Gastos',
            data: yearMonthly.value.map((d) => d.gasto),
            backgroundColor: '#ef444426',
            borderColor: '#ef4444',
            borderWidth: 2,
            borderRadius: 4,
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

// Recargar y redibujar cuando cambie el período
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
