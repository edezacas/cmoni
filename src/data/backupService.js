import {Dropbox, DropboxError, finishLogin, startLogin} from './dropbox.js'

/** The single file the automatic backup keeps replacing. */
export const automaticName = 'cmoni.db.gz'

const copyPattern = /^cmoni-\d{4}-\d{2}-\d{2}\.db\.gz$/

/** A separate copy: one file per local day, a later one on the same day replaces the earlier. */
function copyName(day) {
    const two = (n) => String(n).padStart(2, '0')
    return `cmoni-${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}.db.gz`
}

const tokenKey = 'dropbox_refresh_token'
const pendingKey = 'backup_pending'
const lastKey = 'backup_last'
const reconnectKey = 'backup_reconnect'
const revisionKey = 'backup_revision'
const conflictKey = 'backup_conflict'
const loginKey = 'dropbox_login'
const failingAfterMs = 3 * 86_400_000

/**
 * Keeps a copy of the database in the user's Dropbox: one automatic file,
 * replaced after each change, plus the separate copies the user asks for.
 *
 * Its state lives in the browser's storage, not in the database, so a
 * restored backup does not bring back an old sign-in or backup date.
 */
export class BackupService {
    #database
    #store
    #fetch
    #appKey
    #redirectUri
    #now
    #listeners = new Set()
    #changes = 0
    #running = false
    #error

    /**
     * `database` gives `createBackup()` and `restoreBackup(bytes)`; `store` is
     * the part of localStorage used; `redirectUri` is the app's own address
     * Dropbox sends the user back to.
     */
    constructor({database, store, fetch, appKey, redirectUri, now = () => new Date()}) {
        this.#database = database
        this.#store = store
        this.#fetch = fetch
        this.#appKey = appKey
        this.#redirectUri = redirectUri
        this.#now = now
    }

    /** Calls `listener` whenever the state shown to the user may have changed; returns the unsubscribe. */
    subscribe(listener) {
        this.#listeners.add(listener)
        return () => this.#listeners.delete(listener)
    }

    #notify() {
        for (const l of this.#listeners) l()
    }

    get connected() {
        return this.#store.getItem(tokenKey) !== null
    }

    get busy() {
        return this.#running
    }

    /** Why the last automatic backup failed, or undefined when it worked. */
    get lastError() {
        return this.#error
    }

    /** When the last automatic backup reached Dropbox. */
    get lastBackup() {
        const ms = this.#store.getItem(lastKey)
        return ms === null ? undefined : new Date(Number(ms))
    }

