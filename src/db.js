/**
 * db.js — the app's data, for the views.
 *
 * The data lives in a SQLite database in the browser, owned by a worker
 * (data/dbWorker.js). Every call returns a promise; a failure rejects it.
 */
import {BackupService} from './data/backupService.js'

const worker = new Worker(new URL('./data/dbWorker.js', import.meta.url), {type: 'module'})
const pending = new Map()
let nextId = 0

worker.onmessage = ({data}) => {
    const call = pending.get(data.id)
    pending.delete(data.id)
    if ('error' in data) call.reject(new Error(data.error))
    else call.resolve(data.result)
}

const call = (method, ...args) =>
    new Promise((resolve, reject) => {
        const id = nextId++
        pending.set(id, {resolve, reject})
        worker.postMessage({id, method, args})
    })

/** Rejects when the database cannot be opened, for example because another tab has it. */
export const ready = call('ready')

export const backup = new BackupService({
    database: {
        createBackup: () => call('createBackup'),
        restoreBackup: (bytes) => call('restoreBackup', bytes),
    },
    store: localStorage,
    fetch: (...args) => fetch(...args),
    appKey: import.meta.env.VITE_DROPBOX_APP_KEY,
    redirectUri: `${location.origin}/dropbox`,
})

// A tab may be closed right after a change, before it is ever hidden, so the
// backup also runs a few seconds after the last change.
let backupTimer
const changeListeners = new Set()

/** Calls `fn` after every write, so a view can read the data again. Returns the way to stop. */
export function onDataChange(fn) {
    changeListeners.add(fn)
    return () => changeListeners.delete(fn)
}

const read = (method) => (...args) => call(method, ...args)
const write = (method) => async (...args) => {
    await call(method, ...args)
    changeListeners.forEach((fn) => fn())
    backup.markChanged()
    clearTimeout(backupTimer)
    backupTimer = setTimeout(() => backup.backUpIfNeeded(), 5000)
}
const table = (name) => ({
    getAll: read(`${name}.getAll`),
    add:    write(`${name}.add`),
    update: write(`${name}.update`),
    delete: write(`${name}.delete`),
})

export const db = {
    transactions: {
        ...table('transactions'),
        skipOccurrence:    write('transactions.skipOccurrence'),
        replaceOccurrence: write('transactions.replaceOccurrence'),
        endBefore:         write('transactions.endBefore'),
        splitAt:           write('transactions.splitAt'),
        restore:           write('transactions.restore'),
    },
    banks:        table('banks'),
    categories:   table('categories'),
    concepts:     table('concepts'),
}

/** Replaces everything with a JSON export of the version that kept its data in Supabase. */
export const importData = write('importData')
