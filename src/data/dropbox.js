export class DropboxError extends Error {
    /**
     * `reconnect`: Dropbox no longer accepts the stored sign-in.
     * `conflict`: the upload was refused because the file is not the one expected.
     */
    constructor(message, {reconnect = false, conflict = false} = {}) {
        super(message)
        this.reconnect = reconnect
        this.conflict = conflict
    }
}

const tokenUrl = 'https://api.dropboxapi.com/oauth2/token'

const base64Url = (bytes) =>
    btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/**
 * Starts a sign-in (OAuth code flow with PKCE, so the app holds no secret).
 * The result is plain data: it must survive the trip to Dropbox and back.
 * Without `redirectUri` Dropbox shows the code for the user to copy.
 */
export async function startLogin(appKey, redirectUri) {
    const verifier = base64Url(crypto.getRandomValues(new Uint8Array(48)))
    const challenge = base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
    const params = new URLSearchParams({
        client_id: appKey,
        response_type: 'code',
        token_access_type: 'offline',
        code_challenge_method: 'S256',
        code_challenge: challenge,
    })
    if (redirectUri) params.set('redirect_uri', redirectUri)
    return {appKey, redirectUri, verifier, url: `https://www.dropbox.com/oauth2/authorize?${params}`}
}

/** Turns the code Dropbox gave into a refresh token. */
export async function finishLogin(fetch, login, code) {
    const body = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: login.verifier,
        client_id: login.appKey,
    })
    if (login.redirectUri) body.set('redirect_uri', login.redirectUri)
    const response = await fetch(tokenUrl, {method: 'POST', body})
    if (!response.ok) throw new DropboxError(`sign-in failed: ${await response.text()}`)
    return (await response.json()).refresh_token
}

/** The files in the app's own Dropbox folder. */
export class Dropbox {
    #fetch
    #appKey
    #refreshToken
    #accessToken

    constructor(fetch, appKey, refreshToken) {
        this.#fetch = fetch
        this.#appKey = appKey
        this.#refreshToken = refreshToken
    }

    async #auth() {
        if (!this.#accessToken) {
            const response = await this.#fetch(tokenUrl, {
                method: 'POST',
                body: new URLSearchParams({grant_type: 'refresh_token', refresh_token: this.#refreshToken, client_id: this.#appKey}),
            })
            if (!response.ok) throw new DropboxError(await response.text(), {reconnect: response.status === 400})
            this.#accessToken = (await response.json()).access_token
        }
        return {Authorization: `Bearer ${this.#accessToken}`}
    }

    /** Sends a request; when the access token has expired, gets a new one and sends it once more. */
    async #send(request) {
        let response = await request(await this.#auth())
        if (response.status === 401) {
            this.#accessToken = undefined
            response = await request(await this.#auth())
        }
        if (!response.ok) {
            const text = await response.text()
            throw new DropboxError(`${response.status}: ${text}`, {
                reconnect: response.status === 401,
                conflict: response.status === 409 && text.includes('conflict'),
            })
        }
        return response
    }

    async #rpc(endpoint, body) {
        const response = await this.#send((auth) =>
            this.#fetch(`https://api.dropboxapi.com/2/files/${endpoint}`, {
                method: 'POST',
                headers: {...auth, 'Content-Type': 'application/json'},
                body: JSON.stringify(body),
            }),
        )
        return response.json()
    }

    /**
     * Uploads a file and returns its new revision. `expected` says what may be
     * replaced: 'any' file, 'none' (the file must not exist yet) or the revision
     * the file must still have. Otherwise it fails with a conflict.
     */
    async upload(name, bytes, expected) {
        const mode = expected === 'any' ? 'overwrite' : expected === 'none' ? 'add' : {'.tag': 'update', update: expected}
        const response = await this.#send((auth) =>
            this.#fetch('https://content.dropboxapi.com/2/files/upload', {
                method: 'POST',
                headers: {
                    ...auth,
                    'Content-Type': 'application/octet-stream',
                    'Dropbox-API-Arg': JSON.stringify({path: `/${name}`, mode, autorename: false, mute: true}),
                },
                body: bytes,
            }),
        )
        const {size, rev} = await response.json()
        if (size !== bytes.length) throw new DropboxError(`upload of ${name} is incomplete`)
        return rev
    }

    async download(name) {
        const response = await this.#send((auth) =>
            this.#fetch('https://content.dropboxapi.com/2/files/download', {
                method: 'POST',
                headers: {...auth, 'Dropbox-API-Arg': JSON.stringify({path: `/${name}`})},
            }),
        )
        return new Uint8Array(await response.arrayBuffer())
    }

    /** The current revision of a file. */
    async revision(name) {
        return (await this.#rpc('get_metadata', {path: `/${name}`})).rev
    }

    /** Names of the files in the folder. */
    async list() {
        const names = []
        let page = await this.#rpc('list_folder', {path: ''})
        for (;;) {
            for (const e of page.entries) if (e['.tag'] === 'file') names.push(e.name)
            if (!page.has_more) return names
            page = await this.#rpc('list_folder/continue', {cursor: page.cursor})
        }
    }
}
