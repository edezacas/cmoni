import {describe, it, expect, afterEach, vi} from 'vitest'
import {todayISO, fmt} from './utils.js'

describe('fmt.ago', () => {
    const at = (s) => new Date(`2026-12-04T${s}Z`)
    it('says how long ago, in the largest whole unit', () => {
        expect(fmt.ago(at('10:00:00'), at('10:00:40'))).toBe('ahora mismo')
        expect(fmt.ago(at('10:00:00'), at('10:02:30'))).toBe('hace 2 min')
        expect(fmt.ago(at('07:00:00'), at('10:00:00'))).toBe('hace 3 h')
        expect(fmt.ago(new Date('2026-12-01T10:00:00Z'), at('10:00:00'))).toBe('hace 3 días')
    })
})

describe('todayISO', () => {
    const tz = process.env.TZ
    afterEach(() => { vi.useRealTimers(); process.env.TZ = tz })

    it('gives the local date, not the UTC one, just after midnight in Spain', () => {
        process.env.TZ = 'Europe/Madrid'
        vi.useFakeTimers()
        vi.setSystemTime(new Date('2026-12-04T23:30:00Z')) // 00:30 on 5 December in Madrid
        expect(todayISO()).toBe('2026-12-05')
    })
})
