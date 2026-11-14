import {readFileSync} from 'node:fs'
import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

const {version} = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
    base: './',
    plugins: [vue(), tailwindcss()],
    define: {
        __APP_VERSION__: JSON.stringify(version),
    },
})
