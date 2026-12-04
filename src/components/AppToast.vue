<template>
  <Teleport to="body">
    <div
      class="fixed left-4 right-4 md:left-auto md:right-6 bottom-[calc(96px+env(safe-area-inset-bottom))] md:bottom-6
             flex flex-col items-center md:items-end gap-2 z-[1000] pointer-events-none"
      aria-live="polite"
    >
      <TransitionGroup name="toast">
        <button
          v-for="t in toasts"
          :key="t.id"
          :role="t.type === 'error' ? 'alert' : undefined"
          class="flex items-center gap-2.5 min-h-11 px-4 py-2.5 rounded-xl text-[15px] font-medium
                 shadow-[0_8px_24px_rgba(0,0,0,0.18)] max-w-sm pointer-events-auto text-left"
          :class="t.type === 'error' ? 'bg-accent-ink text-white' : 'bg-ink text-white'"
          @click="remove(t.id)"
        >
          <AppIcon :name="t.type === 'error' ? 'alert' : 'check'" :size="18" :stroke="2.2"
                   :class="t.type === 'success' ? 'text-[#7FE0A6]' : ''" />
          {{ t.message }}
        </button>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup>
import { useToast } from '../composables/useToast.js'
import AppIcon from './AppIcon.vue'
const { toasts, remove } = useToast()
</script>
