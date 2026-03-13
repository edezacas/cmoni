import { createRouter, createWebHashHistory } from 'vue-router'
import { supabase }      from './supabase.js'
import DashboardView    from './views/DashboardView.vue'
import TransactionsView from './views/TransactionsView.vue'
import BanksView        from './views/BanksView.vue'
import CategoriesView   from './views/CategoriesView.vue'
import AuthView         from './views/AuthView.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  linkExactActiveClass: 'active',
  routes: [
    { path: '/auth',        component: AuthView,         meta: { public: true } },
    { path: '/',            component: DashboardView    },
    { path: '/movimientos', component: TransactionsView },
    { path: '/bancos',      component: BanksView        },
    { path: '/categorias',  component: CategoriesView   },
  ],
})

// Guard: redirige a /auth si no hay sesión activa
router.beforeEach(async (to) => {
  if (to.meta.public) return true
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return '/auth'
})
