<template>
  <div class="flex items-center -ml-3">
    <button class="btn btn-ghost btn-icon" aria-label="Periodo anterior" @click="step(-1)">
      <AppIcon name="left" :size="20" :stroke="2" />
    </button>
    <label class="relative">
      <span class="sr-only">Mes</span>
      <select :value="month" class="pick font-bold" :class="big ? 'text-[22px]' : 'text-base'"
              @change="emit('update:month', Number($event.target.value))">
        <option v-for="(m, i) in MONTHS" :key="i" :value="i + 1">{{ m }}</option>
        <option :value="0">Todo el año</option>
      </select>
    </label>
    <label class="relative">
      <span class="sr-only">Año</span>
      <select :value="year" class="pick text-muted" :class="big ? 'text-[22px]' : 'text-base'"
              @change="emit('update:year', Number($event.target.value))">
        <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
      </select>
    </label>
    <button class="btn btn-ghost btn-icon" aria-label="Periodo siguiente" @click="step(1)">
      <AppIcon name="right" :size="20" :stroke="2" />
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { MONTHS } from '../constants.js'
import AppIcon from './AppIcon.vue'

const props = defineProps({
  year:  { type: Number, required: true },
  month: { type: Number, required: true }, // 0 = the whole year
  big:   { type: Boolean, default: false },
})
const emit = defineEmits(['update:year', 'update:month'])

const years = computed(() => {
  const now = new Date().getFullYear()
  const from = Math.min(2026, props.year)
  const to = Math.max(now + 5, props.year)
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
})

// Steps a month, or a year when the whole year is shown.
function step(delta) {
  if (props.month === 0) return emit('update:year', props.year + delta)
  const m = props.month + delta
  if (m < 1)  { emit('update:year', props.year - 1); emit('update:month', 12) }
  else if (m > 12) { emit('update:year', props.year + 1); emit('update:month', 1) }
  else emit('update:month', m)
}
</script>

<style scoped>
@reference "../assets/styles.css";
.pick { @apply appearance-none bg-transparent border-0 h-11 px-1.5 cursor-pointer rounded-lg hover:bg-wash focus:outline-none; font-family: inherit; field-sizing: content; }
</style>
