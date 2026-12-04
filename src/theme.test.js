import { describe, it, expect } from 'vitest'
import { resolveTheme, readThemePref } from './theme.js'

describe('resolveTheme', () => {
    it('follows the system when the preference is automatic', () => {
        expect(resolveTheme('auto', true)).toBe('dark')
        expect(resolveTheme('auto', false)).toBe('light')
    })

    it('keeps a chosen theme whatever the system says', () => {
        expect(resolveTheme('light', true)).toBe('light')
        expect(resolveTheme('dark', false)).toBe('dark')
    })
})

describe('readThemePref', () => {
    const storage = (value) => ({ getItem: () => value })

    it('reads a saved preference', () => {
        expect(readThemePref(storage('dark'))).toBe('dark')
        expect(readThemePref(storage('light'))).toBe('light')
    })

    it('is automatic when nothing valid is saved', () => {
        expect(readThemePref(storage(null))).toBe('auto')
        expect(readThemePref(storage('purple'))).toBe('auto')
    })

    it('is automatic when storage cannot be read', () => {
        expect(readThemePref({ getItem: () => { throw new Error('blocked') } })).toBe('auto')
    })
})
