import {computed, ref} from 'vue'
import {backup} from '../db.js'

// ── Singleton: the backup service's state, made reactive ─────────────────────
const changes = ref(0)
backup.subscribe(() => changes.value++)

const state = computed(() => {
  changes.value
  return {
    connected:  backup.connected,
    busy:       backup.busy,
    warning:    backup.warning,
    lastBackup: backup.lastBackup,
    lastError:  backup.lastError,
  }
})

export function useBackup() {
  return {backup, state}
}
