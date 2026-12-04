import {describe, it, expect, beforeEach} from 'vitest'
import {BackupService} from './backupService.js'
import {FakeDropbox} from './fakeDropbox.js'

const text = (bytes) => new TextDecoder().decode(bytes)
const bytes = (s) => new TextEncoder().encode(s)

/** One device: its data is a string, its browser storage a Map. */
function device(dropbox, data = 'datos') {
    const map = new Map()
    const device = {
        data,
        now: new Date(2026, 11, 4, 10, 0),
        store: {
            getItem: (k) => map.get(k) ?? null,
            setItem: (k, v) => { map.set(k, String(v)) },
            removeItem: (k) => { map.delete(k) },
        },
    }
    device.service = new BackupService({
        database: {
            createBackup: async () => bytes(device.data),
            restoreBackup: async (b) => {
                if (text(b) === 'roto') throw new Error('not a cMoni backup')
                device.data = text(b)
            },
        },
        store: device.store,
        fetch: dropbox.fetch,
        appKey: 'key',
        redirectUri: 'https://app.cmoni.workers.dev/dropbox',
        now: () => device.now,
    })
    device.connect = async (backUp = true) => {
        await device.service.beginConnect({backUp})
        return device.service.completeConnect('code-1')
    }
    return device
}

let dropbox
beforeEach(() => { dropbox = new FakeDropbox() })

const stored = (name) => text(dropbox.files.get(`/${name}`))

describe('connecting', () => {
    it('warns while Dropbox is not connected', () => {
        expect(device(dropbox).service.warning).toBe('notConnected')
    })

    it('sends the user to Dropbox and back to the app', async () => {
        const url = new URL(await device(dropbox).service.beginConnect({backUp: true}))
        expect(url.origin + url.pathname).toBe('https://www.dropbox.com/oauth2/authorize')
        expect(url.searchParams.get('client_id')).toBe('key')
        expect(url.searchParams.get('redirect_uri')).toBe('https://app.cmoni.workers.dev/dropbox')
    })

    it('asks Dropbox to show the code when the user will type it', async () => {
        const url = new URL(await device(dropbox).service.beginConnect({backUp: true, typedCode: true}))
        expect(url.searchParams.has('redirect_uri')).toBe(false)
    })

    it('uploads the first backup as the single automatic file', async () => {
        const d = device(dropbox)
        expect(await d.connect()).toEqual({backUp: true})
        expect(d.service.connected).toBe(true)
        expect(d.service.warning).toBe('none')
        expect([...dropbox.files.keys()]).toEqual(['/cmoni.db.gz'])
        expect(stored('cmoni.db.gz')).toBe('datos')
        expect(d.service.lastBackup).toEqual(d.now)
    })

    it('uploads nothing when connecting only to restore', async () => {
        dropbox.put('cmoni.db.gz', bytes('del otro'))
        const d = device(dropbox)
        await d.connect(false)
        await d.service.backUpIfNeeded()
        expect(dropbox.uploads).toBe(0)
        expect(stored('cmoni.db.gz')).toBe('del otro')
    })

    it('rejects a wrong code and stays disconnected', async () => {
        const d = device(dropbox)
        await d.service.beginConnect({backUp: true})
        await expect(d.service.completeConnect('otro')).rejects.toThrow()
        expect(d.service.connected).toBe(false)
    })

    it('ignores a code when no sign-in was started', async () => {
        expect(await device(dropbox).service.completeConnect('code-1')).toBeUndefined()
    })
})

