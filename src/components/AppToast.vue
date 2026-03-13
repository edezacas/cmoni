<template>
  <Teleport to="body">
    <div class="fixed bottom-6 right-6 flex flex-col gap-2 z-[1000] pointer-events-none" aria-live="polite">
      <TransitionGroup name="toast">
        <div
          v-for="t in toasts"
          :key="t.id"
          class="px-5 py-3 rounded-lg text-sm font-medium text-white shadow-xl max-w-xs pointer-events-auto cursor-pointer"
          :class="{
            'bg-emerald-500': t.type === 'success',
            'bg-red-500':     t.type === 'error',
            'bg-indigo-500':  t.type === 'info',
          }"
          @click="remove(t.id)"
        >
          {{ t.message }}
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup>
import { useToast } from '../composables/useToast.js'
const { toasts, remove } = useToast()
</script>
