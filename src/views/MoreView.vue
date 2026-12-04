<template>
  <div class="flex flex-col gap-5">
    <h1 class="page-title">Más</h1>
    <ul class="border-t border-line">
      <li v-for="l in LINKS" :key="l.to" class="border-b border-line">
        <RouterLink :to="l.to" class="flex items-center gap-3 min-h-[60px] text-ink no-underline">
          <AppIcon :name="l.icon" :size="22" class="text-muted" />
          <span class="flex-1">
            <span class="block text-[16px]">{{ l.label }}</span>
            <span class="block text-[13px] text-muted">{{ l.hint }}</span>
          </span>
          <AppIcon name="right" :size="18" class="text-muted" />
        </RouterLink>
      </li>
    </ul>
    <section aria-labelledby="theme-title">
      <h2 id="theme-title" class="section-title mb-2">Tema</h2>
      <div role="group" aria-labelledby="theme-title" class="grid grid-cols-3 gap-1 p-1 rounded-xl bg-field md:max-w-sm">
        <button
          v-for="t in THEMES" :key="t.value" type="button"
          class="h-10 rounded-[9px] text-sm transition-colors"
          :class="pref === t.value ? 'bg-ink text-on-ink font-bold' : 'text-ink font-medium hover:bg-surface/60'"
          :aria-pressed="pref === t.value"
          @click="setPref(t.value)"
        >{{ t.label }}</button>
      </div>
      <p class="text-[13px] text-muted mt-2">Automático sigue el ajuste del sistema. Se guarda solo en este dispositivo.</p>
    </section>
    <SyncStatus />
    <p class="text-xs text-muted">cMoni · versión {{ appVersion }}</p>
  </div>
</template>

<script setup>
import { RouterLink } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import SyncStatus from '../components/SyncStatus.vue'
import { useTheme } from '../composables/useTheme.js'

const { pref, setPref } = useTheme()
const THEMES = [
  { value: 'auto',  label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark',  label: 'Oscuro' },
]

const appVersion = __APP_VERSION__
const LINKS = [
  { to: '/bancos',     icon: 'bank',  label: 'Bancos',             hint: 'Tus cuentas y su color' },
  { to: '/categorias', icon: 'tag',   label: 'Categorías',         hint: 'Categorías y conceptos de cada tipo' },
  { to: '/copia',      icon: 'cloud', label: 'Copia de seguridad', hint: 'Dropbox y ficheros' },
]
</script>
