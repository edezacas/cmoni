<template>
  <form class="flex flex-col gap-5" novalidate @submit.prevent="handleSubmit">

    <div role="group" aria-label="Tipo" class="grid grid-cols-4 gap-1 p-1 rounded-xl bg-field">
      <button
        v-for="(v, k) in TYPES" :key="k" type="button"
        class="h-10 rounded-[9px] text-sm transition-colors"
        :class="form.type === k ? 'bg-ink text-white font-bold' : 'text-ink font-medium hover:bg-white/60'"
        :aria-pressed="form.type === k"
        @click="setType(k)"
      >{{ v.label }}</button>
    </div>

    <div>
      <label class="flex flex-col gap-0.5 border-b-2 pb-1 transition-colors"
             :class="amountError ? 'border-accent-ink' : 'border-accent'">
        <span class="label">Importe</span>
        <span class="flex items-baseline gap-1.5">
          <input
            v-model="amountText"
            class="num w-full min-w-0 bg-transparent border-0 p-0 text-[52px] leading-tight font-medium tracking-[-0.04em] focus:outline-none placeholder:text-[#C9C9C4]"
            inputmode="decimal" autocomplete="off" placeholder="0,00"
            :autofocus="!tx || undefined"
            :aria-invalid="!!amountError"
            aria-describedby="amount-error"
          >
          <span class="num text-3xl text-muted">€</span>
        </span>
      </label>
      <p v-if="amountError" id="amount-error" class="text-sm text-accent-ink mt-1.5">{{ amountError }}</p>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-2">
      <span class="label">Concepto · recientes</span>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="r in recent" :key="r.conceptId" type="button"
          class="h-11 px-4 rounded-full border text-[15px] transition-colors"
          :class="form.conceptId === r.conceptId
            ? 'border-2 border-accent bg-accent-wash text-accent-deep font-bold'
            : 'border-line bg-white text-ink hover:bg-wash'"
          :aria-pressed="form.conceptId === r.conceptId"
          @click="pickRecent(r)"
        >{{ conceptName(r.conceptId) }}</button>
      </div>
    </div>

    <div class="flex flex-col border-t border-line">
      <label class="row">
        <span class="text-muted">Categoría</span>
        <select v-model="form.categoryId" class="row-select" @change="form.conceptId = ''">
          <option value="" disabled>Elegir</option>
          <option v-for="c in filteredCategories" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </label>
      <label v-if="filteredConcepts.length" class="row">
        <span class="text-muted">Concepto</span>
        <select v-model="form.conceptId" class="row-select">
          <option value="" disabled>Elegir</option>
          <option v-for="co in filteredConcepts" :key="co.id" :value="co.id">{{ co.name }}</option>
        </select>
      </label>
      <p v-else-if="form.categoryId" class="row text-sm text-muted">
        Esta categoría no tiene conceptos.
        <RouterLink to="/categorias" class="font-bold shrink-0" @click="$emit('cancel')">Añadirlos</RouterLink>
      </p>
      <label class="row">
        <span class="text-muted">{{ form.periodicity === 'unico' ? 'Fecha' : 'Desde' }}</span>
        <input v-model="form.date" type="date" class="row-select" required>
      </label>
      <label class="row">
        <span class="text-muted">Banco</span>
        <select v-model="form.bankId" class="row-select">
          <option :value="null">Sin banco</option>
          <option v-for="b in banks" :key="b.id" :value="b.id">{{ b.name }}</option>
        </select>
      </label>
      <label class="row">
        <span class="text-muted">Repetir</span>
        <select v-model="form.periodicity" class="row-select">
          <option v-for="(label, k) in REPEAT" :key="k" :value="k">{{ label }}</option>
        </select>
      </label>
      <template v-if="form.periodicity !== 'unico'">
        <label class="row">
          <span class="text-muted">Cada</span>
          <span class="flex items-center gap-2">
            <input v-model.number="form.periodicityMultiplier" type="number" min="1" inputmode="numeric"
                   class="num w-16 h-9 rounded-lg bg-field text-center text-[15px] focus:outline-none focus:bg-white focus:ring-2 focus:ring-ink">
            <span>{{ UNITS[form.periodicity][form.periodicityMultiplier > 1 ? 1 : 0] }}</span>
          </span>
        </label>
        <label class="row">
          <span class="text-muted">Hasta</span>
          <input v-model="form.endDate" type="date" class="row-select" :min="form.date">
        </label>
        <label v-if="form.endDate && sameYear" class="row cursor-pointer">
          <span class="text-muted">Se repite cada año</span>
          <input v-model="form.repeatsAnnually" type="checkbox" class="w-5 h-5 accent-ink">
        </label>
      </template>
      <label class="row">
        <span class="text-muted">Notas</span>
        <input v-model="form.notes" type="text" class="row-select placeholder:text-[#9A9A96]" placeholder="Opcional">
      </label>
    </div>

    <div class="flex flex-col gap-2 pt-1">
      <button type="submit" class="btn btn-primary h-14 text-[17px] rounded-[14px]">
        {{ tx ? 'Guardar cambios' : `Guardar ${TYPES[form.type].label.toLowerCase()}` }}
      </button>
      <p v-if="missing" class="text-sm text-muted text-center">{{ missing }}</p>
      <button v-if="tx && deletable" type="button" class="btn btn-ghost text-accent-ink" @click="$emit('delete')">
        <AppIcon name="trash" :size="18" />Eliminar
      </button>
    </div>
  </form>
