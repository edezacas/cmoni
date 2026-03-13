<template>
  <div class="auth-page">
    <div class="auth-card">

      <div class="auth-logo">
        <span class="logo">💰</span>
        <span class="logo-text">cMoni</span>
      </div>

      <div class="auth-tabs">
        <button
          class="auth-tab"
          :class="{ active: mode === 'login' }"
          @click="mode = 'login'; error = ''; success = ''"
        >Iniciar sesión</button>
        <button
          class="auth-tab"
          :class="{ active: mode === 'register' }"
          @click="mode = 'register'; error = ''; success = ''"
        >Crear cuenta</button>
      </div>

      <form class="form" @submit.prevent="handleSubmit">
        <div class="form-group">
          <label for="email">Email *</label>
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

        <div class="form-group">
          <label for="password">Contraseña *</label>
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

        <p v-if="error" class="auth-error">{{ error }}</p>
        <p v-if="success" class="auth-success">{{ success }}</p>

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
