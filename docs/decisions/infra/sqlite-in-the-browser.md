# The data is a SQLite database in the browser's private file system, open in one tab at a time

**Reason:** the relational schema carried over almost unchanged, the backup is the database file itself, and schema changes are versioned inside the file. The storage mode chosen needs no special response headers and works in Safari.
**Cost:** that mode takes an exclusive lock, so a second tab or window of the app cannot open the data and shows a message instead. About 1 MB of WebAssembly is downloaded once.
**Rejected:** IndexedDB, lighter and simpler, but the backup would be a JSON export and migrations would be written by hand. The other file-system mode, which allows several tabs, because it needs cross-origin isolation headers and works worse in Safari.
