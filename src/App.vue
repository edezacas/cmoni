<template>
  <div class="layout">

    <!-- ── Pantalla de carga inicial ──────────────────────────────────────── -->
    <div v-if="loading" class="init-loading">
      <span class="logo">💰</span>
      <p>Cargando cMoni…</p>
    </div>

    <!-- ── Layout principal (solo si hay sesión) ──────────────────────────── -->
    <template v-else-if="isAuthenticated">

      <nav class="sidebar" :class="{ open: sidebarOpen }">
        <div class="sidebar-header">
          <span class="logo">💰</span>
          <span class="logo-text">cMoni</span>
        </div>

        <ul class="nav-links">
          <li v-for="link in navLinks" :key="link.to">
            <RouterLink :to="link.to" class="nav-link" @click="closeSidebar">
              <span class="nav-icon">{{ link.icon }}</span>
              <span>{{ link.label }}</span>
            </RouterLink>
          </li>
        </ul>

        <div class="sidebar-footer">
          <p class="user-email">{{ user?.email }}</p>
          <button class="btn btn-sm btn-secondary" @click="handleExport">📤 Exportar</button>
          <label class="btn btn-sm btn-secondary" style="cursor:pointer">
            📥 Importar
            <input type="file" accept=".json" style="display:none" @change="handleImport">
          </label>
          <button class="btn btn-sm btn-danger" @click="handleSignOut">Cerrar sesión</button>
        </div>
      </nav>

      <div class="overlay" :class="{ active: sidebarOpen }" @click="closeSidebar"></div>

      <header class="mobile-header">
        <button class="hamburger" aria-label="Menú" @click="sidebarOpen = !sidebarOpen">☰</button>
        <h1>cMoni</h1>
      </header>

      <main class="main-content">
        <RouterView />
      </main>

    </template>

    <!-- ── Vista pública (/auth) ──────────────────────────────────────────── -->
    <template v-else>
      <main style="flex:1">
        <RouterView />
      </main>
    </template>

    <AppToast />
  </div>
</template>

<script setup>
import { ref, watch }                        from 'vue'
import { RouterLink, RouterView, useRouter } from 'vue-router'
import AppToast                              from './components/AppToast.vue'
import { useAuth }                           from './composables/useAuth.js'
import { useToast }                          from './composables/useToast.js'
import { seedInitialData, exportData as dbExport, importData as dbImport } from './db.js'

const router          = useRouter()
const toast           = useToast()
const { user, loading, isAuthenticated, signOut } = useAuth()

const sidebarOpen = ref(false)

const navLinks = [
  { to: '/',            icon: '📊', label: 'Resumen'     },
  { to: '/movimientos', icon: '📋', label: 'Movimientos' },
  { to: '/bancos',      icon: '🏦', label: 'Bancos'      },
  { to: '/categorias',  icon: '🏷️', label: 'Categorías' },
]

// Sembrar datos iniciales la primera vez que el usuario inicia sesión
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
