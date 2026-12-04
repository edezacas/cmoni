import { ref } from 'vue'

// Estado compartido a nivel de módulo → singleton accesible desde cualquier componente
const toasts = ref([])
let nextId = 0

export function useToast() {
  function show(message, type = 'info') {
    const id = nextId++
    // One at a time: a new message replaces the one on screen.
    toasts.value = [{ id, message, type }]
    setTimeout(() => remove(id), type === 'error' ? 6000 : 3000)
  }

  function remove(id) {
    const idx = toasts.value.findIndex((t) => t.id === id)
    if (idx >= 0) toasts.value.splice(idx, 1)
  }

  return {
    toasts,
    remove,
    success: (msg) => show(msg, 'success'),
    error:   (msg) => show(msg, 'error'),
    info:    (msg) => show(msg, 'info'),
  }
}
