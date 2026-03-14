<template>
  <!-- Only render when the user has more than one role -->
  <div v-if="isMultiRole" class="px-3 pb-2">
    <label class="block text-xs text-slate-400 mb-1 font-medium uppercase tracking-wide">
      Rol activo
    </label>
    <select
      :value="activeRole"
      class="w-full text-sm border border-slate-200 rounded-md px-2 py-1.5
             bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer"
      @change="handleChange"
    >
      <option v-for="role in roles" :key="role" :value="role">
        {{ roleLabel(role) }}
      </option>
    </select>
  </div>
</template>

<script setup>
import { useAuth } from '../composables/useAuth.js'

const { roles, activeRole, isMultiRole, setActiveRole } = useAuth()

const ROLE_LABELS = {
  user:       'Usuario',
  superadmin: 'Superadmin',
}

function roleLabel(role) {
  return ROLE_LABELS[role] ?? role
}

function handleChange(e) {
  setActiveRole(e.target.value)
}
</script>
