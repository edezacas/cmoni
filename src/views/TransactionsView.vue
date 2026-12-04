<template>
  <div class="flex flex-col gap-4 md:max-w-[720px]">
    <header class="flex items-center justify-between gap-2 flex-wrap">
      <h1 class="page-title">Movimientos</h1>
      <MonthNav v-model:year="year" v-model:month="month" />
    </header>

    <label class="relative block">
      <span class="sr-only">Buscar</span>
      <AppIcon name="search" :size="18" class="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
      <input v-model="text" type="search" class="input pl-10" placeholder="Buscar concepto, nota o importe">
    </label>

    <div class="flex items-center gap-1.5 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 pb-0.5">
      <button v-for="f in TYPE_FILTERS" :key="f.key" class="chip" :aria-pressed="type === f.key" @click="type = f.key">
        {{ f.label }}
      </button>
      <button class="chip px-3" :aria-pressed="showMore || activeExtra > 0" :aria-expanded="showMore"
              aria-controls="more-filters" @click="showMore = !showMore">
        <AppIcon name="filter" :size="18" />
        <span :class="activeExtra ? '' : 'sr-only'">{{ activeExtra ? activeExtra : 'Más filtros' }}</span>
      </button>
    </div>

    <div v-if="showMore" id="more-filters" class="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-2xl bg-wash p-3">
      <label class="flex flex-col gap-1"><span class="label">Categoría</span>
        <select v-model="categoryId" class="input bg-surface">
          <option value="">Todas</option>
          <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </label>
      <label class="flex flex-col gap-1"><span class="label">Banco</span>
        <select v-model="bankId" class="input bg-surface">
          <option value="">Todos</option>
          <option v-for="b in banks" :key="b.id" :value="b.id">{{ b.name }}</option>
        </select>
      </label>
      <label class="flex flex-col gap-1"><span class="label">Repetición</span>
        <select v-model="repeat" class="input bg-surface">
          <option value="">Todos</option>
          <option value="unico">Solo únicos</option>
          <option value="fijo">Solo fijos</option>
        </select>
      </label>
      <button v-if="activeExtra" class="btn btn-ghost btn-sm justify-self-start sm:col-span-3" @click="clearExtra">
        Quitar filtros
      </button>
    </div>

    <p class="text-sm text-muted" aria-live="polite">
      {{ filtered.length }} movimiento{{ filtered.length === 1 ? '' : 's' }}
      <template v-if="filtered.length"> · <span class="num">{{ net >= 0 ? '+' : '−' }}{{ fmt.amount(Math.abs(net)) }}</span></template>
    </p>

    <div v-if="filtered.length === 0" class="rounded-2xl bg-wash px-4 py-6 text-center text-[15px]">
      <template v-if="allTx.length === 0">Todavía no hay movimientos. Pulsa ＋ para apuntar el primero.</template>
      <template v-else-if="text || type || activeExtra">
        Nada coincide con la búsqueda.
        <button class="font-bold text-accent-ink underline underline-offset-2 min-h-11 ml-1" @click="clearAll">Quitar filtros</button>
      </template>
      <template v-else>No hay movimientos en este periodo.</template>
    </div>

    <section v-for="g in groups" :key="g.date" :aria-label="dayLabel(g.date)" class="-mx-4 md:mx-0">
      <h2 class="flex items-baseline justify-between px-4 py-1.5 bg-wash text-[13px] md:rounded-lg">
        <span class="font-bold">{{ dayLabel(g.date) }}</span>
        <span class="num text-muted">{{ g.total >= 0 ? '+' : '−' }}{{ fmt.amount(Math.abs(g.total)) }}</span>
      </h2>
      <ul>
        <li v-for="o in g.items" :key="o.id + '-' + o.date" class="relative overflow-hidden border-b border-line last:border-b-0">
          <div class="absolute inset-y-0 right-0 flex" :aria-hidden="swiped !== rowKey(o)">
            <button class="w-20 bg-ink text-on-ink text-sm font-bold" :tabindex="swiped === rowKey(o) ? 0 : -1"
                    @click="act('edit', o)">Editar</button>
            <button class="w-20 bg-accent-strong text-white text-sm font-bold" :tabindex="swiped === rowKey(o) ? 0 : -1"
                    @click="act('delete', o)">Borrar</button>
          </div>
          <button
            class="relative flex items-center gap-3 w-full min-h-[62px] px-4 bg-paper text-left transition-transform duration-200 ease-out hover:bg-hover"
            :style="{ transform: `translateX(${offsetOf(o)}px)` }"
            :aria-label="`${nameOf(o)}, ${fmt.amount(o.amount)} euros. Editar`"
            @click="tap(o)"
            @touchstart.passive="touchStart($event, o)"
            @touchmove.passive="touchMove($event, o)"
            @touchend="touchEnd(o)"
          >
            <span class="flex-1 min-w-0">
              <span class="flex items-center gap-1.5 text-[16px] truncate">
                {{ nameOf(o) }}
                <AppIcon v-if="o.periodicity !== 'unico'" name="repeat" :size="14" :stroke="2" class="text-muted shrink-0" />
              </span>
              <span class="flex items-center gap-1.5 text-[13px] text-muted truncate">
                {{ subtitle(o) }}
                <template v-if="banksMap[o.bankId]">
                  <span v-if="subtitle(o)">·</span>
                  <span class="dot" :style="{ background: banksMap[o.bankId].color }"></span>{{ banksMap[o.bankId].name }}
                </template>
              </span>
            </span>
            <span class="num text-[16px] shrink-0" :class="toneOf(o)">
              {{ o.type === 'ingreso' ? '+' : '' }}{{ fmt.amount(o.amount) }}
            </span>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { db, onDataChange } from '../db.js'
