<template>
  <div class="flex min-h-screen bg-slate-100">

    <!-- ── Pantalla de carga inicial ──────────────────────────────────────── -->
    <div v-if="status === 'loading'" class="min-h-screen flex-1 flex flex-col items-center justify-center gap-3 text-slate-500">
      <span class="text-5xl leading-none">💰</span>
      <p>Cargando cMoni…</p>
    </div>

    <!-- ── La base de datos no se puede abrir ─────────────────────────────── -->
    <div v-else-if="status === 'error'" class="min-h-screen flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
      <span class="text-5xl leading-none">💰</span>
      <h1 class="text-lg font-bold">cMoni no puede abrir sus datos</h1>
      <p class="text-slate-500 max-w-md">
        Lo más probable es que cMoni ya esté abierta en otra pestaña o ventana de este navegador: solo puede
        estar abierta en una a la vez. Cierra la otra y vuelve a cargar esta.
      </p>
      <p class="text-xs text-slate-400 max-w-md">{{ openError }}</p>
      <button class="btn btn-primary" @click="reload">Volver a cargar</button>
    </div>

    <template v-else>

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
          <li v-for="link in NAV_LINKS" :key="link.to">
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

        <div class="border-t border-slate-200 pt-3 pb-4 px-4 flex flex-col gap-2 shrink-0">
          <button v-if="needRefresh" class="btn btn-sm btn-primary" @click="updateServiceWorker()">
            Hay una versión nueva · Actualizar
          </button>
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
        <button v-if="needRefresh" class="btn btn-sm btn-primary ml-auto" @click="updateServiceWorker()">Actualizar</button>
      </header>

      <!-- Contenido principal -->
      <main class="ml-0 md:ml-60 flex-1 p-4 md:p-8 pt-[76px] md:pt-8 pb-12 max-w-[1280px] w-full">
        <RouterLink
          v-if="BACKUP_WARNINGS[state.warning] && route.path !== '/copia'"
          to="/copia"
          class="block rounded-md border border-amber-300 bg-amber-50 text-amber-900 text-sm px-4 py-2.5 mb-5 no-underline"
        >
          ⚠️ {{ BACKUP_WARNINGS[state.warning] }}
        </RouterLink>
        <RouterView />
      </main>

    </template>

    <AppToast />
  </div>
</template>

<script setup>
import { ref, onMounted }                    from 'vue'
import { RouterLink, RouterView, useRoute }  from 'vue-router'
import { useRegisterSW }                     from 'virtual:pwa-register/vue'
import AppToast                              from './components/AppToast.vue'
import { useBackup }                         from './composables/useBackup.js'
import { useToast }                          from './composables/useToast.js'
import { ready }                             from './db.js'

const props = defineProps({
  // The code Dropbox sent the user back with, when the page opens at the end of a sign-in.
  dropboxCode: { type: String, default: null },
})

const route = useRoute()
const toast = useToast()
const { backup, state } = useBackup()
// A new version waits for the user: reloading by itself could lose a form being filled in.
const { needRefresh, updateServiceWorker } = useRegisterSW()

const status      = ref('loading')
const openError   = ref('')
const sidebarOpen = ref(false)
const appVersion  = __APP_VERSION__

const NAV_LINKS = [
  { to: '/',            icon: '📊', label: 'Resumen'     },
  { to: '/movimientos', icon: '📋', label: 'Movimientos' },
  { to: '/bancos',      icon: '🏦', label: 'Bancos'      },
  { to: '/categorias',  icon: '🏷️', label: 'Categorías' },
  { to: '/copia',       icon: '💾', label: 'Copia de seguridad' },
]

const BACKUP_WARNINGS = {
  notConnected: 'Los datos están solo en este dispositivo. Activa la copia en Dropbox.',
  reconnect:    'Dropbox ya no acepta la conexión. Vuelve a conectar para seguir copiando.',
  conflict:     'La copia de Dropbox la ha cambiado otro dispositivo. Elige con qué datos seguir.',
  failing:      'Hay cambios que llevan días sin copiarse a Dropbox.',
}

function closeSidebar() { sidebarOpen.value = false }
function reload()       { location.reload() }

onMounted(async () => {
  try {
    await ready
  } catch (err) {
    openError.value = err.message
    status.value    = 'error'
    return
  }
  status.value = 'ready'
  // Ask the browser not to evict the data when it runs short of space.
  navigator.storage?.persist?.()

  if (props.dropboxCode) {
    try {
      if (await backup.completeConnect(props.dropboxCode)) toast.success('Dropbox conectado')
    } catch (err) {
      toast.error('No se pudo conectar con Dropbox: ' + err.message)
    }
  }
  backup.backUpIfNeeded()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') backup.backUpIfNeeded()
  })
})
</script>
