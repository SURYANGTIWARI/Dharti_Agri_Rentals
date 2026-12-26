# Supabase Setup — Dharti Agri Rentals

## 1. Run Migrations
In your Supabase project → **SQL Editor**, run these files in order:
1. `supabase/migrations/001_init_schema.sql`
2. `supabase/migrations/002_rls_policies.sql`

## 2. Seed Demo Data (CLI only)
Never put `SUPABASE_SERVICE_ROLE_KEY` in frontend code or `VITE_*` variables.
Run locally from your terminal:

```bash
SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY" \
node supabase/seed.mjs
```

Preview exact seeded counts without connecting:
```bash
node supabase/seed.mjs --dry-run
```

## 3. Demo Accounts Created
| Role | Email | Password |
|---|---|---|
| Farmer | `farmer@dharti.demo` | `farmer123` (phone `+91 98261 44210`, linked to `FRM-01`) |
| Owner | `owner@dharti.demo` | `owner123` |
| Staff | `staff@dharti.demo` | `staff123` |
| Operator | `operator1@dharti.demo` | `operator123` (linked to `OP-1`) |

## 4. Security Notes
- Public auth signups trigger `handle_new_auth_user()`, which always assigns `role = 'farmer'`.
- `profiles_update_own_safe_fields` prevents users from changing their own `role` or `operator_id`.
- `trg_enforce_report_start_time` prevents operators from inserting job reports before the scheduled IST start time.
- Frontend reads only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see `.env.example`).
