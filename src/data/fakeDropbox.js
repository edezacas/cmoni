/**
 * A Dropbox app folder in memory, answering fetch. It signs in with the code
 * 'code-1' and gives access tokens for the refresh token 'refresh-1' only.
 */
export class FakeDropbox {
    /** By path, as Dropbox names them: '/name'. */
    files = new Map()
    revs = new Map()
    /** While true every request fails, as with no connection. */
    offline = false
    uploads = 0
    /** Runs while an upload is in flight. */
    onUpload
    #nextRev = 1

    /** Puts a file in the folder as another device would. */
    put(name, bytes) {
        this.files.set(`/${name}`, bytes)
        this.revs.set(`/${name}`, `rev-${this.#nextRev++}`)
    }

    fetch = async (input, init) => {
        if (this.offline) throw new TypeError('Failed to fetch')
        const url = new URL(String(input))
        const headers = new Headers(init?.headers)
        const json = (body, status = 200) => new Response(JSON.stringify(body), {status})
        if (url.pathname === '/oauth2/token') {
            const form = new URLSearchParams(String(init?.body))
            if (form.get('grant_type') === 'authorization_code') {
                return form.get('code') === 'code-1' ? json({refresh_token: 'refresh-1'}) : json({error: 'invalid_grant'}, 400)
            }
            if (form.get('refresh_token') !== 'refresh-1') return json({error: 'invalid_grant'}, 400)
            return json({access_token: 'access-1'})
        }
        if (headers.get('Authorization') !== 'Bearer access-1') return new Response('unauthorized', {status: 401})
        const arg = () => JSON.parse(headers.get('Dropbox-API-Arg'))
        const body = () => JSON.parse(String(init?.body))
        switch (url.pathname) {
            case '/2/files/upload': {
                this.onUpload?.()
                const {path, mode} = arg()
                const current = this.revs.get(path)
                const refused = mode === 'add' ? current !== undefined : mode !== 'overwrite' && mode.update !== current
                if (refused) return json({error_summary: 'path/conflict/file/..'}, 409)
                this.uploads++
                const bytes = new Uint8Array(await new Response(init?.body).arrayBuffer())
                this.put(path.slice(1), bytes)
                return json({size: bytes.length, rev: this.revs.get(path)})
            }
            case '/2/files/download': {
                const file = this.files.get(arg().path)
                return file ? new Response(file) : json({error_summary: 'path/not_found/'}, 409)
            }
            case '/2/files/get_metadata': {
                const rev = this.revs.get(body().path)
                return rev ? json({rev}) : json({error_summary: 'path/not_found/'}, 409)
            }
            case '/2/files/list_folder':
                return json({
                    entries: [...[...this.files.keys()].map((n) => ({'.tag': 'file', name: n.slice(1)})), {'.tag': 'folder', name: 'carpeta'}],
                    has_more: false,
                })
        }
        return new Response('not found', {status: 404})
    }
}
