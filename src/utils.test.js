import {describe, it, expect, afterEach, vi} from 'vitest'
import {todayISO} from './utils.js'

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
