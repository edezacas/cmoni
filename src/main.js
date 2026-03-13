import { createApp }      from 'vue'
import { router }         from './router.js'
import { seedInitialData } from './db.js'
import App                from './App.vue'
import './assets/styles.css'

seedInitialData().then(() => {
  createApp(App).use(router).mount('#app')
})
