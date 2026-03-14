<template>
  <div>
    <h1 class="text-2xl font-bold text-slate-800 mb-6">Panel de administración</h1>

    <!-- ── Metrics ──────────────────────────────────────────────────────────── -->
    <section class="grid grid-cols-2 gap-4 mb-8 max-w-sm">
      <div class="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-1 shadow-sm">
        <span class="text-3xl font-bold text-indigo-600">{{ metrics.userCount }}</span>
        <span class="text-sm text-slate-500">Usuarios</span>
      </div>
      <div class="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-1 shadow-sm">
        <span class="text-3xl font-bold text-indigo-600">{{ metrics.txCount }}</span>
        <span class="text-sm text-slate-500">Movimientos</span>
      </div>
    </section>

    <!-- ── Users table ──────────────────────────────────────────────────────── -->
    <section class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <h2 class="font-semibold text-slate-700">Usuarios</h2>
        <button class="btn btn-sm btn-secondary" @click="loadAll">↻ Recargar</button>
      </div>

      <div v-if="loadingData" class="p-8 text-center text-slate-400">Cargando…</div>

      <table v-else class="w-full text-sm">
        <thead class="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
          <tr>
            <th class="px-5 py-3 text-left font-medium">Email</th>
            <th class="px-5 py-3 text-left font-medium">Roles</th>
            <th class="px-5 py-3 text-left font-medium">Registro</th>
            <th class="px-5 py-3 text-right font-medium">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="u in users" :key="u.id" class="hover:bg-slate-50 transition-colors">
            <td class="px-5 py-3 text-slate-700 font-medium">{{ u.email }}</td>
            <td class="px-5 py-3">
              <div class="flex flex-wrap gap-1">
                <span
                  v-for="role in u.roles"
                  :key="role"
                  class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                  :class="role === 'superadmin' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'"
                >
                  {{ role }}
                </span>
              </div>
            </td>
            <td class="px-5 py-3 text-slate-400 text-xs">
              {{ fmt.date(u.created_at) }}
            </td>
            <td class="px-5 py-3 text-right">
              <button
                class="btn btn-sm"
                :class="hasSuperadmin(u) ? 'btn-danger' : 'btn-secondary'"
                :disabled="saving === u.id || u.id === user?.id"
                :title="u.id === user?.id ? 'No puedes modificar tu propio rol' : ''"
                @click="toggleSuperadmin(u)"
              >
                {{ hasSuperadmin(u) ? 'Quitar admin' : 'Hacer admin' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { db }             from '../db.js'
import { fmt }            from '../utils.js'
import { useToast }       from '../composables/useToast.js'
import { useAuth }        from '../composables/useAuth.js'

const toast       = useToast()
const { user }    = useAuth()
const users       = ref([])
const metrics     = ref({ userCount: 0, txCount: 0 })
const loadingData = ref(true)
const saving      = ref(null)

async function loadAll() {
  loadingData.value = true
  try {
    const [u, m] = await Promise.all([db.admin.getUsers(), db.admin.getMetrics()])
    users.value   = u
    metrics.value = m
  } catch (err) {
    toast.error('Error al cargar datos: ' + err.message)
  } finally {
    loadingData.value = false
  }
}

onMounted(loadAll)

function hasSuperadmin(u) {
  return u.roles.includes('superadmin')
}

async function toggleSuperadmin(u) {
  if (u.id === user.value?.id) return
  saving.value = u.id
  try {
    const newRoles = hasSuperadmin(u)
      ? u.roles.filter(r => r !== 'superadmin')
      : [...u.roles, 'superadmin']

    await db.admin.updateUserRoles(u.id, newRoles)
    u.roles = newRoles
    toast.success('Roles actualizados')
  } catch (err) {
    toast.error('Error al actualizar roles: ' + err.message)
  } finally {
    saving.value = null
  }
}
</script>