</template>

<script setup>
import { reactive, ref, computed, watch, watchEffect } from 'vue'
import { RouterLink } from 'vue-router'
import { TYPES } from '../constants.js'
import { todayISO, fmt } from '../utils.js'
import { parseAmount, recentConcepts } from '../summary.js'
import AppIcon from './AppIcon.vue'

const props = defineProps({
  tx:           { type: Object,  default: null },
  banks:        { type: Array,   default: () => [] },
  categories:   { type: Array,   default: () => [] },
  concepts:     { type: Array,   default: () => [] },
  transactions: { type: Array,   default: () => [] },
  deletable:    { type: Boolean, default: false },
})
const emit = defineEmits(['submit', 'cancel', 'delete', 'type'])

const REPEAT = { unico: 'No se repite', diario: 'Cada día', semanal: 'Cada semana', mensual: 'Cada mes', anual: 'Cada año' }
const UNITS  = { diario: ['día', 'días'], semanal: ['semana', 'semanas'], mensual: ['mes', 'meses'], anual: ['año', 'años'] }

const form = reactive({
  type:                  props.tx?.type                  ?? 'gasto',
  categoryId:            props.tx?.categoryId            ?? '',
  conceptId:             props.tx?.conceptId             ?? '',
  periodicity:           props.tx?.periodicity           ?? 'unico',
  periodicityMultiplier: props.tx?.periodicityMultiplier ?? 1,
  date:                  props.tx?.date                  ?? todayISO(),
  endDate:               props.tx?.endDate               ?? '',
  repeatsAnnually:       props.tx?.repeatsAnnually       ?? false,
  bankId:                props.tx?.bankId                ?? null,
  notes:                 props.tx?.notes                 ?? '',
})
const amountText = ref(props.tx ? fmt.amount(props.tx.amount).replace(/\./g, '') : '')
const tried      = ref(false)

watch(() => form.type, (t) => emit('type', t), { immediate: true })

// A one-off has no end; a range that repeats every year needs both ends in one year.
watch(() => form.periodicity, (val) => {
  if (val === 'unico') { form.endDate = ''; form.repeatsAnnually = false }
})
const sameYear = computed(() => !form.endDate || form.date.slice(0, 4) === form.endDate.slice(0, 4))
watchEffect(() => { if (!form.endDate || !sameYear.value) form.repeatsAnnually = false })

const amount = computed(() => parseAmount(amountText.value))
const amountError = computed(() => {
  // Only after trying to save: a message appearing earlier would grow the sheet
  // upwards and move whatever the user was about to tap.
  if (!tried.value) return ''
  if (!amountText.value.trim()) return 'Escribe el importe.'
  if (Number.isNaN(amount.value) || amount.value <= 0) return 'No es un importe válido. Escríbelo así: 12,50'
  return ''
})

const filteredCategories = computed(() => props.categories.filter((c) => c.type === form.type))
const filteredConcepts   = computed(() => props.concepts.filter((co) => co.category_id === Number(form.categoryId)))
const recent = computed(() => (props.tx ? [] : recentConcepts(props.transactions, form.type, 6)))
const conceptName = (id) => props.concepts.find((co) => co.id === id)?.name ?? '—'

const missing = computed(() => {
  if (!tried.value) return ''
  const gaps = []
  if (amountError.value) gaps.push('el importe')
  if (!form.categoryId) gaps.push('la categoría')
  else if (filteredConcepts.value.length && !form.conceptId) gaps.push('el concepto')
  return gaps.length ? `Falta ${gaps.join(' y ')}.` : ''
})

function setType(t) {
  if (form.type === t) return
  form.type = t
  form.categoryId = ''
  form.conceptId  = ''
}

function pickRecent(r) {
  form.categoryId = r.categoryId ?? ''
  form.conceptId  = r.conceptId
  if (r.bankId) form.bankId = r.bankId
}

function handleSubmit() {
  tried.value = true
  if (missing.value) return
  const recurring = form.periodicity !== 'unico'
  emit('submit', {
    type:                  form.type,
    categoryId:            form.categoryId ? Number(form.categoryId) : null,
    conceptId:             form.conceptId  ? Number(form.conceptId)  : null,
    amount:                amount.value,
    periodicity:           form.periodicity,
    periodicityMultiplier: recurring ? (Number(form.periodicityMultiplier) || 1) : 1,
    date:                  form.date,
    endDate:               recurring && form.endDate ? form.endDate : null,
    repeatsAnnually:       recurring && !!form.endDate && sameYear.value ? form.repeatsAnnually : false,
    bankId:                form.bankId ? Number(form.bankId) : null,
    notes:                 form.notes.trim(),
  })
}
</script>

<style scoped>
@reference "../assets/styles.css";
.row { @apply flex items-center justify-between gap-4 min-h-[52px] border-b border-line text-[15px]; }
.row-select {
  @apply bg-transparent border-0 text-right text-ink min-w-0 max-w-[60%] h-11 focus:outline-none cursor-pointer;
  font-family: inherit;
  text-align-last: right;
}
</style>