import { fmt } from '../utils.js'
import { expandTransactions } from '../recurrence.js'
import { groupByDay, matchesSearch, signed } from '../summary.js'
import { useTransactionSheet } from '../composables/useTransactionSheet.js'
import AppIcon from '../components/AppIcon.vue'
import MonthNav from '../components/MonthNav.vue'

const sheet = useTransactionSheet()

const TYPE_FILTERS = [
  { key: '',        label: 'Todo'     },
  { key: 'gasto',   label: 'Gastos'   },
  { key: 'ingreso', label: 'Ingresos' },
  { key: 'aparte',  label: 'Apartado' },
]

const now = new Date()
const year       = ref(now.getFullYear())
const month      = ref(now.getMonth() + 1)
const text       = ref('')
const type       = ref('')
const categoryId = ref('')
const bankId     = ref('')
const repeat     = ref('')
const showMore   = ref(false)

const allTx      = ref([])
const banks      = ref([])
const categories = ref([])
const concepts   = ref([])

const banksMap    = computed(() => Object.fromEntries(banks.value.map((b) => [b.id, b])))
const catsMap     = computed(() => Object.fromEntries(categories.value.map((c) => [c.id, c.name])))
const conceptsMap = computed(() => Object.fromEntries(concepts.value.map((c) => [c.id, c.name])))

const nameOf  = (o) => conceptsMap.value[o.conceptId] ?? o.concept ?? catsMap.value[o.categoryId] ?? 'Sin concepto'
// The category, unless the row already uses it as its name for lack of a concept.
const subtitle = (o) => (conceptsMap.value[o.conceptId] || o.concept ? catsMap.value[o.categoryId] ?? 'Sin categoría' : '')
const toneOf  = (o) => (o.type === 'ingreso' ? 'text-income' : o.type === 'gasto' ? '' : 'text-aside')

const activeExtra = computed(() => [categoryId.value, bankId.value, repeat.value].filter(Boolean).length)
function clearExtra() { categoryId.value = ''; bankId.value = ''; repeat.value = '' }
function clearAll() { clearExtra(); text.value = ''; type.value = '' }

const filtered = computed(() => expandTransactions(allTx.value, year.value, month.value).filter((o) => {
  if (type.value === 'aparte' ? !['ahorro', 'inversion'].includes(o.type) : type.value && o.type !== type.value) return false
  if (categoryId.value && o.categoryId !== Number(categoryId.value)) return false
  if (bankId.value && o.bankId !== Number(bankId.value)) return false
  if (repeat.value === 'unico' && o.periodicity !== 'unico') return false
  if (repeat.value === 'fijo' && o.periodicity === 'unico') return false
  return matchesSearch(o, text.value, { concept: nameOf(o), category: catsMap.value[o.categoryId] })
}))
const groups = computed(() => groupByDay(filtered.value))
const net    = computed(() => filtered.value.reduce((s, o) => s + signed(o), 0))

const dayFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
function dayLabel(iso) {
  const label = dayFmt.format(new Date(iso + 'T00:00:00'))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

// ── Deslizar una fila para ver Editar y Borrar; tocarla la edita ──────────
const ACTIONS_WIDTH = 160
const rowKey  = (o) => `${o.id}-${o.date}`
const swiped  = ref(null)
const drag    = ref(null) // { key, x0, y0, dx, horizontal }

function offsetOf(o) {
  const key = rowKey(o)
  if (drag.value?.key === key && drag.value.horizontal) {
    const base = swiped.value === key ? -ACTIONS_WIDTH : 0
    return Math.min(0, Math.max(-ACTIONS_WIDTH, base + drag.value.dx))
  }
  return swiped.value === key ? -ACTIONS_WIDTH : 0
}

function touchStart(e, o) {
  const t = e.touches[0]
  drag.value = { key: rowKey(o), x0: t.clientX, y0: t.clientY, dx: 0, horizontal: null }
}
function touchMove(e) {
  const d = drag.value
  if (!d) return
  const t = e.touches[0]
  const dx = t.clientX - d.x0, dy = t.clientY - d.y0
  if (d.horizontal === null && Math.hypot(dx, dy) > 8) d.horizontal = Math.abs(dx) > Math.abs(dy)
  if (d.horizontal) d.dx = dx
}
// A swipe can end in a click on some browsers; ignore only one that comes right after it.
let swipedAt = 0
function touchEnd(o) {
  const d = drag.value
  drag.value = null
  if (!d?.horizontal) return
  swipedAt = Date.now()
  const key = rowKey(o)
  const open = swiped.value === key
  swiped.value = (open ? d.dx < 40 : d.dx < -50) ? key : null
}

function tap(o) {
  if (Date.now() - swipedAt < 350) return
  if (swiped.value) { swiped.value = null; return }
  sheet.edit(o)
}

function act(action, o) {
  swiped.value = null
  if (action === 'edit') sheet.edit(o)
  else sheet.remove(o)
}

async function loadData() {
  ;[allTx.value, banks.value, categories.value, concepts.value] = await Promise.all([
    db.transactions.getAll(), db.banks.getAll(), db.categories.getAll(), db.concepts.getAll(),
  ])
}

let stop
onMounted(() => { loadData(); stop = onDataChange(loadData) })
onUnmounted(() => stop?.())
</script>
