import {describe, it, expect, beforeEach} from 'vitest'
import {openAppDatabase} from './database.js'
import {repository} from './repository.js'
import {memoryDatabase} from './testDatabase.js'

let repo
beforeEach(() => { repo = repository(openAppDatabase(memoryDatabase())) })

const tx = {
    type: 'gasto', categoryId: null, conceptId: null, bankId: null, amount: 650.5,
    periodicity: 'mensual', periodicityMultiplier: 2, date: '2026-01-15',
    endDate: '2026-06-15', repeatsAnnually: true, notes: 'piso',
}

describe('a new database', () => {
    it('starts with the default banks and categories', () => {
        expect(repo.banks.getAll().map((b) => b.name)).toEqual(['BBVA', 'CaixaBank', 'ING Direct', 'Santander'])
        expect(repo.categories.getAll()).toHaveLength(9)
        expect(repo.transactions.getAll()).toEqual([])
    })

    it('is not seeded again when opened a second time', () => {
        const db = openAppDatabase(memoryDatabase())
        const again = repository(openAppDatabase(db))
        for (const b of again.banks.getAll()) again.banks.delete(b.id)
        expect(repository(openAppDatabase(db)).banks.getAll()).toEqual([])
    })
})

describe('transactions', () => {
    it('reads back what was added, in the app format', () => {
        repo.transactions.add(tx)
        const [saved] = repo.transactions.getAll()
        expect(saved).toMatchObject(tx)
        expect(saved.id).toEqual(expect.any(Number))
    })

    it('defaults the recurrence fields', () => {
        repo.transactions.add({type: 'ingreso', amount: 10, periodicity: 'unico', date: '2026-02-01'})
        expect(repo.transactions.getAll()[0]).toMatchObject({periodicityMultiplier: 1, endDate: null, repeatsAnnually: false})
    })

    it('lists the newest date first', () => {
        repo.transactions.add({...tx, date: '2026-01-01'})
        repo.transactions.add({...tx, date: '2026-03-01'})
        repo.transactions.add({...tx, date: '2026-02-01'})
        expect(repo.transactions.getAll().map((t) => t.date)).toEqual(['2026-03-01', '2026-02-01', '2026-01-01'])
    })

    it('updates a record given a whole record read earlier', () => {
        repo.transactions.add(tx)
        const [saved] = repo.transactions.getAll()
        repo.transactions.update(saved.id, {...saved, endDate: '2026-03-14'})
        expect(repo.transactions.getAll()).toEqual([{...saved, endDate: '2026-03-14'}])
    })

    it('deletes a record', () => {
        repo.transactions.add(tx)
        repo.transactions.delete(repo.transactions.getAll()[0].id)
        expect(repo.transactions.getAll()).toEqual([])
    })

    it('rejects a type that does not exist', () => {
        expect(() => repo.transactions.add({...tx, type: 'regalo'})).toThrow()
    })
})

describe('banks, categories and concepts', () => {
    it('gives a bank the default colour', () => {
        repo.banks.add({name: 'Abanca'})
        expect(repo.banks.getAll()[0]).toMatchObject({name: 'Abanca', color: '#6366f1'})
    })

    it('sorts names as Spanish does', () => {
        repo.categories.add({name: 'Ópera', type: 'gasto'})
        repo.categories.add({name: 'ocio', type: 'gasto'})
        const names = repo.categories.getAll().map((c) => c.name)
        expect(names.indexOf('ocio')).toBeLessThan(names.indexOf('Ópera'))
        expect(names.indexOf('Ópera')).toBeLessThan(names.indexOf('Otros ingresos'))
    })

    it('updates only the fields given', () => {
        const bank = repo.banks.getAll()[0]
        repo.banks.update(bank.id, {name: 'Otro'})
        expect(repo.banks.getAll().find((b) => b.id === bank.id)).toEqual({...bank, name: 'Otro'})
    })

    it('keeps the transactions of a deleted bank or category, without it', () => {
        const bank = repo.banks.getAll()[0]
        const category = repo.categories.getAll()[0]
        repo.transactions.add({...tx, bankId: bank.id, categoryId: category.id})
        repo.banks.delete(bank.id)
        repo.categories.delete(category.id)
        expect(repo.transactions.getAll()[0]).toMatchObject({bankId: null, categoryId: null})
    })

    it('deletes the concepts of a deleted category', () => {
        const category = repo.categories.getAll()[0]
        repo.concepts.add({category_id: category.id, name: 'Nómina'})
        repo.transactions.add({...tx, conceptId: repo.concepts.getAll()[0].id})
        repo.categories.delete(category.id)
        expect(repo.concepts.getAll()).toEqual([])
        expect(repo.transactions.getAll()[0].conceptId).toBeNull()
    })

    it('rejects two concepts with the same name', () => {
        const [a, b] = repo.categories.getAll()
        repo.concepts.add({category_id: a.id, name: 'Luz'})
        expect(() => repo.concepts.add({category_id: b.id, name: 'Luz'})).toThrow()
    })
})

describe('importing an export of the Supabase version', () => {
    const exported = {
        version: 3,
        banks: [{id: 40, name: 'Santander', color: '#EC0000'}],
        categories: [{id: 70, name: 'Vivienda', type: 'gasto'}],
        concepts: [{id: 90, name: 'Alquiler', category_id: 70}],
        transactions: [{
            id: 500, type: 'gasto', categoryId: 70, bankId: 40, conceptId: 90, concept: null, amount: 650,
            periodicity: 'mensual', periodicityMultiplier: 1, date: '2026-01-01', endDate: null,
            repeatsAnnually: false, notes: null,
        }],
    }

    it('replaces everything and keeps the links between records', () => {
        repo.transactions.add(tx)
        repo.importData(exported)
        const [bank] = repo.banks.getAll()
        const [category] = repo.categories.getAll()
        const [concept] = repo.concepts.getAll()
        expect(bank).toMatchObject({name: 'Santander', color: '#EC0000'})
        expect(category).toMatchObject({name: 'Vivienda', type: 'gasto'})
        expect(concept).toMatchObject({name: 'Alquiler', category_id: category.id})
        expect(repo.transactions.getAll()).toEqual([
            expect.objectContaining({bankId: bank.id, categoryId: category.id, conceptId: concept.id, amount: 650, date: '2026-01-01'}),
        ])
    })

    it('reads an export without concepts, with text ids', () => {
        repo.importData({
            banks: [{id: 'b-1', name: 'ING', color: '#FF6B35'}],
            categories: [{id: 'c-1', name: 'Sueldo', type: 'ingreso'}],
            transactions: [{type: 'ingreso', categoryId: 'c-1', bankId: null, concept: 'Sueldo', amount: 3710, periodicity: 'mensual', date: '2026-01-01', notes: null}],
        })
        expect(repo.transactions.getAll()[0]).toMatchObject({
            categoryId: repo.categories.getAll()[0].id, bankId: null, conceptId: null, concept: 'Sueldo', periodicityMultiplier: 1,
        })
    })

    it('rejects a file that is not an export', () => {
        expect(() => repo.importData({foo: 1})).toThrow('Formato inválido')
    })

    it('changes nothing when a record cannot be imported', () => {
        const before = repo.banks.getAll()
        const broken = {...exported, transactions: [{...exported.transactions[0], type: 'regalo'}]}
        expect(() => repo.importData(broken)).toThrow()
        expect(repo.banks.getAll()).toEqual(before)
        expect(repo.transactions.getAll()).toEqual([])
    })
})
