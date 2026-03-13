<template>
  <Teleport to="body">
    <div
      class="modal-anim-overlay fixed inset-0 bg-slate-900/50 z-[500] flex items-center justify-center p-4"
      @click.self="$emit('close')"
    >
      <div class="modal-anim-box bg-white rounded-xl shadow-xl w-[min(580px,100%)] max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between px-6 py-[1.15rem] border-b border-slate-200 sticky top-0 bg-white z-10">
          <h2 class="text-[1.05rem] font-bold">{{ title }}</h2>
          <button
            class="bg-transparent border-0 text-[1.1rem] cursor-pointer text-slate-400 p-1 rounded
                   leading-none transition-colors hover:text-red-500 hover:bg-red-50"
            aria-label="Cerrar"
            @click="$emit('close')"
          >✕</button>
        </div>
        <div class="p-6">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'

defineProps({ title: { type: String, required: true } })
defineEmits(['close'])

function onKeydown(e) {
  if (e.key === 'Escape') document.dispatchEvent(new CustomEvent('modal:close'))
}
onMounted(()  => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))
</script>
