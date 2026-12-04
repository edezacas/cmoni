import { ref } from 'vue'

// Shared state at module level: one toast queue for the whole app.
const toasts = ref([])
let nextId = 0

export function useToast() {
  /** `action` is an optional { label, run } button, such as Deshacer. */
  function show(message, type = 'info', action = null) {
    const id = nextId++
    // One at a time: a new message replaces the one on screen.
    toasts.value = [{ id, message, type, action }]
    setTimeout(() => remove(id), action || type === 'error' ? 6000 : 3000)
  }

  function remove(id) {
    const idx = toasts.value.findIndex((t) => t.id === id)
    if (idx >= 0) toasts.value.splice(idx, 1)
  }

  return {
    toasts,
    remove,
    success: (msg, action) => show(msg, 'success', action),
    error:   (msg) => show(msg, 'error'),
    info:    (msg) => show(msg, 'info'),
  }
}
