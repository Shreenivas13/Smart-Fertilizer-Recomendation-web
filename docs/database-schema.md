# Database Schema & Security Architecture

The PostgreSQL schema lives in:
1. `supabase/migrations/202612110001_initial_schema.sql`
2. `supabase/migrations/202612110002_rls_and_storage.sql`
3. `supabase/migrations/202612110003_seed_reference_data.sql`

## Tables (11)

| Table | Purpose | RLS Enforcement |
|---|---|---|
| `profiles` | Farmer/Admin profile metadata (`role` locked against client privilege escalation via trigger) | Self read/update; Admin read |
| `farms` | Multi-plot farm registry with Maharashtra soil types & area units | Owner (`farmer_id = auth.uid()`) full CRUD |
| `crops` | Configurable crop catalog (EN/MR/HI names, seasons, pH windows) | Public read active; Admin write |
| `crop_nutrient_requirements` | Verified crop-season-stage-method N/P/K baselines | Public/Auth read; Admin write |
| `fertilizer_reference_data` | Method-specific soil fertility rating bands (Low/Medium/High/Excess) | Public/Auth read; Admin write |
| `fertilizers` | Mineral & organic fertilizer catalog with compositions & precautions | Public read active; Admin write |
| `uploaded_reports` | Metadata for uploaded lab PDF/images (`manual_entry_required`) | Owner read/insert/delete |
| `soil_tests` | Lab soil test inputs + extraction methods + farm/crop link | Owner read/insert/delete (checks farm ownership) |
| `recommendations` | Server-generated soil interpretations, indicators & summaries | Owner read/delete; inserted ONLY by Edge Functions |
| `recommendation_items` | Ordered fertilizer suggestions with multilingual explanations | Owner read via parent recommendation; Edge Function insert |
| `activity_logs` | Audit trail for analyses, PDF prep, and admin updates | User reads own; Admin reads all |

## Private Storage Bucket
- Bucket `soil-reports` (`public = false`, max `5 MiB`, MIME types `application/pdf`, `image/jpeg`, `image/png`, `image/webp`).
- Path convention: `<auth.uid()>/<timestamp>_<filename>`.
- Storage RLS policies ensure farmers can only read/upload/delete files under their own UID folder.
