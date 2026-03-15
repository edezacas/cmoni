<template>
  <form class="flex flex-col gap-4" @submit.prevent="handleSubmit">

    <div class="grid grid-cols-2 gap-4">
      <div class="flex flex-col gap-1.5">
        <label class="text-sm font-semibold text-slate-800">Tipo *</label>
        <select v-model="form.type" class="input" required @change="onTypeChange">
          <option v-for="(v, k) in TYPES" :key="k" :value="k">{{ v.label }}</option>
        </select>
      </div>
      <div class="flex flex-col gap-1.5">
        <label class="text-sm font-semibold text-slate-800">Categoría *</label>
        <select v-model="form.categoryId" class="input" required @change="form.conceptId = ''">
          <option value="">— Seleccionar —</option>
          <option v-for="c in filteredCategories" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
    </div>

    <div class="flex flex-col gap-1.5">
      <label class="text-sm font-semibold text-slate-800">Concepto *</label>
      <select v-if="filteredConcepts.length > 0" v-model="form.conceptId" class="input" required>
        <option value="">— Seleccionar —</option>
        <option v-for="co in filteredConcepts" :key="co.id" :value="co.id">{{ co.name }}</option>
      </select>
      <p v-else-if="form.categoryId" class="text-sm text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
        Esta categoría no tiene conceptos. Configúralos en <strong>Categorías</strong>.
      </p>
      <p v-else class="text-sm text-slate-400 bg-slate-50 rounded-lg px-3 py-2">
        Selecciona una categoría para elegir el concepto.
      </p>
    </div>

    <div class="grid grid-cols-2 gap-4">
      <div class="flex flex-col gap-1.5">
        <label class="text-sm font-semibold text-slate-800">Importe (€) *</label>
        <input v-model.number="form.amount" type="number" class="input" required min="0.01" step="0.01">
      </div>
      <div class="flex flex-col gap-1.5">
        <label class="text-sm font-semibold text-slate-800">Periodicidad *</label>
        <div class="flex gap-2">
          <select v-model="form.periodicity" class="input" required>
            <option v-for="(v, k) in PERIODICITIES" :key="k" :value="k">{{ v }}</option>
          </select>
          <input
            v-if="form.periodicity !== 'unico'"
            v-model.number="form.periodicityMultiplier"
            type="number"
            class="input w-20 text-center"
            min="1"
            title="Multiplicador de periodicidad"
          >
        </div>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-4">
      <div class="flex flex-col gap-1.5">
        <label class="text-sm font-semibold text-slate-800">Fecha inicio *</label>
        <input v-model="form.date" type="date" class="input" required>
      </div>
      <div v-if="form.periodicity !== 'unico'" class="flex flex-col gap-1.5">
        <label class="text-sm font-semibold text-slate-800">Fecha fin (opcional)</label>
        <input v-model="form.endDate" type="date" class="input" :min="form.date">
      </div>
      <div v-else class="flex flex-col gap-1.5">
        <label class="text-sm font-semibold text-slate-800">Banco (opcional)</label>
        <select v-model="form.bankId" class="input">
          <option :value="null">— Sin banco —</option>
          <option v-for="b in banks" :key="b.id" :value="b.id">{{ b.name }}</option>
        </select>
      </div>
    </div>

    <!-- Repeats annually checkbox -->
    <div
      v-if="form.periodicity !== 'unico' && form.endDate"
      class="flex flex-col gap-1.5"
    >
      <div v-if="!sameYear" class="text-sm text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
        "Se repite cada año" solo está disponible cuando inicio y fin son del mismo año.
      </div>
      <label v-else class="flex items-center gap-2 cursor-pointer select-none">
        <input
          id="repeatsAnnually"
          v-model="form.repeatsAnnually"
          type="checkbox"
          class="w-4 h-4 rounded accent-indigo-500"
        >
        <span class="text-sm font-semibold text-slate-800">Se repite cada año</span>
      </label>
    </div>

    <div v-if="form.periodicity !== 'unico'" class="flex flex-col gap-1.5">
      <label class="text-sm font-semibold text-slate-800">Banco (opcional)</label>
      <select v-model="form.bankId" class="input">
        <option :value="null">— Sin banco —</option>
        <option v-for="b in banks" :key="b.id" :value="b.id">{{ b.name }}</option>
      </select>
    </div>

    <div class="flex flex-col gap-1.5">
      <label class="text-sm font-semibold text-slate-800">Notas (opcional)</label>
      <textarea v-model="form.notes" class="input" rows="2" placeholder="Cualquier anotación adicional…"></textarea>
    </div>

    <!-- Split buttons: shown when editing a recurring transaction -->
    <div v-if="showSplitButtons" class="flex flex-col gap-3 pt-2 border-t border-slate-200 mt-1">
      <div v-if="pendingFuture" class="flex flex-col gap-1.5">
        <label class="text-sm font-semibold text-slate-800">¿Desde cuándo aplica el cambio?</label>
        <input v-model="futureStartDate" type="date" class="input" required>
      </div>
      <div class="flex flex-wrap justify-end gap-2">
        <button type="button" class="btn btn-secondary" @click="$emit('cancel')">Cancelar</button>
        <button
          v-if="!pendingFuture"
          type="button"
          class="btn btn-secondary"
          :disabled="!canSubmit"
          @click="pendingFuture = true"
        >Solo futuras…</button>
        <button
          v-if="pendingFuture"
          type="button"
          class="btn btn-secondary"
          @click="pendingFuture = false"
        >← Atrás</button>
        <button
          v-if="pendingFuture"
          type="button"
          class="btn btn-primary"
          :disabled="!canSubmit || !futureStartDate"
          @click="submitFuture"
        >Confirmar</button>
        <button
          v-if="!pendingFuture"
          type="submit"
          class="btn btn-primary"
          :disabled="!canSubmit"
        >Guardar todas</button>
      </div>
    </div>

    <!-- Default single button: new transaction or editing a one-off -->
    <div v-else class="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200 mt-1">
      <button type="button" class="btn btn-secondary" @click="$emit('cancel')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="!canSubmit">
        {{ tx ? 'Guardar cambios' : 'Añadir movimiento' }}
      </button>
    </div>

  </form>
