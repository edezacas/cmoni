# The app is served from Cloudflare at one fixed address and is deployed by hand

**Reason:** each browser keeps the data in website storage tied to the address, and Dropbox sends the user back to it after signing in, so a new address would leave every device empty until a backup is restored. Deploying by hand means a version goes out only when the user decides. Why Cloudflare rather than the previous host: not stated.
**Cost:** the worker cannot be renamed and preview addresses stay off. The Cloudflare account must be named in the deploy configuration, because another account of the same user has a worker with the same name.
**Rejected:** staying on the previous host with a deploy on every push. A custom domain.
