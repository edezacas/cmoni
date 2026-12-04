import { createApp } from 'vue'
import App           from './App.vue'
import './assets/styles.css'
import './composables/useTheme.js'

// Dropbox ends a sign-in at /dropbox?code=…, a path the hash router does not
// know. Take the code and put the address back before the router reads it.
let dropboxCode = null
if (location.pathname === '/dropbox') {
  dropboxCode = new URLSearchParams(location.search).get('code')
  history.replaceState(null, '', '/#/copia')
}

import('./router.js').then(({ router }) => createApp(App, { dropboxCode }).use(router).mount('#app'))
