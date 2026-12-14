# Hosting the database on Supabase

The simulator still runs entirely in the browser. The FastAPI service —
which owns admin sessions, versioned content, feedback, and the audit
trail — runs on Render, and its PostgreSQL database lives on **Supabase**.
The static frontend stays on Vercel.

```
Vercel (static React app)  ──HTTPS──▶  Render Web Service (FastAPI)
                                              │
                                              ▼
                                    Supabase PostgreSQL
```

> Educational prototype, not a structural safety assessment. The engineering
> assumptions remain placeholders pending adviser review.

## Why Supabase, and what did not change

Nothing in the application code talks to Supabase-specific APIs. The models
(`apps/api/app/models.py`) are plain SQLAlchemy/PostgreSQL (the one dialect
touch is `JSON` with a `JSONB` variant on PostgreSQL), and Alembic owns the
schema. Moving the database therefore meant replacing the managed Postgres
host, not the schema:

- `render.yaml` no longer declares a Render database. The connection string
  is a prompted Render secret (`QUAKESTUDIO_DATABASE_URL`, `sync: false`).
- `apps/api/app/config.py` normalises the URI Supabase hands out
  (`postgres://…` → `postgresql+psycopg://…`) and appends `sslmode=require`
  for Supabase hosts that do not already carry an SSL parameter.
- `apps/api/render-start.sh` refuses to boot without
  `QUAKESTUDIO_DATABASE_URL`, instead of failing obscurely inside Alembic.

Local development is unchanged: Docker Compose still provides PostgreSQL 16
on `localhost:5432`, and the test suite still uses in-memory SQLite.

## 1. Create the Supabase project

1. In the [Supabase Dashboard](https://supabase.com/dashboard), create a new
   project. Pick the **Singapore (ap-southeast-1)** region so the database
   sits next to the Render web service, which is also deployed there —
   every API request pays one round trip to the database.
2. Set a strong database password. Supabase shows it once; store it in a
   password manager, not in Git.
3. Leave the schema alone. Do not create tables in the Supabase Table
   Editor — Alembic creates and owns them on boot.

## 2. Get the right connection string

In the project, open **Connect** (top bar) and copy the **Session pooler**
URI. It looks like:

```
postgresql://postgres.<project-ref>:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
```

Use exactly this form, for reasons that matter with this stack:

- **Session pooler (port 5432), not the direct connection**
  (`db.<project-ref>.supabase.co`). Direct connections are IPv6-only, and a
  cloud web service may have no IPv6 egress to reach one. The pooler host
  resolves over IPv4.
- **Session pooler, not the transaction pooler (port 6543).** Transaction
  pooling (PgBouncer) multiplexes connections per transaction, which is
  unsafe for Alembic migrations and for session-level state. This API is a
  long-lived server process, so session pooling is the correct fit; the
  free pooler allowance is ample for one API instance.
- No `?sslmode=…` suffix is needed: `app/config.py` appends
  `sslmode=require` automatically for Supabase hosts. If you paste a URI
  that already has an SSL parameter, it is kept as-is.

## 3. Point Render at Supabase

In the Render web service (`quakestudio-api`):

1. **Environment** tab → set `QUAKESTUDIO_DATABASE_URL` to the Session
   pooler URI from step 2. This is a secret: it carries the database
   password, so it belongs in Render's secret env vars only — never in
   Git, never as a `VITE_*` variable (the browser must never see it).
2. Deploy. `apps/api/render-start.sh` runs on boot:

   ```sh
   python -m alembic upgrade head
   python -m app.seed --if-missing
   python -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT"
   ```

   The Alembic step creates the schema in Supabase on first boot, and the
   seed publishes `seed/content.json` and creates the admin account if no
   content/admin exists yet. `--if-missing` means a restart or redeploy
   never resets an existing admin password.

## 4. Verify

Open the health endpoint:

```text
https://<your-service>.onrender.com/api/v1/health
```

It should return:

```json
{ "status": "ok", "database": "ok" }
```

A `503` means the API cannot reach the database — check, in order: the
Render logs (the boot script now names a missing
`QUAKESTUDIO_DATABASE_URL`), that the URI is the Session pooler form, and
that the project is not paused (free-tier projects pause after a period of
inactivity; unpause from the Dashboard).

Then walk the important flows, as in `docs/render.md`: `/admin` sign-in,
save a draft, publish it, reload the public simulator, submit a feedback
response, and confirm it appears in the admin feedback list.

## 5. Moving existing data from the old Render database

If the previous Render PostgreSQL already holds data worth keeping (content
versions beyond the seed, SUS responses, the audit trail), copy it across
**before** switching the URI — or accept a clean start, where the seed
re-publishes the compiled defaults and minted admin, and everyone simply
signs in again.

To carry the data over:

1. Stop the API (or accept that rows written during the copy are lost).
2. Dump the old database:

   ```sh
   pg_dump "<old-render-connection-string>" --data-only --no-owner --no-privileges -f quakestudio-data.sql
   ```

3. Let the new deployment boot once against Supabase so Alembic creates the
   schema, then restore the data into it:

   ```sh
   psql "<supabase-session-pooler-uri>" -f quakestudio-data.sql
   ```

   `--data-only` is deliberate: it avoids recreating owners, extensions,
   and roles, which differ on Supabase and are the usual reason a
   whole-database restore fails. The `--if-missing` seed step is
   idempotent, so re-running the boot script afterwards is safe.
4. Switch `QUAKESTUDIO_DATABASE_URL` (step 3) if you have not already, and
   verify with the health endpoint and the flows in step 4.

Rolling back is the reverse: point `QUAKESTUDIO_DATABASE_URL` back at the
old connection string in Render and redeploy. The old database is untouched
by the move until you delete it.

## Security checklist

- The database password exists only in the Supabase Dashboard (source) and
  Render's secret env vars (use). Rotate it in Supabase and update Render
  if it is ever exposed — updating the env var and redeploying is enough.
- Nothing Supabase-specific reaches the browser: no `VITE_SUPABASE_*`
  variables, no anon/service keys. The frontend talks only to the FastAPI
  service, and only when `VITE_API_URL` is configured.
- Keep `QUAKESTUDIO_ENABLE_DOCS=false` in production (the Blueprint already
  does), and keep the Render `Origin` allow-list on the exact Vercel
  origin.
- Backups are the database owner's job: on Supabase's paid tiers, enable
  point-in-time recovery; on the free tier, export the content/feedback
  tables periodically if they matter. The audit trail is not a retention
  policy.
- Anyone with access to the Supabase project effectively has the database
  password's keys. Restrict project membership accordingly.

## Free-tier limits

- Free Supabase projects pause after inactivity and have storage,
  connection, and egress limits; free Render web services sleep too, so a
  cold first request after idle can take a while. Move either side to a
  paid tier before collecting real study data.
- One API instance behind the Session pooler is well within free limits.
  If the API ever scales horizontally, revisit pool sizes deliberately
  rather than by accident.
