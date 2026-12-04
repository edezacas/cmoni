import {describe, it, expect} from 'vitest'
import {nextOccurrence, parseAmount, monthTotals, spendingByCategory, upcomingFixed, recentConcepts, groupByDay, matchesSearch} from './summary.js'

const tx = (fields) => ({id: 1, type: 'gasto', amount: 10, periodicity: 'unico', periodicityMultiplier: 1, date: '2026-12-01', endDate: null, repeatsAnnually: false, skippedDates: [], categoryId: null, conceptId: null, bankId: null, notes: '', ...fields})

describe('parseAmount', () => {
    it('reads a Spanish decimal comma', () => expect(parseAmount('12,50')).toBe(12.5))
    it('reads thousands dots with a decimal comma', () => expect(parseAmount('1.234,56')).toBe(1234.56))
    it('reads a decimal point when there is no comma', () => expect(parseAmount('12.5')).toBe(12.5))
    it('ignores spaces and the euro sign', () => expect(parseAmount(' 7,30 € ')).toBe(7.3))
    it('gives NaN for something that is not an amount', () => {
        expect(parseAmount('')).toBeNaN()
        expect(parseAmount('abc')).toBeNaN()
    })
})

describe('monthTotals', () => {
    it('adds each type and what is left after spending and setting money aside', () => {
        const t = monthTotals([
            tx({type: 'ingreso', amount: 3710}), tx({type: 'gasto', amount: 2148.6}),
            tx({type: 'ahorro', amount: 600}), tx({type: 'inversion', amount: 300}),
        ])
        expect(t).toEqual({ingreso: 3710, gasto: 2148.6, ahorro: 600, inversion: 300, apartado: 900, left: 3710 - 2148.6 - 900})
    })
})

describe('spendingByCategory', () => {
    it('adds only expenses by category, largest first, naming the ones without category', () => {
        const categories = [{id: 1, name: 'Vivienda'}, {id: 2, name: 'Varios'}]
        expect(spendingByCategory([
            tx({categoryId: 2, amount: 20}), tx({categoryId: 1, amount: 950}), tx({categoryId: 2, amount: 30}),
            tx({categoryId: null, amount: 5}), tx({type: 'ingreso', categoryId: 1, amount: 3000}),
        ], categories)).toEqual([
            {name: 'Vivienda', amount: 950}, {name: 'Varios', amount: 50}, {name: 'Sin categoría', amount: 5},
        ])
    })
})

describe('upcomingFixed', () => {
    const rent = tx({id: 7, periodicity: 'mensual', date: '2026-01-15', amount: 950})
    const netflix = tx({id: 8, periodicity: 'mensual', date: '2026-01-05', amount: 13.99})
    const coffee = tx({id: 9, date: '2026-12-20', amount: 3})

    it('lists the recurring occurrences still to come this month, soonest first', () => {
        expect(upcomingFixed([rent, netflix, coffee], 2026, 12, '2026-12-04').map((o) => [o.id, o.date]))
            .toEqual([[8, '2026-12-05'], [7, '2026-12-15']])
        expect(upcomingFixed([rent, netflix, coffee], 2026, 12, '2026-12-10').map((o) => o.id)).toEqual([7])
    })

    it('includes an occurrence due today', () => {
        expect(upcomingFixed([netflix], 2026, 12, '2026-12-05').map((o) => o.date)).toEqual(['2026-12-05'])
    })

    it('lists every occurrence of a future month and none of a past one', () => {
        expect(upcomingFixed([rent, netflix], 2027, 1, '2026-12-04').map((o) => o.date)).toEqual(['2027-01-05', '2027-01-15'])
        expect(upcomingFixed([rent, netflix], 2026, 11, '2026-12-04')).toEqual([])
    })
})

describe('recentConcepts', () => {
    it('gives the most recent distinct concepts of a type, with the category and bank they were last used with', () => {
        const txs = [
            tx({id: 1, conceptId: 10, categoryId: 2, bankId: 1, date: '2026-12-01'}),
            tx({id: 2, conceptId: 11, categoryId: 2, bankId: 2, date: '2026-12-03'}),
            tx({id: 3, conceptId: 10, categoryId: 2, bankId: 3, date: '2026-12-04'}),
            tx({id: 4, conceptId: 12, type: 'ingreso', date: '2026-12-05'}),
            tx({id: 5, conceptId: null, date: '2026-12-06'}),
        ]
        expect(recentConcepts(txs, 'gasto', 5)).toEqual([
            {conceptId: 10, categoryId: 2, bankId: 3},
            {conceptId: 11, categoryId: 2, bankId: 2},
        ])
        expect(recentConcepts(txs, 'gasto', 1)).toHaveLength(1)
    })
})

describe('groupByDay', () => {
    it('groups by date, newest first, with the day net: income adds, everything else subtracts', () => {
        const groups = groupByDay([
            tx({id: 1, date: '2026-12-01', type: 'ingreso', amount: 3710}),
            tx({id: 2, date: '2026-12-03', amount: 54.3}),
            tx({id: 3, date: '2026-12-01', amount: 950}),
            tx({id: 4, date: '2026-12-01', type: 'ahorro', amount: 600}),
        ])
        expect(groups.map((g) => [g.date, g.items.map((i) => i.id), g.total])).toEqual([
            ['2026-12-03', [2], -54.3],
            ['2026-12-01', [1, 3, 4], 2160],
        ])
    })
})

describe('matchesSearch', () => {
    const item = tx({amount: 12.5, notes: 'cena con amigos'})
    const names = {concept: 'Mercadona', category: 'Varios'}

    it('finds by concept, category or notes, ignoring case and accents', () => {
        expect(matchesSearch(item, 'merca', names)).toBe(true)
        expect(matchesSearch(item, 'VARIOS', names)).toBe(true)
        expect(matchesSearch(item, 'cena', names)).toBe(true)
        expect(matchesSearch(tx({notes: 'Café'}), 'cafe', {})).toBe(true)
    })

    it('finds by amount, written with a comma or a point', () => {
        expect(matchesSearch(item, '12,5', names)).toBe(true)
        expect(matchesSearch(item, '12.50', names)).toBe(true)
    })

    it('does not match something else, and an empty search matches everything', () => {
        expect(matchesSearch(item, 'gasolina', names)).toBe(false)
        expect(matchesSearch(item, '', names)).toBe(true)
    })
})

describe('nextOccurrence', () => {
    const rent = tx({id: 7, periodicity: 'mensual', date: '2026-01-15', amount: 950})

    it('gives the first date on or after today', () => {
        expect(nextOccurrence(rent, '2026-12-04')).toBe('2026-12-15')
        expect(nextOccurrence(rent, '2026-12-15')).toBe('2026-12-15')
        expect(nextOccurrence(rent, '2026-12-16')).toBe('2027-01-15')
    })

    it('skips the dates the series leaves out', () => {
        expect(nextOccurrence({...rent, skippedDates: ['2026-12-15']}, '2026-12-04')).toBe('2027-01-15')
    })

    it('gives null once the series has ended', () => {
        expect(nextOccurrence({...rent, endDate: '2026-11-30'}, '2026-12-04')).toBeNull()
    })

    it('finds a yearly charge months away', () => {
        expect(nextOccurrence(tx({periodicity: 'anual', date: '2025-03-10'}), '2026-12-04')).toBe('2027-03-10')
    })
})
