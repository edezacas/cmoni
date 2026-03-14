import {createRouter, createWebHashHistory} from 'vue-router'
import {useAuth} from './composables/useAuth.js'
import DashboardView from './views/DashboardView.vue'
import TransactionsView from './views/TransactionsView.vue'
import BanksView from './views/BanksView.vue'
import CategoriesView from './views/CategoriesView.vue'
import AuthView from './views/AuthView.vue'
import AdminView from './views/AdminView.vue'

export const router = createRouter({
    history: createWebHashHistory(),
    linkExactActiveClass: 'active',
    routes: [
        {path: '/auth', component: AuthView, meta: {public: true}},
        {path: '/', component: DashboardView},
        {path: '/movimientos', component: TransactionsView},
        {path: '/bancos', component: BanksView},
        {path: '/categorias', component: CategoriesView},
        {path: '/admin', component: AdminView, meta: {requiresAdmin: true}},
    ],
})

// Guard: redirect to /auth without session; redirect to / without admin role.
// Awaits sessionReady so getSession() is only ever called once (in useAuth.js),
// preventing concurrent Web Lock contention in Supabase.
router.beforeEach(async (to) => {
    const { sessionReady, user, activeRole } = useAuth()
    await sessionReady

    if (to.meta.public) return true
    if (!user.value) return '/auth'

    if (to.meta.requiresAdmin && activeRole.value !== 'superadmin') return '/'
})
