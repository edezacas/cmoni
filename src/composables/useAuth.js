import { ref, computed } from 'vue'
import { supabase } from '../supabase.js'

// Singleton: estado compartido entre todos los componentes
const user    = ref(null)
const loading = ref(true)   // true mientras se verifica la sesión inicial

// Restaurar sesión al cargar la app (Supabase la guarda en localStorage)
supabase.auth.getSession().then(({ data }) => {
  user.value    = data.session?.user ?? null
  loading.value = false
})

// Mantener el estado sincronizado con cambios de sesión
supabase.auth.onAuthStateChange((_, session) => {
  user.value = session?.user ?? null
})

export function useAuth() {
  const isAuthenticated = computed(() => !!user.value)

  async function signUp(email, password) {
    const { error } = await supabase.auth.signUp({ email, password })
    if (error) throw error
  }

  async function signIn(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }

  return { user, loading, isAuthenticated, signUp, signIn, signOut }
}
