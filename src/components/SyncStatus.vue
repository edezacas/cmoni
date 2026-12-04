<template>
  <RouterLink
    to="/copia"
    class="inline-flex items-center gap-1.5 min-h-11 text-[13px] no-underline"
    :class="tone"
  >
    <AppIcon :name="icon" :size="15" :stroke="2.2" />{{ label }}
  </RouterLink>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { RouterLink } from 'vue-router'
import { useBackup } from '../composables/useBackup.js'
import { fmt } from '../utils.js'
import AppIcon from './AppIcon.vue'

const { state } = useBackup()
const hasAppKey = !!import.meta.env.VITE_DROPBOX_APP_KEY

// "hace 2 min" has to move on by itself while the app stays open.
const now = ref(new Date())
let timer
onMounted(() => { timer = setInterval(() => { now.value = new Date() }, 30000) })
onUnmounted(() => clearInterval(timer))

const status = computed(() => {
  const s = state.value
  if (!hasAppKey || !s.connected) return { label: 'Solo en este dispositivo', icon: 'alert', tone: 'text-warn-ink' }
  if (s.warning && s.warning !== 'notConnected') return { label: 'Revisar la copia', icon: 'alert', tone: 'text-accent-ink font-bold' }
  if (s.busy) return { label: 'Copiando…', icon: 'cloud', tone: 'text-muted' }
  if (s.lastBackup) return { label: `Copiado ${fmt.ago(s.lastBackup, now.value)}`, icon: 'check', tone: 'text-income' }
  return { label: 'Copia pendiente', icon: 'cloud', tone: 'text-muted' }
})
const label = computed(() => status.value.label)
const icon  = computed(() => status.value.icon)
const tone  = computed(() => status.value.tone)
</script>
