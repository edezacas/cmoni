<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-100 p-4">
    <div class="bg-white rounded-xl shadow-xl p-8 w-[min(420px,100%)]">

      <div class="flex items-center justify-center gap-2.5 mb-7">
        <span class="text-[2rem] leading-none">💰</span>
        <span class="text-[1.4rem] font-bold text-indigo-500">cMoni</span>
      </div>

      <div class="flex border-b-2 border-slate-200 mb-6">
        <button
          class="flex-1 py-2.5 bg-transparent border-0 text-[0.9rem] font-medium cursor-pointer
                 border-b-2 mb-[-2px] transition-colors"
          :class="mode === 'login'
            ? 'text-indigo-500 border-b-indigo-500'
            : 'text-slate-500 border-b-transparent'"
          @click="mode = 'login'; error = ''; success = ''"
        >Iniciar sesión</button>
        <button
          class="flex-1 py-2.5 bg-transparent border-0 text-[0.9rem] font-medium cursor-pointer
                 border-b-2 mb-[-2px] transition-colors"
          :class="mode === 'register'
            ? 'text-indigo-500 border-b-indigo-500'
            : 'text-slate-500 border-b-transparent'"
          @click="mode = 'register'; error = ''; success = ''"
        >Crear cuenta</button>
      </div>

      <form class="flex flex-col gap-4" @submit.prevent="handleSubmit">
        <div class="flex flex-col gap-1.5">
          <label for="email" class="text-sm font-semibold text-slate-800">Email *</label>
          <input
            id="email"
            v-model="email"
            type="email"
            class="input"
            required
            autocomplete="email"
            placeholder="tu@email.com"
          >
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="password" class="text-sm font-semibold text-slate-800">Contraseña *</label>
          <input
            id="password"
            v-model="password"
            type="password"
            class="input"
            required
            autocomplete="current-password"
            :minlength="mode === 'register' ? 6 : undefined"
            placeholder="Mínimo 6 caracteres"
          >
        </div>

        <p v-if="error"   class="text-red-500 text-sm bg-red-50 px-3 py-2 rounded-md">{{ error }}</p>
        <p v-if="success" class="text-emerald-600 text-sm bg-emerald-50 px-3 py-2 rounded-md">{{ success }}</p>

        <button type="submit" class="btn btn-primary btn-block" :disabled="loading">
          {{ loading ? 'Cargando…' : mode === 'login' ? 'Entrar' : 'Crear cuenta' }}
        </button>
      </form>

    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth.js'

const router  = useRouter()
const auth    = useAuth()

const mode    = ref('login')
const email   = ref('')
const password = ref('')
const loading = ref(false)
const error   = ref('')
const success = ref('')

async function handleSubmit() {
  error.value   = ''
  success.value = ''
  loading.value = true
  try {
    if (mode.value === 'login') {
      await auth.signIn(email.value, password.value)
      router.push('/')
    } else {
      await auth.signUp(email.value, password.value)
      success.value = '✅ Cuenta creada. Revisa tu email para confirmarla y luego inicia sesión.'
      password.value = ''
    }
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}
</script>
