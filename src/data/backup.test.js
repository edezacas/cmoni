import {describe, it, expect} from 'vitest'
import {BackupError, createBackup, restoreBackup} from './backup.js'
import {openAppDatabase} from './database.js'
import {repository} from './repository.js'
import {memoryDatabase, sqlite3} from './testDatabase.js'

const appDatabase = () => openAppDatabase(memoryDatabase())

const gzip = async (bytes) =>
    new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())

function withData() {
    const db = appDatabase()
    const repo = repository(db)
    const category = repo.categories.getAll()[0]
    repo.concepts.add({category_id: category.id, name: 'Nómina'})
    repo.transactions.add({
        type: 'ingreso', categoryId: category.id, conceptId: repo.concepts.getAll()[0].id, bankId: repo.banks.getAll()[0].id,
        amount: 3710, periodicity: 'mensual', date: '2026-01-01',
    })
    return {db, repo}
}

const everything = (repo) => ({
    banks: repo.banks.getAll(), categories: repo.categories.getAll(),
    concepts: repo.concepts.getAll(), transactions: repo.transactions.getAll(),
})

describe('backup', () => {
    it('restores into another device exactly what was saved', async () => {
        const source = withData()
        const target = appDatabase()
        repository(target).transactions.add({type: 'gasto', amount: 1, periodicity: 'unico', date: '2025-05-05'})

        await restoreBackup(sqlite3, target, await createBackup(sqlite3, source.db))

        expect(everything(repository(target))).toEqual(everything(source.repo))
    })

    const settings = (repo) => repo.categories.getAll().filter((c) => c.spent_next_month).map((c) => c.name)

    it('gives Sueldo the setting when restoring a version 2 backup', async () => {
        const source = withData()
        source.db.exec('ALTER TABLE categories DROP COLUMN spent_next_month')
        source.db.exec('PRAGMA user_version = 2')
        const target = appDatabase()

        await restoreBackup(sqlite3, target, await createBackup(sqlite3, source.db))

        expect(settings(repository(target))).toEqual(['Sueldo'])
        expect(repository(target).transactions.getAll()).toEqual(source.repo.transactions.getAll())
    })

    it('restores the setting as it was saved', async () => {
        const source = withData()
        for (const c of source.repo.categories.getAll()) {
            source.repo.categories.update(c.id, {spent_next_month: c.name === 'Otros ingresos' ? 1 : 0})
        }
        const target = appDatabase()

        await restoreBackup(sqlite3, target, await createBackup(sqlite3, source.db))

        expect(settings(repository(target))).toEqual(['Otros ingresos'])
    })

    it.each([
        ['bytes that are not gzip', async () => new Uint8Array([1, 2, 3])],
        ['a gzip of something else', () => gzip(new TextEncoder().encode('hola'))],
        ['an empty database', async () => gzip(sqlite3.capi.sqlite3_js_db_export(memoryDatabase()))],
    ])('rejects %s and changes nothing', async (_, file) => {
        const {db, repo} = withData()
        const before = everything(repo)
        await expect(restoreBackup(sqlite3, db, await file())).rejects.toThrow(BackupError)
        expect(everything(repo)).toEqual(before)
    })

    it('changes nothing when the backup fails halfway', async () => {
        const damaged = withData()
        damaged.db.exec('PRAGMA foreign_keys = OFF; DROP TABLE concepts')
        const {db, repo} = withData()
        repo.banks.add({name: 'Solo aquí'})
        const before = everything(repo)

        await expect(restoreBackup(sqlite3, db, await createBackup(sqlite3, damaged.db))).rejects.toThrow()

        expect(everything(repo)).toEqual(before)
    })
})
