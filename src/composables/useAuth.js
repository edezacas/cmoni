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
// sessionReady resolves as soon as INITIAL_SESSION fires (reads localStorage,
// no network). We never call getSession() directly — that API uses Web Locks
// and can hang indefinitely on reload if another tab holds the lock.
let _resolveReady
const sessionReady = new Promise((resolve) => { _resolveReady = resolve })

supabase.auth.onAuthStateChange((event, session) => {
  const u = session?.user ?? null
  user.value = u

  if (u) {
    // Fire-and-forget: runs after the callback returns so the lock is free.
    // activeRole updates reactively once the query completes.
    loadProfile(u.id).catch(() => {})
  } else {
    clearProfile()
  }

  // Resolve on INITIAL_SESSION only; subsequent events are no-ops here.
  if (loading.value) {
    loading.value = false
    _resolveReady()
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
