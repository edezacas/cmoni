<template>
  <div class="min-h-[100dvh] bg-paper text-ink">

    <!-- ── Pantalla de carga inicial ──────────────────────────────────────── -->
    <div v-if="status === 'loading'" class="min-h-[100dvh] flex flex-col items-center justify-center gap-2">
      <span class="text-3xl font-bold tracking-tight">cMoni</span>
      <p class="text-muted">Abriendo tus datos…</p>
    </div>

    <!-- ── La base de datos no se puede abrir ─────────────────────────────── -->
    <div v-else-if="status === 'error'" class="min-h-[100dvh] flex flex-col items-center justify-center gap-4 p-6 text-center">
      <span class="text-3xl font-bold tracking-tight">cMoni</span>
      <h1 class="text-xl font-bold">cMoni no puede abrir sus datos</h1>
      <p class="text-muted max-w-md">
        Lo más probable es que cMoni ya esté abierta en otra pestaña o ventana de este navegador: solo puede
        estar abierta en una a la vez. Cierra la otra y vuelve a cargar esta.
      </p>
      <p class="text-xs text-muted max-w-md">{{ openError }}</p>
      <button class="btn btn-primary" @click="reload">Volver a cargar</button>
    </div>

    <template v-else>

      <!-- Barra lateral (escritorio) -->
      <nav aria-label="Principal" class="hidden md:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-line bg-paper z-[200]">
        <div class="px-6 pt-6 pb-4 text-2xl font-bold tracking-tight">cMoni</div>
        <div class="px-4 pb-3">
          <button class="btn btn-block h-12 rounded-xl bg-accent-strong text-white hover:bg-accent-strong/85" @click="sheet.add()">
            <AppIcon name="plus" :size="20" :stroke="2.4" />Añadir
          </button>
        </div>
        <ul class="flex-1 overflow-y-auto px-3 py-2 flex flex-col gap-0.5">
          <li v-for="link in SIDE_LINKS" :key="link.to">
            <RouterLink
              :to="link.to"
              class="flex items-center gap-3 h-11 px-3 rounded-[10px] text-[15px] text-muted no-underline transition-colors hover:bg-wash hover:text-ink"
              exact-active-class="!bg-wash !text-ink font-bold"
            >
              <AppIcon :name="link.icon" :size="20" />{{ link.label }}
            </RouterLink>
          </li>
        </ul>
        <div class="border-t border-line px-4 py-4 flex flex-col gap-2">
          <SyncStatus />
          <button v-if="needRefresh" class="btn btn-sm btn-primary" @click="updateServiceWorker()">
            Hay una versión nueva · Actualizar
          </button>
          <p class="text-xs text-muted">Versión {{ appVersion }}</p>
        </div>
      </nav>

      <!-- Contenido principal -->
      <main class="md:ml-60 px-4 md:px-10 pt-[max(1rem,env(safe-area-inset-top))] md:pt-8
                   pb-[calc(110px+env(safe-area-inset-bottom))] md:pb-12 max-w-[1100px]">
        <div v-if="needRefresh" class="md:hidden flex items-center justify-between gap-3 rounded-xl bg-ink text-on-ink px-4 py-2 mb-3 text-sm">
          Hay una versión nueva de cMoni.
          <button class="font-bold underline underline-offset-2 min-h-11" @click="updateServiceWorker()">Actualizar</button>
        </div>
        <RouterLink
          v-if="BACKUP_WARNINGS[state.warning] && route.path !== '/copia'"
          to="/copia"
          class="flex items-start gap-2.5 rounded-xl bg-warn-wash text-warn-ink text-sm px-4 py-3 mb-4 no-underline"
        >
          <AppIcon name="alert" :size="18" :stroke="2" class="shrink-0 mt-px" />
          <span>{{ BACKUP_WARNINGS[state.warning] }}</span>
        </RouterLink>
        <RouterView />
      </main>

      <!-- Barra inferior (móvil) -->
      <nav aria-label="Principal"
           class="md:hidden fixed inset-x-0 bottom-0 z-[200] bg-paper/95 backdrop-blur border-t border-line
                  grid grid-cols-5 items-center h-[calc(76px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)]">
        <RouterLink
          v-for="link in TAB_LINKS.slice(0, 2)" :key="link.to" :to="link.to"
          class="tab" :class="isActive(link) && 'tab-active'" :aria-current="isActive(link) ? 'page' : undefined"
        ><AppIcon :name="link.icon" />{{ link.label }}</RouterLink>
        <button
          class="justify-self-center w-[60px] h-[60px] -mt-7 rounded-full bg-accent text-white grid place-items-center
                 shadow-[0_6px_16px_rgba(255,79,0,0.35)] active:scale-95 transition-transform"
          aria-label="Añadir movimiento"
          @click="sheet.add()"
        ><AppIcon name="plus" :size="26" :stroke="2.4" /></button>
        <RouterLink
          v-for="link in TAB_LINKS.slice(2)" :key="link.to" :to="link.to"
          class="tab" :class="isActive(link) && 'tab-active'" :aria-current="isActive(link) ? 'page' : undefined"
        ><AppIcon :name="link.icon" />{{ link.label }}</RouterLink>
      </nav>

      <TransactionSheet />
      <ConfirmDialog />
    </template>

    <AppToast />
  </div>
