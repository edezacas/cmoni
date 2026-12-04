<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-[500] flex items-end md:items-center justify-center md:p-6"
      @click.self="dismissable && $emit('close')"
    >
      <div class="sheet-overlay absolute inset-0 bg-ink/45 pointer-events-none" aria-hidden="true"></div>
      <div
        ref="box"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        tabindex="-1"
        class="sheet-box relative bg-paper w-full md:w-[min(560px,100%)] max-h-[92dvh] overflow-y-auto
               rounded-t-[20px] md:rounded-[20px] shadow-[0_-10px_30px_rgba(0,0,0,0.12)] md:shadow-[0_20px_50px_rgba(0,0,0,0.18)]
               pb-[max(1.5rem,env(safe-area-inset-bottom))] focus:outline-none"
      >
        <div class="md:hidden w-10 h-[5px] rounded-full bg-[#D0D0CC] mx-auto mt-2.5" aria-hidden="true"></div>
        <div class="flex items-center justify-between gap-3 px-5 md:px-6 pt-3 md:pt-5 pb-1 sticky top-0 bg-paper z-10">
          <h2 :id="titleId" class="text-[22px] font-bold leading-tight">{{ title }}</h2>
          <button class="btn btn-ghost btn-icon -mr-2.5 text-muted" aria-label="Cerrar" @click="$emit('close')">
            <AppIcon name="close" :size="20" :stroke="2" />
          </button>
        </div>
        <div class="px-5 md:px-6 pt-3">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, onMounted, onUnmounted, useId } from 'vue'
import AppIcon from './AppIcon.vue'

defineProps({
  title:       { type: String,  required: true },
  // A form being filled in should not vanish with a stray tap outside it.
  dismissable: { type: Boolean, default: true },
})
const emit = defineEmits(['close'])

const titleId = useId()
const box     = ref(null)
let returnFocus = null

function onKeydown(e) {
  if (e.key === 'Escape') { e.stopPropagation(); emit('close') }
}

onMounted(() => {
  returnFocus = document.activeElement
  document.addEventListener('keydown', onKeydown)
  document.body.style.overflow = 'hidden'
  const first = box.value.querySelector('[autofocus]')
  ;(first ?? box.value).focus({ preventScroll: true })
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
  returnFocus?.focus?.({ preventScroll: true })
})
</script>
