// The theme is a choice of this device, kept in localStorage and not in the
// database, so restoring a backup does not change it. index.html applies it
// with an inline script before the first paint; keep the key and the colours
// in step with that script.
export const THEME_KEY = 'cmoni.theme'
export const THEME_COLOR = { light: '#FAFAF8', dark: '#121211' }

const PREFS = ['auto', 'light', 'dark']

export function resolveTheme(pref, systemDark) {
    return pref === 'auto' ? (systemDark ? 'dark' : 'light') : pref
}

export function readThemePref(storage) {
    try {
        const value = storage.getItem(THEME_KEY)
        return PREFS.includes(value) ? value : 'auto'
    } catch {
        return 'auto'
    }
}
