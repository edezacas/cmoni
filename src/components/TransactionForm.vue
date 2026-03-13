<template>
  <form class="form" @submit.prevent="handleSubmit">

    <div class="form-row">
      <div class="form-group">
        <label>Tipo *</label>
        <select v-model="form.type" class="input" required @change="form.categoryId = ''">
          <option v-for="(v, k) in TYPES" :key="k" :value="k">{{ v.label }}</option>
        </select>
      </div>
      <div class="form-group">
        <label>Categoría *</label>
        <select v-model="form.categoryId" class="input" required>
          <option value="">— Seleccionar —</option>
          <option v-for="c in filteredCategories" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
    </div>

    <div class="form-group">
      <label>Concepto *</label>
      <input
        v-model="form.concept"
        type="text" class="input" required
        placeholder="Ej: Hipoteca, Sueldo enero…"
      >
    </div>

    <div class="form-row">
      <div class="form-group">
        <label>Importe (€) *</label>
        <input v-model.number="form.amount" type="number" class="input" required min="0.01" step="0.01">
      </div>
      <div class="form-group">
        <label>Periodicidad *</label>
        <select v-model="form.periodicity" class="input" required>
          <option v-for="(v, k) in PERIODICITIES" :key="k" :value="k">{{ v }}</option>
        </select>
      </div>
    </div>

    <div class="form-row">
      <div class="form-group">
        <label>Fecha *</label>
        <input v-model="form.date" type="date" class="input" required>
      </div>
      <div class="form-group">
        <label>Banco (opcional)</label>
        <select v-model="form.bankId" class="input">
          <option :value="null">— Sin banco —</option>
          <option v-for="b in banks" :key="b.id" :value="b.id">{{ b.name }}</option>
        </select>
      </div>
    </div>

    <div class="form-group">
      <label>Notas (opcional)</label>
      <textarea v-model="form.notes" class="input" rows="2" placeholder="Cualquier anotación adicional…"></textarea>
    </div>

    <div class="form-actions">
      <button type="button" class="btn btn-secondary" @click="$emit('cancel')">Cancelar</button>
      <button type="submit" class="btn btn-primary">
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
})
const emit = defineEmits(['submit', 'cancel'])

const form = reactive({
  type:        props.tx?.type        ?? 'gasto',
  categoryId:  props.tx?.categoryId  ?? '',
  concept:     props.tx?.concept     ?? '',
  amount:      props.tx?.amount      ?? '',
  periodicity: props.tx?.periodicity ?? 'mensual',
  date:        props.tx?.date        ?? todayISO(),
  bankId:      props.tx?.bankId      ?? null,
  notes:       props.tx?.notes       ?? '',
})

const filteredCategories = computed(() =>
  props.categories.filter((c) => c.type === form.type)
)

function handleSubmit() {
  emit('submit', {
    type:        form.type,
    categoryId:  form.categoryId ? Number(form.categoryId) : null,
    concept:     form.concept.trim(),
    amount:      Number(form.amount),
    periodicity: form.periodicity,
    date:        form.date,
    bankId:      form.bankId ? Number(form.bankId) : null,
    notes:       form.notes.trim(),
  })
}
</script>