    get #pending() {
        return this.#store.getItem(pendingKey) !== 'false'
    }

    /**
     * 'notConnected': the data exists only on this device.
     * 'reconnect': Dropbox rejects the stored sign-in.
     * 'conflict': the file in Dropbox is not the one this device last uploaded; the user must decide.
     * 'failing': there are changes that could not be uploaded for days.
     */
    get warning() {
        if (!this.connected) return 'notConnected'
        if (this.#store.getItem(reconnectKey) === 'true') return 'reconnect'
        if (this.#store.getItem(conflictKey) === 'true') return 'conflict'
        const last = this.lastBackup
        const late = !last || this.#now().getTime() - last.getTime() >= failingAfterMs
        return this.#pending && late ? 'failing' : 'none'
    }

    #dropbox() {
        return new Dropbox(this.#fetch, this.#appKey, this.#store.getItem(tokenKey))
    }

    /** Call after any change to the data. */
    markChanged() {
        this.#changes++
        this.#store.setItem(pendingKey, 'true')
    }

    /**
     * Starts a sign-in and returns the Dropbox address to open. The attempt is
     * kept in storage because the page leaves for Dropbox and comes back. With
     * `backUp` false nothing is uploaded afterwards, so signing in only to
     * restore never touches the file in Dropbox. With `typedCode` Dropbox shows
     * the code for the user to type in, for when it cannot send them back.
     */
    async beginConnect({backUp, typedCode = false}) {
        const login = await startLogin(this.#appKey, typedCode ? undefined : this.#redirectUri)
        this.#store.setItem(loginKey, JSON.stringify({login, backUp}))
        return login.url
    }

    /**
     * Finishes the sign-in started by `beginConnect` with the code Dropbox
     * gave. Undefined when no sign-in was in progress.
     */
    async completeConnect(code) {
        const saved = this.#store.getItem(loginKey)
        if (saved === null) return undefined
        const {login, backUp} = JSON.parse(saved)
        this.#store.removeItem(loginKey)
        this.#store.setItem(tokenKey, await finishLogin(this.#fetch, login, code))
        this.#store.removeItem(reconnectKey)
        this.#store.setItem(pendingKey, backUp ? 'true' : 'false')
        this.#notify()
        if (backUp) await this.backUpIfNeeded()
        return {backUp}
    }

    /** Forgets the sign-in, and with it which file in Dropbox was this device's. */
    disconnect() {
        for (const key of [tokenKey, reconnectKey, revisionKey, conflictKey]) this.#store.removeItem(key)
        this.#notify()
    }

    /**
     * Uploads the automatic backup when there are changes since the last one.
     * It never replaces a file this device did not upload: that raises the
     * 'conflict' warning and waits for `overwrite` or `restore`. A failure is
     * not thrown: the changes stay pending for the next call, and `lastError`
     * and `warning` report it.
     */
    async backUpIfNeeded() {
        if (!this.connected || !this.#pending || this.#running || this.#store.getItem(conflictKey) === 'true') return
        await this.#upload(this.#store.getItem(revisionKey) ?? 'none').catch(() => {})
    }

    /** Replaces the file in Dropbox with this device's data, whoever uploaded it. */
    async overwrite() {
        await this.#upload('any')
    }

    async #upload(expected) {
        this.#running = true
        this.#notify()
        try {
            const seen = this.#changes
            const revision = await this.#dropbox().upload(automaticName, await this.#database.createBackup(), expected)
            this.#store.setItem(revisionKey, revision)
            this.#store.setItem(lastKey, String(this.#now().getTime()))
            this.#store.removeItem(reconnectKey)
            this.#store.removeItem(conflictKey)
            if (this.#changes === seen) this.#store.setItem(pendingKey, 'false')
            this.#error = undefined
        } catch (e) {
            if (e instanceof DropboxError && e.conflict) {
                this.#store.setItem(conflictKey, 'true')
                return
            }
            this.#error = e instanceof Error ? e.message : String(e)
            if (e instanceof DropboxError && e.reconnect) this.#store.setItem(reconnectKey, 'true')
            throw e
        } finally {
            this.#running = false
            this.#notify()
        }
    }

    /** Saves today's separate copy in Dropbox and returns its name. The app never deletes these. */
    async saveCopy() {
        const name = copyName(this.#now())
        await this.#dropbox().upload(name, await this.#database.createBackup(), 'any')
        return name
    }

    /** The backups in Dropbox: the automatic file, then the separate copies from the newest. */
    async backups() {
        const names = await this.#dropbox().list()
        return [...names.filter((n) => n === automaticName), ...names.filter((n) => copyPattern.test(n)).sort().reverse()]
    }

    /** Replaces all the data with the backup `name` from Dropbox. */
    async restore(name) {
        const dropbox = this.#dropbox()
        const revision = name === automaticName ? await dropbox.revision(name) : undefined
        await this.restoreFile(await dropbox.download(name))
        if (revision) {
            // The data is now that file: nothing to upload, and the next backup may replace it.
            this.#store.setItem(revisionKey, revision)
            this.#store.setItem(pendingKey, 'false')
            this.#store.removeItem(conflictKey)
            this.#notify()
        }
    }

    /** The backup as a file the user can keep anywhere. */
    export() {
        return this.#database.createBackup()
    }

    /** Replaces all the data with an exported or downloaded backup. */
    async restoreFile(backup) {
        await this.#database.restoreBackup(backup)
        this.markChanged()
    }
}
