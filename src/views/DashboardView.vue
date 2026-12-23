<template>
  <div class="flex flex-col gap-7 md:max-w-[720px]">
    <header class="flex items-center justify-between gap-2 flex-wrap">
      <h1 class="sr-only">Resumen</h1>
      <MonthNav v-model:year="selYear" v-model:month="selMonth" big />
      <SyncStatus class="md:hidden" />
    </header>

    <!-- Lo que queda -->
    <section aria-labelledby="left-title" class="flex flex-col gap-4 -mt-3">
      <div>
        <h2 id="left-title" class="text-sm text-muted">{{ left >= 0 ? 'Te quedan' : 'Te has pasado' }} {{ periodPhrase }}</h2>
        <p class="num text-[60px] leading-[1.05] font-medium tracking-[-0.05em] mt-1"
           :class="left < 0 && 'text-accent-ink'">
          {{ intPart }}<span class="text-[34px] text-muted">,{{ decPart }} €</span>
        </p>
      </div>
      <div v-if="totals.disponible > 0" class="flex h-2 gap-0.5" role="img"
           :aria-label="`Gastado ${share.gasto}%, apartado ${share.apartado}% de lo disponible`">
        <div class="bg-ink" :style="{ flex: share.gasto }"></div>
        <div class="bg-aside" :style="{ flex: share.apartado }"></div>
        <div class="bg-track" :style="{ flex: share.left }"></div>
      </div>
      <dl class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div><dt class="label">Disponible</dt><dd class="num text-[17px]">{{ fmt.amount(totals.disponible) }}</dd></div>
        <div><dt class="label">Gastos</dt><dd class="num text-[17px]">{{ fmt.amount(totals.gasto) }}</dd></div>
        <div><dt class="label">Apartado</dt><dd class="num text-[17px] text-aside">{{ fmt.amount(totals.apartado) }}</dd></div>
        <div><dt class="label">Ingresos</dt><dd class="num text-[17px] text-income">{{ fmt.amount(totals.ingreso) }}</dd></div>
      </dl>
    </section>

    <p v-if="allTx.length === 0" class="rounded-xl bg-wash px-4 py-4 text-[15px]">
      Todavía no hay movimientos. Pulsa <strong>＋</strong> para apuntar el primero.
    </p>

    <!-- En qué se va -->
    <section v-if="byCategory.length" aria-labelledby="cat-title" class="border-t border-line pt-5">
      <div class="flex items-baseline justify-between">
        <h2 id="cat-title" class="section-title">En qué se va</h2>
        <button v-if="byCategory.length > 4" class="text-sm font-bold text-accent-ink min-h-11" @click="showAllCats = !showAllCats">
          {{ showAllCats ? 'Ver menos' : 'Ver todo' }}
        </button>
      </div>
      <ul class="mt-1">
        <li v-for="c in shownCats" :key="c.name" class="py-2.5 border-b border-dashed border-line last:border-b-0">
          <div class="flex items-baseline justify-between gap-3 text-[15px]" :class="c.rest && 'text-muted'">
            <span>{{ c.name }}</span><span class="num text-base">{{ fmt.amount(c.amount) }}</span>
          </div>
          <div v-if="!c.rest" class="h-[3px] bg-track mt-1.5">
            <div class="h-full bg-accent" :style="{ width: (c.amount / byCategory[0].amount * 100) + '%' }"></div>
          </div>
        </li>
      </ul>
    </section>

    <!-- Fijos que vienen -->
    <section aria-labelledby="fixed-title" class="rounded-2xl bg-wash px-4 py-4">
      <div class="flex items-baseline justify-between">
        <h2 id="fixed-title" class="section-title">Fijos que vienen</h2>
        <RouterLink to="/fijos" class="text-sm font-bold no-underline min-h-11 inline-flex items-center">Ver fijos</RouterLink>
      </div>
      <p v-if="upcoming.length === 0" class="text-[15px] text-muted pb-1">
        {{ isPast ? 'Este periodo ya ha pasado.' : 'No quedan cargos fijos en este periodo.' }}
      </p>
      <ul v-else class="flex flex-col">
        <li v-for="o in upcoming.slice(0, 5)" :key="o.id + o.date">
          <button class="grid grid-cols-[64px_1fr_auto] items-baseline gap-2 w-full min-h-11 text-left text-[15px]"
                  @click="sheet.edit(o)">
            <span class="num text-accent-ink font-bold text-sm">{{ shortDate(o.date) }}</span>
            <span class="truncate">{{ nameOf(o) }}</span>
            <span class="num" :class="toneOf(o)">{{ o.type === 'ingreso' ? '+' : '' }}{{ fmt.amount(o.amount) }}</span>
          </button>
        </li>
      </ul>
      <p v-if="upcoming.length > 5" class="text-sm text-muted pt-1">y {{ upcoming.length - 5 }} más</p>
    </section>

    <!-- El año -->
    <section v-if="allTx.length" aria-labelledby="year-title" class="border-t border-line pt-5">
      <h2 id="year-title" class="section-title mb-3">{{ selYear }}, mes a mes</h2>
      <div class="h-56"><canvas ref="chartRef" role="img" :aria-label="`Ingresos y gastos de cada mes de ${selYear}`"></canvas></div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { RouterLink } from 'vue-router'
