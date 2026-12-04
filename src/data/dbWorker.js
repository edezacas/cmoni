// Owns the database. It runs in a worker because the OPFS storage it uses
// only allows synchronous access from workers.
import sqlite3InitModule from '@sqlite.org/sqlite-wasm'
import {createBackup, restoreBackup} from './backup.js'
import {openAppDatabase} from './database.js'
import {repository} from './repository.js'

async function open() {
    const sqlite3 = await sqlite3InitModule()
    // The pool takes an exclusive lock: a second tab of the app cannot open it.
    const pool = await sqlite3.installOpfsSAHPoolVfs({name: 'cmoni'})
    const db = openAppDatabase(new pool.OpfsSAHPoolDb('/cmoni.db'))
    return {
        ...repository(db),
        ready: () => true,
        createBackup: () => createBackup(sqlite3, db),
        restoreBackup: (backup) => restoreBackup(sqlite3, db, backup),
    }
}

const ready = open()

// A request is {id, method, args}, with method a path such as 'transactions.add'.
self.onmessage = async ({data}) => {
    try {
        const method = data.method.split('.').reduce((target, key) => target[key], await ready)
        self.postMessage({id: data.id, result: await method(...data.args)})
    } catch (e) {
        self.postMessage({id: data.id, error: e instanceof Error ? e.message : String(e)})
    }
}
