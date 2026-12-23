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

describe('restoring a transaction, to undo a change', () => {
    const series = {...tx, periodicityMultiplier: 1, repeatsAnnually: false, date: '2026-01-15', endDate: null}
    const saved = () => repo.transactions.getAll()

    it('brings back a deleted transaction with its id, so occurrences keep pointing at it', () => {
        repo.transactions.add(series)
        const [before] = saved()
        repo.transactions.delete(before.id)
        repo.transactions.restore(before)
        expect(saved()).toEqual([before])
    })

    it('undoes skipping a date or ending a series', () => {
        repo.transactions.add(series)
        const [before] = saved()
        repo.transactions.skipOccurrence(before.id, '2026-03-15')
        repo.transactions.endBefore(before.id, '2026-05-15')
        repo.transactions.restore(before)
        expect(saved()).toEqual([before])
    })

    it('restores a series that ending it before its first date deleted', () => {
        repo.transactions.add(series)
        const [before] = saved()
        repo.transactions.endBefore(before.id, '2026-01-15')
        expect(saved()).toEqual([])
        repo.transactions.restore(before)
        expect(saved()).toEqual([before])
    })
})

describe('one occurrence of a recurring transaction', () => {
    const series = {...tx, periodicityMultiplier: 1, repeatsAnnually: false, date: '2026-01-15', endDate: '2026-06-15'}
    const saved = () => repo.transactions.getAll()
    const oneOff = {type: 'gasto', amount: 700, periodicity: 'unico', date: '2026-03-15', notes: 'subida'}

    it('starts with no skipped dates', () => {
        repo.transactions.add(series)
        expect(saved()[0].skippedDates).toEqual([])
    })

    it('skips one date of the series', () => {
        repo.transactions.add(series)
        repo.transactions.skipOccurrence(saved()[0].id, '2026-03-15')
        repo.transactions.skipOccurrence(saved()[0].id, '2026-05-15')
        expect(saved()[0].skippedDates).toEqual(['2026-03-15', '2026-05-15'])
    })

    it('leaves the rest of the series as it was when skipping a date or ending it', () => {
        const bank = repo.banks.getAll()[0]
        const category = repo.categories.getAll()[0]
        repo.transactions.add({...series, bankId: bank.id, categoryId: category.id, periodicityMultiplier: 2, repeatsAnnually: true})
        const [before] = saved()
        repo.transactions.skipOccurrence(before.id, '2026-03-15')
        repo.transactions.endBefore(before.id, '2026-05-01')
        expect(saved()).toEqual([{...before, skippedDates: ['2026-03-15'], endDate: '2026-04-30'}])
    })

    it('keeps the skipped dates when the series is updated without them', () => {
        repo.transactions.add(series)
        const {id} = saved()[0]
        repo.transactions.skipOccurrence(id, '2026-03-15')
        const {skippedDates, ...withoutSkips} = saved()[0]
        repo.transactions.update(id, {...withoutSkips, amount: 700})
        expect(saved()[0]).toMatchObject({amount: 700, skippedDates: ['2026-03-15']})
    })

    it('replaces one occurrence with a one-off transaction', () => {
        repo.transactions.add(series)
        const {id} = saved()[0]
        repo.transactions.replaceOccurrence(id, '2026-03-15', oneOff)
        expect(saved()).toHaveLength(2)
        expect(saved().find((t) => t.id === id)).toMatchObject({skippedDates: ['2026-03-15'], amount: 650.5})
        expect(saved().find((t) => t.id !== id)).toMatchObject({periodicity: 'unico', date: '2026-03-15', amount: 700, notes: 'subida'})
    })

    it('changes nothing when the replacement cannot be saved', () => {
        repo.transactions.add(series)
        const before = saved()
        expect(() => repo.transactions.replaceOccurrence(before[0].id, '2026-03-15', {...oneOff, type: 'regalo'})).toThrow()
        expect(saved()).toEqual(before)
    })

    it('ends the series the day before an occurrence', () => {
        repo.transactions.add(series)
        repo.transactions.endBefore(saved()[0].id, '2026-03-01')
        expect(saved()[0].endDate).toBe('2026-02-28')
    })

    it('deletes the series when it ends before its first occurrence', () => {
        repo.transactions.add(series)
        repo.transactions.endBefore(saved()[0].id, '2026-01-15')
        expect(saved()).toEqual([])
    })

    it('splits the series: the old one ends, a new one starts on the new date', () => {
        repo.transactions.add(series)
        const {id} = saved()[0]
        repo.transactions.skipOccurrence(id, '2026-02-15')
        repo.transactions.skipOccurrence(id, '2026-05-15')
        repo.transactions.splitAt(id, {...series, amount: 700, date: '2026-04-15'})
        const old = saved().find((t) => t.id === id)
        const next = saved().find((t) => t.id !== id)
        expect(old).toMatchObject({date: '2026-01-15', endDate: '2026-04-14', amount: 650.5})
        expect(next).toMatchObject({date: '2026-04-15', endDate: '2026-06-15', amount: 700, skippedDates: ['2026-05-15']})
    })

    it('updates the whole series when the split date is not after its start', () => {
        repo.transactions.add(series)
        const {id} = saved()[0]
        repo.transactions.splitAt(id, {...series, amount: 700, date: '2026-01-15'})
        expect(saved()).toEqual([expect.objectContaining({id, amount: 700, date: '2026-01-15'})])
    })

    it('changes nothing when the new part of a split cannot be saved', () => {
        repo.transactions.add(series)
        const before = saved()
        expect(() => repo.transactions.splitAt(before[0].id, {...series, type: 'regalo', date: '2026-04-15'})).toThrow()
        expect(saved()).toEqual(before)
    })
})

