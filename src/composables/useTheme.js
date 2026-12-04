import { ref } from 'vue'
import { THEME_KEY, THEME_COLOR, resolveTheme, readThemePref } from '../theme.js'

// Shared state at module level: one theme for the whole app.
const systemDark = matchMedia('(prefers-color-scheme: dark)')
const pref  = ref(readThemePref(localStorage))
const theme = ref(document.documentElement.dataset.theme ?? 'light')

function apply() {
    theme.value = resolveTheme(pref.value, systemDark.matches)
    document.documentElement.dataset.theme = theme.value
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme.value])
}

systemDark.addEventListener('change', apply)
apply()

export function useTheme() {
    function setPref(value) {
        pref.value = value
        try { localStorage.setItem(THEME_KEY, value) } catch { /* the choice lasts until the app closes */ }
        apply()
    }
    /** `theme` is what is on screen, 'light' or 'dark'; `pref` also allows 'auto'. */
    return { pref, theme, setPref }
}
