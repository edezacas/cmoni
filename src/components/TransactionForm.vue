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
        <label class="text-sm font-semibold text-slate-800">Fecha *</label>
        <input v-model="form.date" type="date" class="input" required>
      </div>
      <div class="flex flex-col gap-1.5">
        <label class="text-sm font-semibold text-slate-800">Banco (opcional)</label>
        <select v-model="form.bankId" class="input">
          <option :value="null">— Sin banco —</option>
          <option v-for="b in banks" :key="b.id" :value="b.id">{{ b.name }}</option>
        </select>
      </div>
    </div>

    <div class="flex flex-col gap-1.5">
      <label class="text-sm font-semibold text-slate-800">Notas (opcional)</label>
      <textarea v-model="form.notes" class="input" rows="2" placeholder="Cualquier anotación adicional…"></textarea>
    </div>

    <div class="flex justify-end gap-2 pt-2 border-t border-slate-200 mt-1">
      <button type="button" class="btn btn-secondary" @click="$emit('cancel')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="!canSubmit">
        {{ tx ? 'Guardar cambios' : 'Añadir movimiento' }}
      </button>
    </div>

  </form>
</template>

<script setup>
import { reactive, computed } from 'vue'
import { TYPES, PERIODICITIES } from '../constants.js'
import { todayISO } from '../utils.js'

const props = defineProps({
  tx:         { type: Object, default: null },
  banks:      { type: Array,  default: () => [] },
  categories: { type: Array,  default: () => [] },
  concepts:   { type: Array,  default: () => [] },
})
const emit = defineEmits(['submit', 'cancel'])

const form = reactive({
  type:                 props.tx?.type                 ?? 'gasto',
  categoryId:           props.tx?.categoryId           ?? '',
  conceptId:            props.tx?.conceptId            ?? '',
  amount:               props.tx?.amount               ?? '',
  periodicity:          props.tx?.periodicity          ?? 'mensual',
  periodicityMultiplier: props.tx?.periodicityMultiplier ?? 1,
  date:                 props.tx?.date                 ?? todayISO(),
  bankId:               props.tx?.bankId               ?? null,
  notes:                props.tx?.notes                ?? '',
})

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

function handleSubmit() {
  emit('submit', {
    type:                 form.type,
    categoryId:           form.categoryId ? Number(form.categoryId) : null,
    conceptId:            form.conceptId  ? Number(form.conceptId)  : null,
    amount:               Number(form.amount),
    periodicity:          form.periodicity,
    periodicityMultiplier: form.periodicity !== 'unico' ? (Number(form.periodicityMultiplier) || 1) : 1,
    date:                 form.date,
    bankId:               form.bankId ? Number(form.bankId) : null,
    notes:                form.notes.trim(),
  })
}
</script>