describe('the automatic backup', () => {
    it('replaces the same file after each change', async () => {
        const d = device(dropbox)
        await d.connect()
        d.data = 'mas datos'
        d.service.markChanged()
        await d.service.backUpIfNeeded()
        expect([...dropbox.files.keys()]).toEqual(['/cmoni.db.gz'])
        expect(stored('cmoni.db.gz')).toBe('mas datos')
    })

    it('uploads nothing when nothing changed', async () => {
        const d = device(dropbox)
        await d.connect()
        await d.service.backUpIfNeeded()
        expect(dropbox.uploads).toBe(1)
    })

    it('keeps a change made while uploading for the next backup', async () => {
        const d = device(dropbox)
        await d.connect()
        d.service.markChanged()
        dropbox.onUpload = () => { dropbox.onUpload = undefined; d.service.markChanged() }
        await d.service.backUpIfNeeded()
        await d.service.backUpIfNeeded()
        expect(dropbox.uploads).toBe(3)
    })

    it('keeps the changes pending when there is no connection, and warns after 3 days', async () => {
        const d = device(dropbox)
        await d.connect()
        d.data = 'nuevo'
        d.service.markChanged()
        dropbox.offline = true
        await d.service.backUpIfNeeded()
        expect(d.service.lastError).toBe('Failed to fetch')
        expect(d.service.warning).toBe('none')

        d.now = new Date(2026, 11, 7, 10, 0)
        expect(d.service.warning).toBe('failing')

        dropbox.offline = false
        await d.service.backUpIfNeeded()
        expect(stored('cmoni.db.gz')).toBe('nuevo')
        expect(d.service.warning).toBe('none')
        expect(d.service.lastError).toBeUndefined()
    })

    it('asks to connect again when Dropbox rejects the sign-in', async () => {
        const d = device(dropbox)
        await d.connect()
        d.store.setItem('dropbox_refresh_token', 'revocado')
        d.service.markChanged()
        await d.service.backUpIfNeeded()
        expect(d.service.warning).toBe('reconnect')
    })
})

describe('two devices', () => {
    async function conflict() {
        const phone = device(dropbox, 'movil')
        const laptop = device(dropbox, 'portatil')
        await laptop.connect()
        await phone.connect()
        return {phone, laptop}
    }

    it('does not replace the file another device uploaded first', async () => {
        const {phone} = await conflict()
        expect(stored('cmoni.db.gz')).toBe('portatil')
        expect(phone.service.warning).toBe('conflict')
    })

    it('does not replace the file another device changed since this one last uploaded', async () => {
        const {phone, laptop} = await conflict()
        await phone.service.overwrite()
        laptop.data = 'portatil 2'
        laptop.service.markChanged()
        await laptop.service.backUpIfNeeded()
        expect(stored('cmoni.db.gz')).toBe('movil')
        expect(laptop.service.warning).toBe('conflict')
    })

    it('keeps asking until the user decides', async () => {
        const {phone} = await conflict()
        phone.service.markChanged()
        await phone.service.backUpIfNeeded()
        expect(stored('cmoni.db.gz')).toBe('portatil')
        expect(phone.service.warning).toBe('conflict')
    })

    it('replaces the file when the user confirms, and goes on backing up', async () => {
        const {phone} = await conflict()
        await phone.service.overwrite()
        expect(stored('cmoni.db.gz')).toBe('movil')
        expect(phone.service.warning).toBe('none')

        phone.data = 'movil 2'
        phone.service.markChanged()
        await phone.service.backUpIfNeeded()
        expect(stored('cmoni.db.gz')).toBe('movil 2')
    })

    it('goes on backing up after the user restores the other device\'s file', async () => {
        const {phone} = await conflict()
        await phone.service.restore('cmoni.db.gz')
        expect(phone.data).toBe('portatil')
        expect(phone.service.warning).toBe('none')

        phone.data = 'portatil y movil'
        phone.service.markChanged()
        await phone.service.backUpIfNeeded()
        expect(stored('cmoni.db.gz')).toBe('portatil y movil')
    })

    it('stays in conflict when replacing the file fails', async () => {
        const {phone} = await conflict()
        dropbox.offline = true
        await expect(phone.service.overwrite()).rejects.toThrow('Failed to fetch')
        expect(phone.service.warning).toBe('conflict')
    })
})

