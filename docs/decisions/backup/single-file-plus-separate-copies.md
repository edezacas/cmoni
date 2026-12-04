# The automatic backup keeps a single file in Dropbox, and dated copies exist only when the user asks for one

**Reason:** the user wants the app to produce one file by itself and to decide personally when an independent copy is worth keeping. With no backend, the backup is the only protection against losing the device's data, so it runs without being asked.
**Cost:** a mistake, such as deleting records, reaches the only automatic file at the next backup. What covers it is Dropbox's own version history and the separate copies. The app never deletes a separate copy; a second one on the same day replaces that day's.
**Rejected:** one file per day with automatic pruning.