describe('a database from schema version 1', () => {
    it('is brought up to date and keeps its transactions, with no skipped dates', () => {
        const db = openAppDatabase(memoryDatabase())
        repository(db).transactions.add(tx)
        db.exec('ALTER TABLE transactions DROP COLUMN skipped_dates')
        db.exec('ALTER TABLE categories DROP COLUMN spent_next_month')
        db.exec('PRAGMA user_version = 1')
        const [saved] = repository(openAppDatabase(db)).transactions.getAll()
        expect(saved).toMatchObject({...tx, skippedDates: []})
        expect(Number(db.selectValue('PRAGMA user_version'))).toBe(3)
    })
})

const settings = (repo) => Object.fromEntries(repo.categories.getAll().map((c) => [c.name, c.spent_next_month]))
const onlySalary = {
    'Sueldo': 1, 'Otros ingresos': 0, 'Vivienda': 0, 'Parking & Vehículos': 0, 'Niños': 0, 'Autónomo': 0, 'Varios': 0,
    'Ahorro': 0, 'Inversión': 0,
}
const salaryCategory = (repo) => repo.categories.getAll().find((c) => c.name === 'Sueldo')

describe('categories whose income is spent the next month', () => {
    const version2 = () => {
        const db = openAppDatabase(memoryDatabase())
        db.exec('ALTER TABLE categories DROP COLUMN spent_next_month')
        db.exec('PRAGMA user_version = 2')
        return db
    }

    it('are only Sueldo in a new database', () => {
        expect(settings(repo)).toEqual(onlySalary)
    })

    it('are only Sueldo after updating a version 2 file, which keeps its transactions', () => {
        const db = version2()
        repository(db).transactions.add(tx)
        const updated = repository(openAppDatabase(db))
        expect(settings(updated)).toEqual(onlySalary)
        expect(updated.transactions.getAll()).toEqual([expect.objectContaining(tx)])
    })

    it('are none when Sueldo was renamed', () => {
        const db = version2()
        db.exec("UPDATE categories SET name = 'Nómina' WHERE name = 'Sueldo'")
        expect(Object.values(settings(repository(openAppDatabase(db))))).not.toContain(1)
    })

    it('do not include a category that is not income or not named exactly Sueldo', () => {
        const db = version2()
        repository(db).categories.add({name: 'Sueldo', type: 'gasto'})
        repository(db).categories.add({name: 'sueldo', type: 'ingreso'})
        const on = repository(openAppDatabase(db)).categories.getAll().filter((c) => c.spent_next_month)
        expect(on.map((c) => [c.name, c.type])).toEqual([['Sueldo', 'ingreso']])
    })

    it('stay off once turned off, when the database is opened again', () => {
        const db = openAppDatabase(memoryDatabase())
        const {id} = salaryCategory(repository(db))
        repository(db).categories.update(id, {spent_next_month: 0})
        expect(salaryCategory(repository(openAppDatabase(db))).spent_next_month).toBe(0)
    })

    it('keep the setting when updated without it', () => {
        const {id} = salaryCategory(repo)
        repo.categories.update(id, {name: 'Nómina', type: 'ingreso'})
        expect(settings(repo)['Nómina']).toBe(1)
    })

    it('leaves a version 2 file as it was when updating it fails', () => {
        const db = version2()
        db.exec("CREATE TRIGGER fail BEFORE UPDATE ON categories BEGIN SELECT RAISE(ABORT, 'boom'); END")
        expect(() => openAppDatabase(db)).toThrow('boom')
        expect(Number(db.selectValue('PRAGMA user_version'))).toBe(2)
        expect(db.selectValues("SELECT name FROM pragma_table_info('categories')")).not.toContain('spent_next_month')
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

    it('turns the setting on only for Sueldo of type income when the export lacks it', () => {
        repo.importData({...exported, concepts: [], transactions: [], categories: [
            {id: 1, name: 'Sueldo', type: 'ingreso'},
            {id: 2, name: 'Otros ingresos', type: 'ingreso'},
            {id: 3, name: 'Sueldo', type: 'gasto'},
        ]})
        expect(repo.categories.getAll().map((c) => [c.name, c.type, c.spent_next_month]).sort())
            .toEqual([['Otros ingresos', 'ingreso', 0], ['Sueldo', 'gasto', 0], ['Sueldo', 'ingreso', 1]])
    })

    it('keeps the setting that an export brings', () => {
        repo.importData({...exported, concepts: [], transactions: [], categories: [
            {id: 1, name: 'Sueldo', type: 'ingreso', spent_next_month: 0},
            {id: 2, name: 'Otros ingresos', type: 'ingreso', spent_next_month: 1},
        ]})
        expect(settings(repo)).toEqual({'Sueldo': 0, 'Otros ingresos': 1})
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