describe('separate copies', () => {
    it('saves a file for the day next to the automatic one', async () => {
        const d = device(dropbox)
        await d.connect()
        expect(await d.service.saveCopy()).toBe('cmoni-2026-12-04.db.gz')
        expect(stored('cmoni-2026-12-04.db.gz')).toBe('datos')
        expect(stored('cmoni.db.gz')).toBe('datos')
    })

    it('replaces the copy of the same day and keeps those of other days', async () => {
        const d = device(dropbox)
        await d.connect()
        await d.service.saveCopy()
        d.data = 'tarde'
        await d.service.saveCopy()
        d.now = new Date(2026, 11, 5, 9, 0)
        d.data = 'otro dia'
        await d.service.saveCopy()
        expect(stored('cmoni-2026-12-04.db.gz')).toBe('tarde')
        expect(stored('cmoni-2026-12-05.db.gz')).toBe('otro dia')
    })

    it('reports a copy that could not be saved', async () => {
        const d = device(dropbox)
        await d.connect()
        dropbox.offline = true
        await expect(d.service.saveCopy()).rejects.toThrow('Failed to fetch')
    })

    it('lists the automatic file first, then the copies from the newest, and nothing else', async () => {
        const d = device(dropbox)
        await d.connect()
        dropbox.put('cmoni-2026-11-30.db.gz', bytes('a'))
        dropbox.put('cmoni-2026-12-02.db.gz', bytes('b'))
        dropbox.put('notas.txt', bytes('c'))
        expect(await d.service.backups()).toEqual(['cmoni.db.gz', 'cmoni-2026-12-02.db.gz', 'cmoni-2026-11-30.db.gz'])
    })
})

describe('restoring', () => {
    it('replaces the data with a separate copy and uploads it as the automatic file', async () => {
        const d = device(dropbox)
        await d.connect()
        dropbox.put('cmoni-2026-11-30.db.gz', bytes('noviembre'))
        await d.service.restore('cmoni-2026-11-30.db.gz')
        expect(d.data).toBe('noviembre')
        await d.service.backUpIfNeeded()
        expect(stored('cmoni.db.gz')).toBe('noviembre')
    })

    it('restores on a new device without uploading, then backs up over the restored file', async () => {
        dropbox.put('cmoni.db.gz', bytes('del otro'))
        const d = device(dropbox, 'vacio')
        await d.connect(false)
        await d.service.restore('cmoni.db.gz')
        expect(d.data).toBe('del otro')
        d.data = 'del otro, mas'
        d.service.markChanged()
        await d.service.backUpIfNeeded()
        expect(stored('cmoni.db.gz')).toBe('del otro, mas')
        expect(d.service.warning).toBe('none')
    })

    it('restores a file the user kept', async () => {
        const d = device(dropbox)
        await d.service.restoreFile(await d.service.export())
        expect(d.data).toBe('datos')
    })

    it('reports a backup that cannot be restored and keeps the data', async () => {
        const d = device(dropbox)
        await d.connect()
        dropbox.put('cmoni-2026-11-30.db.gz', bytes('roto'))
        await expect(d.service.restore('cmoni-2026-11-30.db.gz')).rejects.toThrow('not a cMoni backup')
        expect(d.data).toBe('datos')
    })
})

describe('disconnecting', () => {
    it('stops the backups and warns again', async () => {
        const d = device(dropbox)
        await d.connect()
        d.service.disconnect()
        d.service.markChanged()
        await d.service.backUpIfNeeded()
        expect(dropbox.uploads).toBe(1)
        expect(d.service.warning).toBe('notConnected')
    })

    it('asks before replacing the file after connecting again', async () => {
        const d = device(dropbox)
        await d.connect()
        d.service.disconnect()
        await d.connect()
        expect(d.service.warning).toBe('conflict')
    })
})
