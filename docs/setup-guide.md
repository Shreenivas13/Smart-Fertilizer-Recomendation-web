# Setup & Deployment Guide

## 1. Create Free-Tier Supabase Project
1. Sign in at [supabase.com](https://supabase.com) and create a new project.
2. Open **SQL Editor** and run the single combined setup script [ALL_IN_ONE_SETUP.sql](../supabase/ALL_IN_ONE_SETUP.sql) (or run the three migrations in `supabase/migrations/` in order via `supabase db push`):
   - `supabase/migrations/202612110001_initial_schema.sql`
   - `supabase/migrations/202612110002_rls_and_storage.sql`
   - `supabase/migrations/202612110003_seed_reference_data.sql`

## 2. Deploy Edge Functions
Using the Supabase CLI:
```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase functions deploy analyze-soil
supabase functions deploy recommend-fertilizer
supabase functions deploy prepare-report
supabase functions deploy admin-manage
```
Supabase automatically injects `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into Edge Functions. Never expose `SUPABASE_SERVICE_ROLE_KEY` in frontend environment variables!

## 3. Promote an Administrator Account (Server-Side Only)
After registering a user normally via the UI, promote them strictly from the Supabase SQL Editor:
```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'admin@yourdomain.edu';
```

## 4. Configure Frontend Environment & Deploy to Vercel
1. Create `.env.local` locally (or add Environment Variables in Vercel):
   - `VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY=<your-anon-public-key>`
2. Deploy via GitHub integration on [vercel.com](https://vercel.com) (`npm run build`, output directory `dist`). `vercel.json` handles SPA route rewrites cleanly.
