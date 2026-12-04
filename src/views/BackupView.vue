<template>
  <div class="max-w-[720px]">
    <h1 class="page-title mb-5">Copia de seguridad</h1>

    <!-- ── Dropbox ─────────────────────────────────────────────────────────── -->
    <section class="border-t border-line pt-5 pb-7">
      <h2 class="section-title mb-1">Dropbox</h2>

      <p v-if="!hasAppKey" class="text-[15px] text-muted">
        Esta instalación no tiene configurada la clave de Dropbox (<code>VITE_DROPBOX_APP_KEY</code>).
      </p>

      <template v-else-if="!state.connected">
        <p class="text-[15px] text-muted mb-4">
          Los datos están solo en este dispositivo. Al activar la copia, cMoni guarda un fichero en tu Dropbox
          y lo actualiza después de cada cambio.
        </p>
        <div class="flex flex-wrap gap-2">
          <button class="btn btn-primary" :disabled="working" @click="connect(true)">Activar copia en Dropbox</button>
          <button class="btn btn-secondary" :disabled="working" @click="connect(false)">Restaurar desde Dropbox</button>
        </div>
        <p class="text-[13px] text-muted mt-4">
          ¿Dropbox no te devuelve a la app?
          <button class="underline underline-offset-2 text-ink min-h-11" @click="connectWithCode">Conectar con un código</button>
        </p>
        <form v-if="askingCode" class="flex gap-2 mt-2" @submit.prevent="submitCode">
          <label class="flex-1"><span class="sr-only">Código de Dropbox</span><input v-model="typedCode" class="input" placeholder="Código que muestra Dropbox" required></label>
          <button class="btn btn-primary" :disabled="working">Conectar</button>
        </form>
      </template>

      <template v-else>
        <p class="text-[15px] text-muted mb-4">
          <template v-if="state.busy">Copiando…</template>
          <template v-else-if="state.lastBackup">Última copia: {{ dateTime(state.lastBackup) }}.</template>
          <template v-else>Conectado. Todavía no se ha subido ninguna copia desde este dispositivo.</template>
          <span v-if="state.lastError" class="block text-accent-ink mt-1">La última copia falló: {{ state.lastError }}</span>
        </p>

        <div v-if="state.warning === 'conflict'" class="rounded-2xl bg-warn-wash text-warn-ink p-4 mb-4 text-[15px]">
          <p class="font-semibold mb-1">La copia de Dropbox no es la de este dispositivo</p>
          <p class="mb-3">
            Otro dispositivo la ha cambiado, o ya existía antes de conectar este. La copia automática está
            detenida hasta que elijas con qué datos seguir.
          </p>
          <div class="flex flex-wrap gap-2">
            <button class="btn btn-secondary" :disabled="working" @click="restoreFromDropbox(automaticName)">
              Restaurar la copia de Dropbox
            </button>
            <button class="btn btn-danger" :disabled="working" @click="overwrite">
              Sobrescribirla con este dispositivo
            </button>
          </div>
        </div>

        <p v-if="state.warning === 'reconnect'" class="rounded-2xl bg-warn-wash text-warn-ink p-4 mb-4 text-[15px]">
          Dropbox ya no acepta la conexión. Desconecta y vuelve a activar la copia.
        </p>

        <div class="flex flex-wrap gap-2">
          <button class="btn btn-secondary" :disabled="working" @click="saveCopy">Guardar copia aparte</button>
          <button class="btn btn-secondary" :disabled="working" @click="loadBackups">Restaurar…</button>
          <button class="btn btn-danger" :disabled="working" @click="disconnect">Desconectar</button>
        </div>
        <p class="text-[13px] text-muted mt-3">
          «Guardar copia aparte» crea un fichero con la fecha de hoy que cMoni no vuelve a tocar.
        </p>

        <div v-if="backups" class="mt-4 border-t border-line pt-2">
          <p v-if="backups.length === 0" class="text-[15px] text-muted">No hay copias en Dropbox.</p>
          <ul v-else class="flex flex-col gap-2">
            <li v-for="name in backups" :key="name" class="flex items-center justify-between gap-3 min-h-[52px] border-b border-line last:border-b-0 text-[15px]">
              <span>{{ name === automaticName ? 'Copia automática' : 'Copia aparte del ' + copyDay(name) }}</span>
              <button class="btn btn-sm btn-secondary" :disabled="working" @click="restoreFromDropbox(name)">Restaurar</button>
            </li>
          </ul>
        </div>
      </template>
    </section>

    <!-- ── Fichero ─────────────────────────────────────────────────────────── -->
    <section class="border-t border-line pt-5 pb-7">
      <h2 class="section-title mb-1">Fichero</h2>
      <p class="text-[15px] text-muted mb-4">Una copia que guardas tú donde quieras.</p>
      <div class="flex flex-wrap gap-2">
        <button class="btn btn-secondary" :disabled="working" @click="saveToFile">Guardar en un fichero</button>
        <label class="btn btn-secondary cursor-pointer">
          Restaurar desde un fichero
          <input type="file" accept=".gz" class="hidden" @change="restoreFromFile">
        </label>
      </div>
    </section>

    <!-- ── Versión anterior ────────────────────────────────────────────────── -->
    <section class="border-t border-line pt-5 pb-7">
      <h2 class="section-title mb-1">Traer los datos de la versión anterior</h2>
      <p class="text-[15px] text-muted mb-4">
        Importa el fichero <code>.json</code> que generaba «Exportar» cuando cMoni guardaba los datos en la nube.
      </p>
      <label class="btn btn-secondary cursor-pointer">
        Importar fichero .json
        <input type="file" accept=".json" class="hidden" @change="importJson">
      </label>
    </section>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { importData }    from '../db.js'
