import {createRouter, createWebHashHistory} from 'vue-router'
import DashboardView from './views/DashboardView.vue'
import TransactionsView from './views/TransactionsView.vue'
import BanksView from './views/BanksView.vue'
import CategoriesView from './views/CategoriesView.vue'
import BackupView from './views/BackupView.vue'
import FixedView from './views/FixedView.vue'
import MoreView from './views/MoreView.vue'

export const router = createRouter({
    history: createWebHashHistory(),
    linkExactActiveClass: 'active',
    scrollBehavior: () => ({top: 0}),
    routes: [
        {path: '/', component: DashboardView},
        {path: '/movimientos', component: TransactionsView},
        {path: '/fijos', component: FixedView},
        {path: '/mas', component: MoreView},
        {path: '/bancos', component: BanksView},
        {path: '/categorias', component: CategoriesView},
        {path: '/copia', component: BackupView},
    ],
})
