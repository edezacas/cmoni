import {describe, it, expect} from 'vitest'
import {expandTransactions} from './recurrence.js'

const base = {id: 7, type: 'gasto', concept: 'Alquiler', amount: 650, periodicityMultiplier: 1, endDate: null, repeatsAnnually: false}

const dates = (txs, year, month) => expandTransactions(txs, year, month).map(o => o.date)

describe('expandTransactions', () => {
    describe('filters', () => {
        it('returns the records unexpanded when year is 0', () => {
            const tx = {...base, periodicity: 'mensual', date: '2026-01-15'}
            expect(expandTransactions([tx], 0, 0)).toEqual([tx])
        })

        it('covers the whole year when month is 0', () => {
            const tx = {...base, periodicity: 'mensual', date: '2026-01-15'}
            expect(dates([tx], 2026, 0)).toEqual([
                '2026-01-15', '2026-02-15', '2026-03-15', '2026-04-15', '2026-05-15', '2026-06-15',
                '2026-07-15', '2026-08-15', '2026-09-15', '2026-10-15', '2026-11-15', '2026-12-15',
            ])
        })

        it('keeps the original id and fields on every occurrence', () => {
            const tx = {...base, periodicity: 'mensual', date: '2026-01-15'}
            const [occ] = expandTransactions([tx], 2026, 3)
            expect(occ).toEqual({...tx, date: '2026-03-15'})
        })
    })

    describe('unico', () => {
        const tx = {...base, periodicity: 'unico', date: '2026-03-15'}

        it('appears only in its own month and year', () => {
            expect(dates([tx], 2026, 3)).toEqual(['2026-03-15'])
            expect(dates([tx], 2026, 0)).toEqual(['2026-03-15'])
            expect(dates([tx], 2026, 4)).toEqual([])
            expect(dates([tx], 2025, 3)).toEqual([])
        })
    })

    describe('mensual', () => {
        it('does not appear before its start date', () => {
            const tx = {...base, periodicity: 'mensual', date: '2026-01-15'}
            expect(dates([tx], 2025, 0)).toEqual([])
        })

        it('repeats every N months, keeping the phase across years', () => {
            const tx = {...base, periodicity: 'mensual', periodicityMultiplier: 3, date: '2026-01-15'}
            expect(dates([tx], 2026, 0)).toEqual(['2026-01-15', '2026-04-15', '2026-07-15', '2026-10-15'])
            expect(dates([tx], 2027, 0)).toEqual(['2027-01-15', '2027-04-15', '2027-07-15', '2027-10-15'])
        })

        it('moves day 31 to the last day of shorter months', () => {
            const tx = {...base, periodicity: 'mensual', date: '2026-01-31'}
            expect(dates([tx], 2026, 2)).toEqual(['2026-02-28'])
            expect(dates([tx], 2026, 4)).toEqual(['2026-04-30'])
            expect(dates([tx], 2028, 2)).toEqual(['2028-02-29'])
        })

        it('stops after the end date', () => {
            const tx = {...base, periodicity: 'mensual', date: '2026-01-15', endDate: '2026-04-10'}
            expect(dates([tx], 2026, 0)).toEqual(['2026-01-15', '2026-02-15', '2026-03-15'])
        })
    })

    describe('anual', () => {
        it('appears once a year in its month, from its start year', () => {
            const tx = {...base, periodicity: 'anual', date: '2024-06-10'}
            expect(dates([tx], 2026, 0)).toEqual(['2026-06-10'])
            expect(dates([tx], 2026, 5)).toEqual([])
            expect(dates([tx], 2023, 0)).toEqual([])
        })

        it('repeats every N years', () => {
            const tx = {...base, periodicity: 'anual', periodicityMultiplier: 2, date: '2024-06-10'}
            expect(dates([tx], 2025, 0)).toEqual([])
            expect(dates([tx], 2026, 0)).toEqual(['2026-06-10'])
        })

        it('falls on 28 February in non-leap years when it starts on 29 February', () => {
            const tx = {...base, periodicity: 'anual', date: '2024-02-29'}
            expect(dates([tx], 2025, 2)).toEqual(['2025-02-28'])
        })
    })

    describe('semanal', () => {
        it('repeats every 7 days, continuing into the next month', () => {
            const tx = {...base, periodicity: 'semanal', date: '2026-03-02'}
            expect(dates([tx], 2026, 3)).toEqual(['2026-03-02', '2026-03-09', '2026-03-16', '2026-03-23', '2026-03-30'])
            expect(dates([tx], 2026, 4)).toEqual(['2026-04-06', '2026-04-13', '2026-04-20', '2026-04-27'])
        })

        it('repeats every N weeks', () => {
            const tx = {...base, periodicity: 'semanal', periodicityMultiplier: 2, date: '2026-03-02'}
            expect(dates([tx], 2026, 3)).toEqual(['2026-03-02', '2026-03-16', '2026-03-30'])
            expect(dates([tx], 2026, 4)).toEqual(['2026-04-13', '2026-04-27'])
        })
    })

    describe('diario', () => {
        it('starts on its start date within the month', () => {
            const tx = {...base, periodicity: 'diario', date: '2026-03-29'}
            expect(dates([tx], 2026, 3)).toEqual(['2026-03-29', '2026-03-30', '2026-03-31'])
        })

        it('repeats every N days up to the end date', () => {
            const tx = {...base, periodicity: 'diario', periodicityMultiplier: 3, date: '2026-03-01', endDate: '2026-03-10'}
            expect(dates([tx], 2026, 3)).toEqual(['2026-03-01', '2026-03-04', '2026-03-07', '2026-03-10'])
        })
    })

    describe('repeatsAnnually', () => {
        const range = {...base, periodicity: 'mensual', date: '2026-01-15', endDate: '2026-03-20'}

        it('repeats the date range every year from its start year', () => {
            const tx = {...range, repeatsAnnually: true}
            expect(dates([tx], 2027, 0)).toEqual(['2027-01-15', '2027-02-15', '2027-03-15'])
            expect(dates([tx], 2025, 0)).toEqual([])
        })

        it('does not repeat the range when disabled', () => {
            expect(dates([range], 2027, 0)).toEqual([])
        })

        it('keeps a 29 February start on 28 February in non-leap years', () => {
            const tx = {...base, periodicity: 'mensual', date: '2024-02-29', endDate: '2024-06-30', repeatsAnnually: true}
            expect(dates([tx], 2025, 0)).toEqual(['2025-02-28', '2025-03-29', '2025-04-29', '2025-05-29', '2025-06-29'])
        })
    })

    describe('skipped dates', () => {
        it('leaves out the occurrences on a skipped date', () => {
            const tx = {...base, periodicity: 'mensual', date: '2026-01-15', endDate: '2026-04-15', skippedDates: ['2026-02-15']}
            expect(dates([tx], 2026, 0)).toEqual(['2026-01-15', '2026-03-15', '2026-04-15'])
        })

        it('skips only that year of a range that repeats annually', () => {
            const tx = {...base, periodicity: 'mensual', date: '2026-01-15', endDate: '2026-02-15', repeatsAnnually: true, skippedDates: ['2026-02-15']}
            expect(dates([tx], 2026, 0)).toEqual(['2026-01-15'])
            expect(dates([tx], 2027, 0)).toEqual(['2027-01-15', '2027-02-15'])
        })

        it('skips weekly and daily occurrences too', () => {
            const tx = {...base, periodicity: 'semanal', date: '2026-03-02', endDate: '2026-03-23', skippedDates: ['2026-03-09']}
            expect(dates([tx], 2026, 3)).toEqual(['2026-03-02', '2026-03-16', '2026-03-23'])
        })
    })
})