import Chart from 'chart.js/auto'
import { db, onDataChange } from '../db.js'
import { MONTHS } from '../constants.js'
import { fmt, todayISO } from '../utils.js'
import { expandTransactions } from '../recurrence.js'
import { monthTotals, periodTotals, spendingByCategory, upcomingFixed } from '../summary.js'
import { useTransactionSheet } from '../composables/useTransactionSheet.js'
import { useTheme } from '../composables/useTheme.js'
import MonthNav from '../components/MonthNav.vue'
import SyncStatus from '../components/SyncStatus.vue'

const sheet = useTransactionSheet()
const now = new Date()
const selYear  = ref(now.getFullYear())
const selMonth = ref(now.getMonth() + 1)

const allTx      = ref([])
const categories = ref([])
const concepts   = ref([])
const showAllCats = ref(false)

const occurrences = computed(() => expandTransactions(allTx.value, selYear.value, selMonth.value))
const totals      = computed(() => periodTotals(allTx.value, categories.value, selYear.value, selMonth.value))
const left        = computed(() => totals.value.left)
const intPart     = computed(() => (left.value < 0 ? '−' : '') + fmt.amount(Math.abs(left.value)).split(',')[0])
const decPart     = computed(() => fmt.amount(Math.abs(left.value)).split(',')[1])

const periodPhrase = computed(() => {
  const isNow = selYear.value === now.getFullYear()
  if (selMonth.value === 0) return isNow ? 'este año' : `en ${selYear.value}`
  return isNow && selMonth.value === now.getMonth() + 1 ? 'este mes' : `en ${MONTHS[selMonth.value - 1].toLowerCase()}`
})

const share = computed(() => {
  const { disponible, gasto, apartado } = totals.value
  const pct = (n) => Math.max(0, Math.round(n / disponible * 100))
  return { gasto: pct(gasto), apartado: pct(apartado), left: Math.max(0, 100 - pct(gasto) - pct(apartado)) }
})

const byCategory = computed(() => spendingByCategory(occurrences.value, categories.value))
const shownCats = computed(() => {
  const list = byCategory.value
  if (showAllCats.value || list.length <= 4) return list
  const rest = list.slice(3)
  return [...list.slice(0, 3), { name: `Resto (${rest.length})`, amount: rest.reduce((s, c) => s + c.amount, 0), rest: true }]
})

const today = todayISO()
const upcoming = computed(() => upcomingFixed(allTx.value, selYear.value, selMonth.value, today))
const isPast = computed(() => {
  const end = selMonth.value === 0 ? `${selYear.value}-12-31` : `${selYear.value}-${String(selMonth.value).padStart(2, '0')}-31`
  return end < today
})

const shortDate = (iso) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(new Date(iso + 'T00:00:00')).replace('.', '')
const nameOf = (o) => concepts.value.find((c) => c.id === o.conceptId)?.name ?? o.concept
  ?? categories.value.find((c) => c.id === o.categoryId)?.name ?? '—'
const toneOf = (o) => (o.type === 'ingreso' ? 'text-income' : o.type === 'gasto' ? '' : 'text-aside')

// ── El año en barras ─────────────────────────────────────────────────────
const chartRef = ref(null)
let chart = null

function drawChart() {
  const months = Array.from({ length: 12 }, (_, i) => monthTotals(expandTransactions(allTx.value, selYear.value, i + 1)))
  chart?.destroy()
  if (!chartRef.value) return
  // Colours from the theme tokens, so the chart follows light and dark mode.
  const css = getComputedStyle(document.documentElement)
  const v = (name) => css.getPropertyValue(`--color-${name}`).trim()
  const font = { family: css.fontFamily, size: 12 }
  chart = new Chart(chartRef.value, {
    type: 'bar',
    data: {
      labels: MONTHS.map((m) => (window.innerWidth < 640 ? m[0] : m.slice(0, 3))),
      datasets: [
        { label: 'Ingresos', data: months.map((m) => m.ingreso), backgroundColor: v('income'), borderRadius: 3, barPercentage: 0.8, categoryPercentage: 0.7 },
        { label: 'Gastos',   data: months.map((m) => m.gasto),   backgroundColor: v('ink'), borderRadius: 3, barPercentage: 0.8, categoryPercentage: 0.7 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', align: 'start', labels: { boxWidth: 10, boxHeight: 10, color: v('muted'), font } },
        tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmt.currency(ctx.raw)}` } },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: v('muted'), font, maxRotation: 0, autoSkip: false }, border: { color: v('line') } },
        y: { grid: { color: v('track') }, border: { display: false }, ticks: { color: v('muted'), font, maxTicksLimit: 5, callback: (v) => fmt.amount(v).split(',')[0] } },
      },
    },
  })
}

async function loadData() {
  ;[allTx.value, categories.value, concepts.value] = await Promise.all([
    db.transactions.getAll(), db.categories.getAll(), db.concepts.getAll(),
  ])
  await nextTick()
  drawChart()
}

watch(selYear, async () => { await nextTick(); drawChart() })
const { theme } = useTheme()
watch(theme, drawChart)
let stop
onMounted(() => { loadData(); stop = onDataChange(loadData) })
onUnmounted(() => { stop?.(); chart?.destroy() })
</script>
