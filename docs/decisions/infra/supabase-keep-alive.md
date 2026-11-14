# The free Supabase tier is kept alive with a daily scheduled query instead of moving to another backend

**Reason:** the free tier pauses a project after about a week without activity, and resuming it is manual. A daily request keeps it active at no cost and without changing the app, while moving would mean rewriting the data and auth layer.
**Cost:** it depends on GitHub Actions running on schedule. GitHub disables scheduled workflows in public repositories after 60 days without commits, and if a run is missed long enough the project still pauses.
**Rejected:** Neon (Postgres with auth and a REST API over RLS, no manual resume), the closest fit, deferred for now because of the migration work. Firebase, because it would mean rewriting the whole data layer for a NoSQL model. Appwrite Cloud, because its free tier also pauses inactive projects.
