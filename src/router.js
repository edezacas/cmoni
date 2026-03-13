import { createRouter, createWebHashHistory } from 'vue-router'
import DashboardView    from './views/DashboardView.vue'
import TransactionsView from './views/TransactionsView.vue'
import BanksView        from './views/BanksView.vue'
import CategoriesView   from './views/CategoriesView.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  // Hace que los <RouterLink> usen la clase 'active' del CSS existente
  linkExactActiveClass: 'active',
  routes: [
    { path: '/',            component: DashboardView    },
    { path: '/movimientos', component: TransactionsView },
    { path: '/bancos',      component: BanksView        },
    { path: '/categorias',  component: CategoriesView   },
  ],
})
