import {readFileSync} from 'node:fs'
import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import {VitePWA} from 'vite-plugin-pwa'

const {version} = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
    define: {
        __APP_VERSION__: JSON.stringify(version),
    },
    // sqlite-wasm loads its .wasm file itself; Vite's pre-bundling would break that.
    optimizeDeps: {exclude: ['@sqlite.org/sqlite-wasm']},
    worker: {format: 'es'},
    plugins: [
        vue(),
        tailwindcss(),
        VitePWA({
            // A new version waits for the user, or for the next fresh start.
            registerType: 'prompt',
            workbox: {globPatterns: ['**/*.{js,css,html,wasm,png,svg,woff2}']},
            manifest: {
                name: 'cMoni',
                short_name: 'cMoni',
                description: 'Finanzas personales',
                lang: 'es',
                id: '/',
                start_url: '/',
                scope: '/',
                display: 'standalone',
                theme_color: '#FAFAF8',
                background_color: '#FAFAF8',
                icons: [
                    {src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png'},
                    {src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png'},
                    {src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
                ],
            },
        }),
    ],
})
