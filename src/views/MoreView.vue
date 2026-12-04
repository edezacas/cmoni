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
    <SyncStatus />
    <p class="text-xs text-muted">cMoni · versión {{ appVersion }}</p>
  </div>
</template>

<script setup>
import { RouterLink } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import SyncStatus from '../components/SyncStatus.vue'

const appVersion = __APP_VERSION__
const LINKS = [
  { to: '/bancos',     icon: 'bank',  label: 'Bancos',             hint: 'Tus cuentas y su color' },
  { to: '/categorias', icon: 'tag',   label: 'Categorías',         hint: 'Categorías y conceptos de cada tipo' },
  { to: '/copia',      icon: 'cloud', label: 'Copia de seguridad', hint: 'Dropbox y ficheros' },
]
</script>