</template>

<script setup>
import { ref, onMounted }                    from 'vue'
import { RouterLink, RouterView, useRoute }  from 'vue-router'
import { useRegisterSW }                     from 'virtual:pwa-register/vue'
import AppToast                              from './components/AppToast.vue'
import AppIcon                               from './components/AppIcon.vue'
import SyncStatus                            from './components/SyncStatus.vue'
import TransactionSheet                      from './components/TransactionSheet.vue'
import ConfirmDialog                         from './components/ConfirmDialog.vue'
import { useBackup }                         from './composables/useBackup.js'
import { useToast }                          from './composables/useToast.js'
import { useTransactionSheet }               from './composables/useTransactionSheet.js'
import { ready }                             from './db.js'

const props = defineProps({
  // The code Dropbox sent the user back with, when the page opens at the end of a sign-in.
  dropboxCode: { type: String, default: null },
})

const route = useRoute()
const toast = useToast()
const sheet = useTransactionSheet()
const { backup, state } = useBackup()
// A new version waits for the user: reloading by itself could lose a form being filled in.
const { needRefresh, updateServiceWorker } = useRegisterSW()

const status     = ref('loading')
const openError  = ref('')
const appVersion = __APP_VERSION__

const SIDE_LINKS = [
  { to: '/',            icon: 'chart',  label: 'Resumen'            },
  { to: '/movimientos', icon: 'list',   label: 'Movimientos'        },
  { to: '/fijos',       icon: 'repeat', label: 'Fijos'              },
  { to: '/bancos',      icon: 'bank',   label: 'Bancos'             },
  { to: '/categorias',  icon: 'tag',    label: 'Categorías'         },
  { to: '/copia',       icon: 'cloud',  label: 'Copia de seguridad' },
]

const TAB_LINKS = [
  { to: '/',            icon: 'chart',  label: 'Resumen'     },
  { to: '/movimientos', icon: 'list',   label: 'Movimientos' },
  { to: '/fijos',       icon: 'repeat', label: 'Fijos'       },
  { to: '/mas',         icon: 'more',   label: 'Más', also: ['/bancos', '/categorias', '/copia'] },
]
const isActive = (link) => route.path === link.to || (link.also ?? []).includes(route.path)

const BACKUP_WARNINGS = {
  reconnect:    'Dropbox ya no acepta la conexión. Vuelve a conectar para seguir copiando.',
  conflict:     'La copia de Dropbox la ha cambiado otro dispositivo. Elige con qué datos seguir.',
  failing:      'Hay cambios que llevan días sin copiarse a Dropbox.',
}

function reload() { location.reload() }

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

<style scoped>
@reference "./assets/styles.css";
.tab { @apply flex flex-col items-center justify-center gap-1 h-full text-[11px] text-muted no-underline; }
.tab-active { @apply text-ink font-bold; }
</style>
