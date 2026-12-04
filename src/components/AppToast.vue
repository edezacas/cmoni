<template>
  <Teleport to="body">
    <div
      class="fixed left-4 right-4 md:left-auto md:right-6 bottom-[calc(96px+env(safe-area-inset-bottom))] md:bottom-6
             flex flex-col items-center md:items-end gap-2 z-[1000] pointer-events-none"
      aria-live="polite"
    >
      <TransitionGroup name="toast">
        <div
          v-for="t in toasts"
          :key="t.id"
          :role="t.type === 'error' ? 'alert' : undefined"
          class="flex items-center gap-2.5 min-h-12 pl-4 pr-2 py-1.5 rounded-xl text-[15px] font-medium
                 shadow-[0_8px_24px_rgba(0,0,0,0.18)] max-w-sm w-full md:w-auto pointer-events-auto"
          :class="t.type === 'error' ? 'bg-accent-strong text-white' : 'bg-toast text-white'"
        >
          <AppIcon :name="t.type === 'error' ? 'alert' : 'check'" :size="18" :stroke="2.2"
                   class="shrink-0" :class="t.type === 'success' ? 'text-[#7FE0A6]' : ''" />
          <span class="flex-1 py-1.5">{{ t.message }}</span>
          <button v-if="t.action" class="min-h-11 px-3 rounded-lg font-bold text-[#FFB38F] hover:bg-white/10"
                  @click="run(t)">{{ t.action.label }}</button>
          <button class="w-10 h-10 grid place-items-center rounded-lg text-white/60 hover:bg-white/10 shrink-0"
                  aria-label="Cerrar aviso" @click="remove(t.id)">
            <AppIcon name="close" :size="16" :stroke="2" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup>
import { useToast } from '../composables/useToast.js'
import AppIcon from './AppIcon.vue'

const { toasts, remove } = useToast()

function run(t) {
  remove(t.id)
  t.action.run()
}
</script>
