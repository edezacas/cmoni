import sqlite3InitModule from '@sqlite.org/sqlite-wasm'

export const sqlite3 = await sqlite3InitModule()

export const memoryDatabase = () => new sqlite3.oo1.DB(':memory:')
