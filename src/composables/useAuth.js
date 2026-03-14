import { ref, computed } from 'vue'
import { supabase } from '../supabase.js'

// ── Singleton: shared state across all components ─────────────────────────────
const user       = ref(null)
const loading    = ref(true)   // true while verifying the initial session
const roles      = ref([])
const activeRole = ref(null)

// ── Profile helpers ───────────────────────────────────────────────────────────

const SESSION_KEY = 'cmoni_active_role'

async function loadProfile(userId) {
  const { data } = await supabase
    .from('profiles')
    .select('roles')
    .eq('id', userId)
    .single()

  roles.value = data?.roles ?? ['user']

  // Restore active role from sessionStorage if valid, otherwise use the first role
  const stored = sessionStorage.getItem(SESSION_KEY)
  if (stored && roles.value.includes(stored)) {
    activeRole.value = stored
  } else {
    activeRole.value = roles.value[0] ?? 'user'
  }
}

function clearProfile() {
  roles.value      = []
  activeRole.value = null
  sessionStorage.removeItem(SESSION_KEY)
}

// ── Bootstrap: restore session on page load ───────────────────────────────────
// sessionReady resolves once after the initial getSession() + loadProfile().
// The router awaits this instead of calling getSession() itself — that single
// call here is the only one ever made, eliminating Web Lock contention.
let _resolveReady
const sessionReady = new Promise((resolve) => { _resolveReady = resolve })

supabase.auth.getSession()
  .then(async ({ data }) => {
    const u = data.session?.user ?? null
    user.value = u
    if (u) await loadProfile(u.id).catch(() => {})
  })
  .catch(() => {})
  .finally(() => {
    loading.value = false
    _resolveReady()
  })

// Keep state in sync with auth changes (login / logout / token refresh).
// Only synchronous state updates here; loadProfile is awaited but does not
// block or interact with the sessionReady promise.
supabase.auth.onAuthStateChange(async (event, session) => {
  const u = session?.user ?? null
  user.value = u
  if (u) {
    await loadProfile(u.id).catch(() => {})
  } else {
    clearProfile()
  }
})

// ── Composable ────────────────────────────────────────────────────────────────

export function useAuth() {
  const isAuthenticated = computed(() => !!user.value)
  const isSuperAdmin    = computed(() => activeRole.value === 'superadmin')
  const isMultiRole     = computed(() => roles.value.length > 1)

  function hasRole(role) {
    return roles.value.includes(role)
  }

  function setActiveRole(role) {
    if (!roles.value.includes(role)) return
    activeRole.value = role
    sessionStorage.setItem(SESSION_KEY, role)
  }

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
    clearProfile()
  }

  return {
    user,
    loading,
    sessionReady,
    isAuthenticated,
    roles,
    activeRole,
    isSuperAdmin,
    isMultiRole,
    hasRole,
    setActiveRole,
    signUp,
    signIn,
    signOut,
  }
}
