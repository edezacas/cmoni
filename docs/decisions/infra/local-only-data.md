# The data lives only in the browser of each device, with no backend, accounts or sync

**Reason:** the app should not depend on a third-party storage service, and deploying it should be publishing static files. A hosted database brought manual schema changes, environment variables and a free tier that paused when idle.
**Cost:** one user per device, and whoever opens the app in that browser sees the data. What is entered on one device does not appear on another; data moves only by restoring a backup, which replaces everything. Clearing the site's data or removing the installed app deletes it.
**Rejected:** syncing between devices, because it needs a remote store and conflict resolution, which is what was being removed.
