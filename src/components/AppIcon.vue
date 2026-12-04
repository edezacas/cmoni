<template>
  <svg
    :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    :stroke-width="stroke" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
  >
    <path v-for="(d, i) in PATHS[name]" :key="i" :d="d" />
  </svg>
</template>

<script setup>
defineProps({
  name:   { type: String, required: true },
  size:   { type: [Number, String], default: 22 },
  stroke: { type: [Number, String], default: 1.8 },
})

// One stroke icon set for the whole app: 24×24, round caps.
const PATHS = {
  chart:   ['M4 19V9', 'M10 19V5', 'M16 19v-7', 'M22 19H2'],
  list:    ['M5 6h14', 'M5 12h14', 'M5 18h9'],
  plus:    ['M12 5v14', 'M5 12h14'],
  repeat:  ['M4 12a8 8 0 1 0 2.3-5.6', 'M4 4v4h4'],
  more:    ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
  left:    ['M15 6l-6 6 6 6'],
  right:   ['M9 6l6 6-6 6'],
  down:    ['M6 9l6 6 6-6'],
  check:   ['M5 12l5 5 9-10'],
  close:   ['M6 6l12 12', 'M18 6L6 18'],
  search:  ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M20 20l-4-4'],
  filter:  ['M4 7h16', 'M7 12h10', 'M10 17h4'],
  bank:    ['M3 10l9-6 9 6', 'M5 10v8', 'M10 10v8', 'M14 10v8', 'M19 10v8', 'M3 20h18'],
  tag:     ['M3 12V4h8l9 9-8 8-9-9z', 'M7.5 7.5h.01'],
  cloud:   ['M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9H7z'],
  alert:   ['M12 4l9 16H3l9-16z', 'M12 10v4', 'M12 17h.01'],
  trash:   ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13'],
}
</script>
