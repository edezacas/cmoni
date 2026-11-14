<template>
  <div class="flex min-h-screen bg-slate-100">

    <!-- ── Pantalla de carga inicial ──────────────────────────────────────── -->
    <div v-if="loading" class="min-h-screen flex flex-col items-center justify-center gap-3 text-slate-500">
      <span class="text-5xl leading-none">💰</span>
      <p>Cargando cMoni…</p>
    </div>

    <!-- ── Layout principal (solo si hay sesión) ──────────────────────────── -->
    <template v-else-if="isAuthenticated">

      <!-- Sidebar -->
      <nav
        class="fixed top-0 left-0 w-60 h-[100dvh] bg-white border-r border-slate-200
               flex flex-col z-[200] shadow-md transition-transform duration-[250ms]"
        :class="sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'"
      >
        <div class="flex items-center gap-3 px-5 py-5 border-b border-slate-200">
          <span class="text-[1.75rem] leading-none">💰</span>
          <span class="text-[1.05rem] font-bold text-indigo-500 tracking-tight">cMoni</span>
        </div>

        <ul class="list-none py-3 flex-1 overflow-y-auto">
          <li v-for="link in navLinks" :key="link.to">
            <RouterLink
              :to="link.to"
              class="flex items-center gap-3 px-[1.1rem] py-[0.7rem] my-[0.1rem] mx-[0.6rem]
                     text-slate-500 no-underline text-[0.9rem] font-medium rounded-md transition-colors
                     hover:bg-slate-100 hover:text-slate-800 hover:no-underline"
              exact-active-class="!bg-indigo-100 !text-indigo-600"
              @click="closeSidebar"
            >
              <span class="text-[1.1rem] shrink-0">{{ link.icon }}</span>
              <span>{{ link.label }}</span>
            </RouterLink>
          </li>
        </ul>

        <div class="border-t border-slate-200 pt-3 pb-4 flex flex-col gap-2 shrink-0">
          <p class="text-xs text-slate-500 overflow-hidden text-ellipsis whitespace-nowrap px-4 pb-1">
            {{ user?.email }}
          </p>
          <RoleSwitcher />
          <div class="px-4 flex flex-col gap-2">
          <button class="btn btn-sm btn-secondary" @click="handleExport">📤 Exportar</button>
          <label class="btn btn-sm btn-secondary cursor-pointer">
            📥 Importar
            <input type="file" accept=".json" class="hidden" @change="handleImport">
          </label>
          <button class="btn btn-sm btn-danger" @click="handleSignOut">Cerrar sesión</button>
          </div>
          <p class="text-[0.7rem] text-slate-400 text-center">v{{ appVersion }}</p>
        </div>
      </nav>

      <!-- Overlay móvil -->
      <div
        v-if="sidebarOpen"
        class="fixed inset-0 bg-black/40 z-[190] backdrop-blur-sm md:hidden"
        @click="closeSidebar"
      ></div>

      <!-- Header móvil -->
      <header class="flex md:hidden fixed top-0 left-0 right-0 h-[60px] bg-white
                     border-b border-slate-200 items-center gap-3 px-4 z-[150] shadow-sm">
        <button
          class="bg-transparent border-0 text-[1.4rem] cursor-pointer text-slate-800 p-1 leading-none"
          aria-label="Menú"
          @click="sidebarOpen = !sidebarOpen"
        >☰</button>
        <h1 class="text-base font-bold text-indigo-500">cMoni</h1>
      </header>

      <!-- Contenido principal -->
      <main class="ml-0 md:ml-60 flex-1 p-4 md:p-8 pt-[76px] md:pt-8 pb-12 max-w-[1280px] w-full">
        <RouterView />
      </main>

    </template>

    <!-- ── Vista pública (/auth) ──────────────────────────────────────────── -->
    <template v-else>
      <main class="flex-1">
        <RouterView />
      </main>
    </template>

    <AppToast />
  </div>
</template>

<script setup>
import { ref, watch, computed }               from 'vue'
import { RouterLink, RouterView, useRouter }  from 'vue-router'
import AppToast                               from './components/AppToast.vue'
import RoleSwitcher                           from './components/RoleSwitcher.vue'
import { useAuth }                            from './composables/useAuth.js'
import { useToast }                           from './composables/useToast.js'
import { seedInitialData, exportData as dbExport, importData as dbImport } from './db.js'

const router = useRouter()
const toast  = useToast()
const { user, loading, isAuthenticated, isSuperAdmin, activeRole, signOut } = useAuth()

const sidebarOpen = ref(false)
const appVersion  = __APP_VERSION__

const USER_LINKS = [
  { to: '/',            icon: '📊', label: 'Resumen'     },
  { to: '/movimientos', icon: '📋', label: 'Movimientos' },
  { to: '/bancos',      icon: '🏦', label: 'Bancos'      },
  { to: '/categorias',  icon: '🏷️', label: 'Categorías' },
]

const ADMIN_LINKS = [
  { to: '/admin', icon: '⚙️', label: 'Admin' },
]

const navLinks = computed(() =>
  isSuperAdmin.value ? ADMIN_LINKS : USER_LINKS
)

// Keep the current route consistent with the active role
watch(activeRole, (role) => {
  const path = router.currentRoute.value.path
  if (role === 'superadmin' && path !== '/admin') {
    router.push('/admin')
  } else if (role !== 'superadmin' && path === '/admin') {
    router.push('/')
  }
})

// Seed initial data the first time the user logs in
watch(user, async (newUser) => {
  if (newUser) await seedInitialData().catch(() => {})
}, { immediate: true })

function closeSidebar() { sidebarOpen.value = false }

async function handleSignOut() {
  await signOut()
  router.push('/auth')
}

async function handleExport() {
  const data = await dbExport()
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url  = URL.createObjectURL(blob)
  const a    = Object.assign(document.createElement('a'), {
    href: url,
    download: `cmoni-backup-${new Date().toISOString().split('T')[0]}.json`,
  })
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
  toast.success('Backup exportado correctamente')
}

async function handleImport(e) {
  const file = e.target.files[0]
  if (!file) return
  try {
    const json = JSON.parse(await file.text())
    if (!confirm('⚠️ Esto reemplazará TODOS los datos actuales. ¿Continuar?')) return
    await dbImport(json)
    toast.success('Datos importados correctamente')
    router.go(0)
  } catch (err) {
    toast.error('Error al importar: ' + err.message)
  } finally {
    e.target.value = ''
  }
}
</script>
