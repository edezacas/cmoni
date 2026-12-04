# The automatic backup never replaces a file this device did not upload without asking

**Reason:** there is one automatic file and no sync. With two devices connected, each would silently replace the other's backup, and opening a device with old data would destroy the newer copy. The upload is refused when the file in Dropbox is not the one this device last uploaded; the backups stop and the user chooses between restoring that file and replacing it.
**Cost:** using two devices means answering that question on every switch, and one side's changes are always lost. After disconnecting and connecting again the app asks too, because it no longer knows the file was its own.
**Rejected:** one file per device, which has no conflicts but is no longer a single file and leaves the user to know which one to restore.