import { automaticName } from '../data/backupService.js'
import { useBackup }     from '../composables/useBackup.js'
import { useToast }      from '../composables/useToast.js'
import { useConfirm }    from '../composables/useConfirm.js'

const REPLACE_ALL = { title: 'Reemplazar los datos', message: 'Todos los datos de este dispositivo se sustituirán por los de la copia.', action: 'Reemplazar', danger: true }

const toast = useToast()
const { confirm } = useConfirm()
const { backup, state } = useBackup()

const hasAppKey   = !!import.meta.env.VITE_DROPBOX_APP_KEY
const working     = ref(false)
const backups     = ref(null)
const askingCode  = ref(false)
const typedCode   = ref('')

const dateTime = (d) => new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' }).format(d)
const copyDay  = (name) => name.slice(6, 16).split('-').reverse().join('/')

// Runs one action at a time and reports its failure. Returns whether it worked.
async function run(action) {
  working.value = true
  try {
    await action()
    return true
  } catch (err) {
    toast.error('Error: ' + err.message)
    return false
  } finally {
    working.value = false
  }
}

// The views read the data when they mount, so after replacing it the app starts again.
const restart = () => location.reload()

function connect(backUp) {
  run(async () => { location.href = await backup.beginConnect({ backUp }) })
}

function connectWithCode() {
  run(async () => {
    window.open(await backup.beginConnect({ backUp: true, typedCode: true }), '_blank', 'noopener')
    askingCode.value = true
  })
}

async function submitCode() {
  if (await run(() => backup.completeConnect(typedCode.value.trim()))) {
    askingCode.value = false
    typedCode.value  = ''
    toast.success('Dropbox conectado')
  }
}

async function disconnect() {
  if (!await confirm({ title: 'Desconectar Dropbox', message: 'Las copias que ya hay en Dropbox no se borran.', action: 'Desconectar' })) return
  backup.disconnect()
  backups.value = null
}

async function saveCopy() {
  if (await run(() => backup.saveCopy())) {
    toast.success('Copia de hoy guardada en Dropbox')
    if (backups.value) await loadBackups()
  }
}

function loadBackups() {
  return run(async () => { backups.value = await backup.backups() })
}

async function restoreFromDropbox(name) {
  if (!await confirm(REPLACE_ALL)) return
  if (await run(() => backup.restore(name))) restart()
}

async function overwrite() {
  if (!await confirm({ title: 'Sobrescribir la copia', message: 'La copia que hay ahora en Dropbox se reemplazará por los datos de este dispositivo.', action: 'Sobrescribir', danger: true })) return
  if (await run(() => backup.overwrite())) toast.success('Copia de Dropbox reemplazada')
}

function saveToFile() {
  run(async () => {
    const url = URL.createObjectURL(new Blob([await backup.export()], { type: 'application/gzip' }))
    const a   = Object.assign(document.createElement('a'), {
      href: url,
      download: `cmoni-${new Date().toISOString().split('T')[0]}.db.gz`,
    })
    document.body.appendChild(a); a.click(); a.remove()
    URL.revokeObjectURL(url)
  })
}

async function restoreFromFile(e) {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file || !await confirm(REPLACE_ALL)) return
  if (await run(async () => backup.restoreFile(new Uint8Array(await file.arrayBuffer())))) restart()
}

async function importJson(e) {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file || !await confirm(REPLACE_ALL)) return
  if (await run(async () => importData(JSON.parse(await file.text())))) restart()
}
</script>