</template>

<script setup>
import { reactive, ref, computed, watch, watchEffect } from 'vue'
import { TYPES, PERIODICITIES } from '../constants.js'
import { todayISO } from '../utils.js'

const props = defineProps({
  tx:               { type: Object,  default: null },
  banks:            { type: Array,   default: () => [] },
  categories:       { type: Array,   default: () => [] },
  concepts:         { type: Array,   default: () => [] },
  showSplitButtons: { type: Boolean, default: false },
})
const emit = defineEmits(['submit', 'cancel'])

const pendingFuture   = ref(false)
const futureStartDate = ref(todayISO())

const form = reactive({
  type:                  props.tx?.type                  ?? 'gasto',
  categoryId:            props.tx?.categoryId            ?? '',
  conceptId:             props.tx?.conceptId             ?? '',
  amount:                props.tx?.amount                ?? '',
  periodicity:           props.tx?.periodicity           ?? 'mensual',
  periodicityMultiplier: props.tx?.periodicityMultiplier ?? 1,
  date:                  props.tx?.date                  ?? todayISO(),
  endDate:               props.tx?.endDate               ?? '',
  repeatsAnnually:       props.tx?.repeatsAnnually       ?? false,
  bankId:                props.tx?.bankId                ?? null,
  notes:                 props.tx?.notes                 ?? '',
})

// Clear endDate (and repeatsAnnually) when switching to one-off
watch(() => form.periodicity, (val) => {
  if (val === 'unico') { form.endDate = ''; form.repeatsAnnually = false }
})

// Reset repeatsAnnually if endDate is cleared or dates span different years
watchEffect(() => {
  if (!form.endDate) { form.repeatsAnnually = false; return }
  if (form.date && form.endDate && form.date.slice(0, 4) !== form.endDate.slice(0, 4)) {
    form.repeatsAnnually = false
  }
})

// True only when start and end are in the same calendar year
const sameYear = computed(() =>
  !form.endDate || !form.date || form.date.slice(0, 4) === form.endDate.slice(0, 4)
)

const filteredCategories = computed(() =>
  props.categories.filter((c) => c.type === form.type)
)

const filteredConcepts = computed(() =>
  props.concepts.filter((co) => co.category_id === Number(form.categoryId))
)

const canSubmit = computed(() =>
  !!form.categoryId && (filteredConcepts.value.length === 0 || !!form.conceptId)
)

function onTypeChange() {
  form.categoryId = ''
  form.conceptId  = ''
}

function buildData() {
  return {
    type:                  form.type,
    categoryId:            form.categoryId ? Number(form.categoryId) : null,
    conceptId:             form.conceptId  ? Number(form.conceptId)  : null,
    amount:                Number(form.amount),
    periodicity:           form.periodicity,
    periodicityMultiplier: form.periodicity !== 'unico' ? (Number(form.periodicityMultiplier) || 1) : 1,
    date:                  form.date,
    endDate:               form.periodicity !== 'unico' && form.endDate ? form.endDate : null,
    repeatsAnnually:       form.periodicity !== 'unico' && !!form.endDate && sameYear.value ? form.repeatsAnnually : false,
    bankId:                form.bankId ? Number(form.bankId) : null,
    notes:                 form.notes.trim(),
  }
}

function handleSubmit() {
  emit('submit', { data: buildData(), scope: 'all' })
}

function submitFuture() {
  emit('submit', { data: buildData(), scope: 'future', startDate: futureStartDate.value })
}
</script>
