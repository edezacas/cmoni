import { createRouter, createWebHashHistory } from 'vue-router'
import { supabase } from './supabase.js'
import DashboardView    from './views/DashboardView.vue'
import TransactionsView from './views/TransactionsView.vue'
import BanksView        from './views/BanksView.vue'
import CategoriesView   from './views/CategoriesView.vue'
import AuthView         from './views/AuthView.vue'
import AdminView        from './views/AdminView.vue'

export const router = createRouter({
    history: createWebHashHistory(),
    linkExactActiveClass: 'active',
    routes: [
        { path: '/auth',         component: AuthView,         meta: { public: true } },
        { path: '/',             component: DashboardView },
        { path: '/movimientos',  component: TransactionsView },
        { path: '/bancos',       component: BanksView },
        { path: '/categorias',   component: CategoriesView },
        { path: '/admin',        component: AdminView,        meta: { requiresAdmin: true } },
    ],
})

// Guard: redirect to /auth without session; redirect to / without admin role
router.beforeEach(async (to) => {
    if (to.meta.public) return true

    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return '/auth'

    if (to.meta.requiresAdmin) {
        // Load profile to verify superadmin role
        const { data } = await supabase
            .from('profiles')
            .select('roles')
            .eq('id', session.user.id)
            .single()

        const SESSION_KEY   = 'cmoni_active_role'
        const storedRole    = sessionStorage.getItem(SESSION_KEY)
        const roles         = data?.roles ?? ['user']
        const isValidStored = storedRole && roles.includes(storedRole)
        const activeRole    = isValidStored ? storedRole : (roles[0] ?? 'user')

        if (activeRole !== 'superadmin') return '/'
    }
})
