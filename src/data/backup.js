import {openAppDatabase} from './database.js'
import {columns} from './repository.js'

export class BackupError extends Error {}

const tables = Object.keys(columns)

/** A gzipped snapshot of the whole database. */
export function createBackup(sqlite3, db) {
    return transform(sqlite3.capi.sqlite3_js_db_export(db), new CompressionStream('gzip'))
}

/**
 * Replaces all the data in `db` with the contents of `backup`, in one
 * transaction: either everything is replaced or nothing changes.
 */
export async function restoreBackup(sqlite3, db, backup) {
    let raw
    try {
        raw = await transform(backup, new DecompressionStream('gzip'))
    } catch {
        throw new BackupError('not a cMoni backup')
    }
    const migrated = validated(sqlite3, raw)

    db.exec("ATTACH DATABASE ':memory:' AS backup")
    try {
        deserialize(sqlite3, db, migrated, 'backup')
        db.transaction(() => {
            // Children first when emptying and parents first when filling, so no foreign key is ever broken.
            for (const table of [...tables].reverse()) db.exec(`DELETE FROM main.${table}`)
            for (const table of tables) {
                const cols = db.selectValues(`SELECT name FROM pragma_table_info('${table}', 'main')`).join(', ')
                db.exec(`INSERT INTO main.${table} (${cols}) SELECT ${cols} FROM backup.${table}`)
            }
        })
    } finally {
        db.exec('DETACH DATABASE backup')
    }
}

/**
 * The backup brought up to the current schema. Opening it with the app schema
 * first would turn any empty or foreign file into a valid database, and
 * restoring that would erase everything.
 */
function validated(sqlite3, raw) {
    const staging = new sqlite3.oo1.DB(':memory:')
    try {
        let isBackup = false
        try {
            deserialize(sqlite3, staging, raw)
            const version = Number(staging.selectValue('PRAGMA user_version'))
            const found = staging.selectValue("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'transactions'")
            isBackup = version > 0 && found !== undefined
        } catch {
            // Not a database at all.
        }
        if (!isBackup) throw new BackupError('not a cMoni backup')
        openAppDatabase(staging)
        return sqlite3.capi.sqlite3_js_db_export(staging)
    } finally {
        staging.close()
    }
}

/** Loads a database file's bytes into `schema` of `db`, replacing what it held. */
function deserialize(sqlite3, db, bytes, schema = 'main') {
    const p = sqlite3.wasm.allocFromTypedArray(bytes)
    const rc = sqlite3.capi.sqlite3_deserialize(
        db.pointer, schema, p, bytes.length, bytes.length,
        sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE | sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE,
    )
    if (rc !== 0) throw new Error(`cannot load the database: ${sqlite3.capi.sqlite3_js_rc_str(rc)}`)
}

async function transform(bytes, stream) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())
}
