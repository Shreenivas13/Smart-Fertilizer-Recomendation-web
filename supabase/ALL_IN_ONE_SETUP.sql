-- ============================================================================
-- ALL-IN-ONE SUPABASE SETUP SCRIPT (KrishiSetu Smart Fertilizer)
-- Paste this entire script into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- ============================================================================
-- Migration 0001: Core Schema for Smart Fertilizer Recommendation System
-- Database: PostgreSQL (Supabase)
-- Tables (11): profiles, farms, crops, crop_nutrient_requirements, soil_tests,
--   fertilizers, recommendations, recommendation_items,
--   fertilizer_reference_data, uploaded_reports, activity_logs
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger function for automatic updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email text NOT NULL UNIQUE,
  phone text CHECK (phone IS NULL OR char_length(trim(phone)) BETWEEN 7 AND 20),
  village text NOT NULL DEFAULT '',
  district text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT 'Maharashtra',
  role text NOT NULL DEFAULT 'farmer' CHECK (role IN ('farmer', 'admin')),
  preferred_language text NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'mr', 'hi')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_profiles_district ON public.profiles(district);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent privilege escalation: non-admins cannot elevate their own role.
-- Allows trusted SQL console / postgres superuser / service_role sessions where auth.uid() IS NULL.
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.uid() IS NOT NULL THEN
      SELECT role INTO v_caller_role FROM public.profiles WHERE id = auth.uid();
      IF v_caller_role IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'Unauthorized: role cannot be modified by non-admin users';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_prevent_profile_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_role_escalation();

-- Automatically create farmer profile when a user registers via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    village,
    district,
    state,
    role,
    preferred_language
  )
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    NEW.email,
    NULLIF(trim(NEW.raw_user_meta_data->>'phone'), ''),
    COALESCE(trim(NEW.raw_user_meta_data->>'village'), ''),
    COALESCE(trim(NEW.raw_user_meta_data->>'district'), ''),
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'state'), ''), 'Maharashtra'),
    'farmer',
    CASE
      WHEN (NEW.raw_user_meta_data->>'preferred_language') IN ('en', 'mr', 'hi')
        THEN NEW.raw_user_meta_data->>'preferred_language'
      ELSE 'en'
    END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill profiles for any auth.users accounts created prior to running this migration
INSERT INTO public.profiles (
  id,
  full_name,
  email,
  phone,
  village,
  district,
  state,
  role,
  preferred_language
)
SELECT
  u.id,
  COALESCE(NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(COALESCE(u.email, 'farmer'), '@', 1)),
  COALESCE(u.email, u.id::text || '@user.local'),
  NULLIF(trim(u.raw_user_meta_data->>'phone'), ''),
  COALESCE(trim(u.raw_user_meta_data->>'village'), ''),
  COALESCE(trim(u.raw_user_meta_data->>'district'), ''),
  COALESCE(NULLIF(trim(u.raw_user_meta_data->>'state'), ''), 'Maharashtra'),
  'farmer',
  CASE
    WHEN (u.raw_user_meta_data->>'preferred_language') IN ('en', 'mr', 'hi')
      THEN u.raw_user_meta_data->>'preferred_language'
    ELSE 'en'
  END
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- 2. FARMS
CREATE TABLE public.farms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  farm_name text NOT NULL CHECK (char_length(trim(farm_name)) >= 2),
  village text NOT NULL CHECK (char_length(trim(village)) >= 1),
  district text NOT NULL CHECK (char_length(trim(district)) >= 1),
  state text NOT NULL DEFAULT 'Maharashtra',
  land_area numeric(10, 2) NOT NULL CHECK (land_area > 0 AND land_area <= 10000),
  area_unit text NOT NULL DEFAULT 'acre' CHECK (area_unit IN ('acre', 'hectare')),
  soil_type text NOT NULL CHECK (
    soil_type IN (
      'black_cotton',
      'medium_black',
      'red_lateritic',
      'alluvial',
      'loamy',
      'sandy_loam',
      'clay_loam',
      'saline_alkaline'
    )
  ),
  irrigation_type text CHECK (
    irrigation_type IS NULL OR irrigation_type IN ('rainfed', 'drip', 'sprinkler', 'canal', 'borewell', 'flood')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_farms_farmer_id ON public.farms(farmer_id);
CREATE INDEX idx_farms_district ON public.farms(district);

CREATE TRIGGER trg_farms_updated_at
  BEFORE UPDATE ON public.farms
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. CROPS
CREATE TABLE public.crops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_mr text NOT NULL,
  name_hi text NOT NULL,
  category text NOT NULL CHECK (category IN ('cereal', 'pulse', 'oilseed', 'cash_crop', 'vegetable', 'horticulture')),
  supported_seasons text[] NOT NULL DEFAULT ARRAY['kharif']::text[],
  growth_stages jsonb NOT NULL DEFAULT '["basal", "vegetative", "flowering", "maturity"]'::jsonb,
  suitable_soil_types text[] NOT NULL DEFAULT ARRAY['black_cotton', 'loamy']::text[],
  optimal_ph_min numeric(3, 1) NOT NULL DEFAULT 6.0 CHECK (optimal_ph_min >= 3.5 AND optimal_ph_min <= 9.5),
  optimal_ph_max numeric(3, 1) NOT NULL DEFAULT 7.5 CHECK (optimal_ph_max >= optimal_ph_min AND optimal_ph_max <= 9.8),
  description_en text NOT NULL DEFAULT '',
  description_mr text NOT NULL DEFAULT '',
  description_hi text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_crops_active ON public.crops(is_active);
CREATE INDEX idx_crops_category ON public.crops(category);

CREATE TRIGGER trg_crops_updated_at
  BEFORE UPDATE ON public.crops
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. CROP NUTRIENT REQUIREMENTS
CREATE TABLE public.crop_nutrient_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  crop_id uuid NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
  season text NOT NULL CHECK (season IN ('kharif', 'rabi', 'zaid')),
  growth_stage text NOT NULL CHECK (growth_stage IN ('basal', 'vegetative', 'flowering', 'fruiting_pod', 'maturity')),
  region text NOT NULL DEFAULT 'Maharashtra',
  n_method text NOT NULL DEFAULT 'alkaline_kmno4',
  p_method text NOT NULL DEFAULT 'olsen',
  k_method text NOT NULL DEFAULT 'ammonium_acetate',
  target_n_kg_ha numeric(6, 1) NOT NULL CHECK (target_n_kg_ha >= 0 AND target_n_kg_ha <= 600),
  target_p_kg_ha numeric(6, 1) NOT NULL CHECK (target_p_kg_ha >= 0 AND target_p_kg_ha <= 400),
  target_k_kg_ha numeric(6, 1) NOT NULL CHECK (target_k_kg_ha >= 0 AND target_k_kg_ha <= 500),
  stage_n_share_pct numeric(5, 2) NOT NULL DEFAULT 25.0 CHECK (stage_n_share_pct BETWEEN 0 AND 100),
  stage_p_share_pct numeric(5, 2) NOT NULL DEFAULT 100.0 CHECK (stage_p_share_pct BETWEEN 0 AND 100),
  stage_k_share_pct numeric(5, 2) NOT NULL DEFAULT 100.0 CHECK (stage_k_share_pct BETWEEN 0 AND 100),
  reference_source text NOT NULL,
  verified boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (crop_id, season, growth_stage, region, n_method, p_method, k_method)
);

CREATE INDEX idx_crop_req_lookup ON public.crop_nutrient_requirements(crop_id, season, growth_stage, region);

CREATE TRIGGER trg_crop_req_updated_at
  BEFORE UPDATE ON public.crop_nutrient_requirements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. FERTILIZER REFERENCE DATA (Configurable soil rating thresholds & regional baselines)
CREATE TABLE public.fertilizer_reference_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parameter_name text NOT NULL CHECK (parameter_name IN ('nitrogen', 'phosphorus', 'potassium', 'ph')),
  testing_method text NOT NULL,
  unit text NOT NULL CHECK (unit IN ('kg/ha', 'pH')),
  region text NOT NULL DEFAULT 'Maharashtra',
  soil_type text NOT NULL DEFAULT 'all',
  low_threshold numeric(8, 2),
  medium_high_threshold numeric(8, 2),
  excess_threshold numeric(8, 2),
  optimal_min numeric(8, 2),
  optimal_max numeric(8, 2),
  reference_source text NOT NULL,
  verified boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parameter_name, testing_method, region, soil_type)
);

CREATE INDEX idx_ref_data_lookup ON public.fertilizer_reference_data(parameter_name, testing_method, region);

CREATE TRIGGER trg_ref_data_updated_at
  BEFORE UPDATE ON public.fertilizer_reference_data
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. FERTILIZERS
CREATE TABLE public.fertilizers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_mr text NOT NULL,
  name_hi text NOT NULL,
  category text NOT NULL CHECK (category IN ('nitrogenous', 'phosphatic', 'potassic', 'complex_npk', 'organic', 'soil_amendment')),
  n_percent numeric(5, 2) NOT NULL DEFAULT 0 CHECK (n_percent BETWEEN 0 AND 100),
  p_percent numeric(5, 2) NOT NULL DEFAULT 0 CHECK (p_percent BETWEEN 0 AND 100),
  k_percent numeric(5, 2) NOT NULL DEFAULT 0 CHECK (k_percent BETWEEN 0 AND 100),
  secondary_nutrients text NOT NULL DEFAULT '',
  is_organic boolean NOT NULL DEFAULT false,
  ph_effect text NOT NULL DEFAULT 'neutral' CHECK (ph_effect IN ('acidifying', 'alkaline', 'neutral', 'buffering')),
  suitable_crops text[] NOT NULL DEFAULT ARRAY[]::text[],
  application_considerations text NOT NULL,
  advantages text NOT NULL,
  limitations text NOT NULL,
  precautions text NOT NULL,
  organic_alternative_slug text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_fertilizers_category ON public.fertilizers(category);
CREATE INDEX idx_fertilizers_active ON public.fertilizers(is_active);

CREATE TRIGGER trg_fertilizers_updated_at
  BEFORE UPDATE ON public.fertilizers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. UPLOADED REPORTS (declared before soil_tests so soil_tests can reference it)
CREATE TABLE public.uploaded_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  farm_id uuid REFERENCES public.farms(id) ON DELETE SET NULL,
  file_name text NOT NULL,
  file_path text NOT NULL UNIQUE,
  mime_type text NOT NULL CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes integer NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880),
  lab_name text,
  notes text,
  ocr_status text NOT NULL DEFAULT 'manual_entry_required' CHECK (ocr_status IN ('manual_entry_required')),
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_uploaded_reports_farmer ON public.uploaded_reports(farmer_id, uploaded_at DESC);

-- 8. SOIL TESTS
CREATE TABLE public.soil_tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  farm_id uuid NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  crop_id uuid NOT NULL REFERENCES public.crops(id) ON DELETE RESTRICT,
  nitrogen_kg_ha numeric(8, 2) NOT NULL CHECK (nitrogen_kg_ha >= 0 AND nitrogen_kg_ha <= 2500),
  phosphorus_kg_ha numeric(8, 2) NOT NULL CHECK (phosphorus_kg_ha >= 0 AND phosphorus_kg_ha <= 1000),
  potassium_kg_ha numeric(8, 2) NOT NULL CHECK (potassium_kg_ha >= 0 AND potassium_kg_ha <= 3000),
  soil_ph numeric(4, 2) NOT NULL CHECK (soil_ph >= 3.0 AND soil_ph <= 10.5),
  soil_moisture_pct numeric(5, 2) CHECK (soil_moisture_pct IS NULL OR (soil_moisture_pct >= 0 AND soil_moisture_pct <= 100)),
  soil_type text NOT NULL CHECK (
    soil_type IN (
      'black_cotton',
      'medium_black',
      'red_lateritic',
      'alluvial',
      'loamy',
      'sandy_loam',
      'clay_loam',
      'saline_alkaline'
    )
  ),
  n_method text NOT NULL DEFAULT 'alkaline_kmno4',
  p_method text NOT NULL DEFAULT 'olsen',
  k_method text NOT NULL DEFAULT 'ammonium_acetate',
  season text NOT NULL CHECK (season IN ('kharif', 'rabi', 'zaid')),
  growth_stage text NOT NULL CHECK (growth_stage IN ('basal', 'vegetative', 'flowering', 'fruiting_pod', 'maturity')),
  land_area numeric(10, 2) NOT NULL CHECK (land_area > 0 AND land_area <= 10000),
  area_unit text NOT NULL DEFAULT 'acre' CHECK (area_unit IN ('acre', 'hectare')),
  lab_report_id uuid REFERENCES public.uploaded_reports(id) ON DELETE SET NULL,
  tested_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_soil_tests_farmer_date ON public.soil_tests(farmer_id, tested_at DESC);
CREATE INDEX idx_soil_tests_farm ON public.soil_tests(farm_id);
CREATE INDEX idx_soil_tests_crop ON public.soil_tests(crop_id);

-- 9. RECOMMENDATIONS
CREATE TABLE public.recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_code text NOT NULL UNIQUE,
  soil_test_id uuid NOT NULL UNIQUE REFERENCES public.soil_tests(id) ON DELETE CASCADE,
  farmer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'complete' CHECK (status IN ('complete', 'insufficient_data')),
  n_status text NOT NULL CHECK (n_status IN ('green', 'yellow', 'red', 'unverified')),
  p_status text NOT NULL CHECK (p_status IN ('green', 'yellow', 'red', 'unverified')),
  k_status text NOT NULL CHECK (k_status IN ('green', 'yellow', 'red', 'unverified')),
  ph_status text NOT NULL CHECK (ph_status IN ('green', 'yellow', 'red', 'unverified')),
  n_rating text NOT NULL,
  p_rating text NOT NULL,
  k_rating text NOT NULL,
  ph_interpretation text NOT NULL,
  deficiencies jsonb NOT NULL DEFAULT '[]'::jsonb,
  excesses jsonb NOT NULL DEFAULT '[]'::jsonb,
  soil_snapshot_note text NOT NULL,
  summary_en text NOT NULL,
  summary_mr text NOT NULL,
  summary_hi text NOT NULL,
  organic_alternatives jsonb NOT NULL DEFAULT '[]'::jsonb,
  precautions jsonb NOT NULL DEFAULT '[]'::jsonb,
  soil_improvement_tips jsonb NOT NULL DEFAULT '[]'::jsonb,
  reference_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  disclaimer text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_recommendations_farmer ON public.recommendations(farmer_id, created_at DESC);

-- 10. RECOMMENDATION ITEMS
CREATE TABLE public.recommendation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recommendation_id uuid NOT NULL REFERENCES public.recommendations(id) ON DELETE CASCADE,
  fertilizer_id uuid REFERENCES public.fertilizers(id) ON DELETE SET NULL,
  fertilizer_name text NOT NULL,
  nutrient_focus text NOT NULL,
  is_organic boolean NOT NULL DEFAULT false,
  priority integer NOT NULL DEFAULT 1,
  application_timing text NOT NULL,
  guidance_note text NOT NULL,
  reason_en text NOT NULL,
  reason_mr text NOT NULL,
  reason_hi text NOT NULL,
  precaution_en text NOT NULL,
  precaution_mr text NOT NULL,
  precaution_hi text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_recommendation_items_rec_id ON public.recommendation_items(recommendation_id, priority);

-- 11. ACTIVITY LOGS
CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text NOT NULL DEFAULT 'farmer' CHECK (actor_role IN ('farmer', 'admin', 'system')),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_activity_logs_actor ON public.activity_logs(actor_id, created_at DESC);
CREATE INDEX idx_activity_logs_created ON public.activity_logs(created_at DESC);


-- ============================================================================
-- Migration 0002: Row Level Security (RLS) & Private Storage Policies
-- Security principles:
--   - Farmers can only view/modify their own farms, tests, uploads, logs.
--   - Recommendations are generated server-side by Edge Functions (no direct
--     client INSERT/UPDATE on recommendations or recommendation_items).
--   - Reference tables (crops, fertilizers, reference data) are readable by
--     authenticated/anon users for public catalog & forms, writable by admins only.
--   - Uploaded lab reports reside in a PRIVATE storage bucket (`soil-reports`).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Enable RLS on all 11 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crop_nutrient_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fertilizer_reference_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fertilizers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploaded_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soil_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 2. FARMS
CREATE POLICY "Farmers can read own farms"
  ON public.farms FOR SELECT
  USING (auth.uid() = farmer_id OR public.is_admin());

CREATE POLICY "Farmers can insert own farms"
  ON public.farms FOR INSERT
  WITH CHECK (auth.uid() = farmer_id);

CREATE POLICY "Farmers can update own farms"
  ON public.farms FOR UPDATE
  USING (auth.uid() = farmer_id)
  WITH CHECK (auth.uid() = farmer_id);

CREATE POLICY "Farmers can delete own farms"
  ON public.farms FOR DELETE
  USING (auth.uid() = farmer_id);

-- 3. CROPS (Public read for landing/forms; Admin write)
CREATE POLICY "Anyone can view active crops"
  ON public.crops FOR SELECT
  USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins can insert crops"
  ON public.crops FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update crops"
  ON public.crops FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete crops"
  ON public.crops FOR DELETE
  USING (public.is_admin());

-- 4. CROP NUTRIENT REQUIREMENTS (Authenticated/Public read; Admin write)
CREATE POLICY "Authenticated users can read crop requirements"
  ON public.crop_nutrient_requirements FOR SELECT
  USING (auth.role() IN ('authenticated', 'anon'));

CREATE POLICY "Admins can manage crop requirements"
  ON public.crop_nutrient_requirements FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. FERTILIZER REFERENCE DATA (Read all; Admin write)
CREATE POLICY "Authenticated users can read reference data"
  ON public.fertilizer_reference_data FOR SELECT
  USING (auth.role() IN ('authenticated', 'anon'));

CREATE POLICY "Admins can manage reference data"
  ON public.fertilizer_reference_data FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 6. FERTILIZERS (Public read for library; Admin write)
CREATE POLICY "Anyone can view active fertilizers"
  ON public.fertilizers FOR SELECT
  USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins can manage fertilizers"
  ON public.fertilizers FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 7. UPLOADED REPORTS (Strict farmer ownership)
CREATE POLICY "Farmers can view own uploaded reports"
  ON public.uploaded_reports FOR SELECT
  USING (auth.uid() = farmer_id OR public.is_admin());

CREATE POLICY "Farmers can insert own uploaded reports"
  ON public.uploaded_reports FOR INSERT
  WITH CHECK (auth.uid() = farmer_id);

CREATE POLICY "Farmers can delete own uploaded reports"
  ON public.uploaded_reports FOR DELETE
  USING (auth.uid() = farmer_id);

-- 8. SOIL TESTS (Farmer owns CRUD; Admin can view aggregate/read)
CREATE POLICY "Farmers can read own soil tests"
  ON public.soil_tests FOR SELECT
  USING (auth.uid() = farmer_id OR public.is_admin());

CREATE POLICY "Farmers can insert own soil tests"
  ON public.soil_tests FOR INSERT
  WITH CHECK (
    auth.uid() = farmer_id
    AND EXISTS (
      SELECT 1 FROM public.farms f
      WHERE f.id = farm_id AND f.farmer_id = auth.uid()
    )
  );

CREATE POLICY "Farmers can delete own soil tests"
  ON public.soil_tests FOR DELETE
  USING (auth.uid() = farmer_id);

-- 9. RECOMMENDATIONS (Read/Delete own; Inserted strictly by Edge Functions using service role)
CREATE POLICY "Farmers can read own recommendations"
  ON public.recommendations FOR SELECT
  USING (auth.uid() = farmer_id OR public.is_admin());

CREATE POLICY "Farmers can delete own recommendations"
  ON public.recommendations FOR DELETE
  USING (auth.uid() = farmer_id);

-- 10. RECOMMENDATION ITEMS (Read via owning recommendation; Inserted strictly by Edge Functions)
CREATE POLICY "Farmers can read own recommendation items"
  ON public.recommendation_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.recommendations r
      WHERE r.id = recommendation_id
        AND (r.farmer_id = auth.uid() OR public.is_admin())
    )
  );

-- 11. ACTIVITY LOGS
CREATE POLICY "Users can view own activity logs"
  ON public.activity_logs FOR SELECT
  USING (auth.uid() = actor_id OR public.is_admin());

CREATE POLICY "Farmers can insert own farmer activity logs"
  ON public.activity_logs FOR INSERT
  WITH CHECK (auth.uid() = actor_id AND actor_role = 'farmer');

-- ============================================================================
-- PRIVATE SUPABASE STORAGE BUCKET: soil-reports
-- Files must be stored under path: <auth.uid()>/<filename>
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'soil-reports',
  'soil-reports',
  false,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

DO $$ BEGIN
  CREATE POLICY "Farmers can upload own soil report files"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
      bucket_id = 'soil-reports'
      AND (storage.foldername(name))[1] = auth.uid()::text
    );
  
  CREATE POLICY "Farmers can view own soil report files"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
      bucket_id = 'soil-reports'
      AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR public.is_admin()
      )
    );
  
  CREATE POLICY "Farmers can delete own soil report files"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
      bucket_id = 'soil-reports'
      AND (storage.foldername(name))[1] = auth.uid()::text
    );
  
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Configure storage.objects RLS policies via Supabase Dashboard -> Storage -> Policies if postgres is not table owner.';
END $$;


-- ============================================================================
-- Migration 0003: Seed Agronomic Reference Data (Maharashtra / ICAR-aligned)
-- Note: These values represent general ICAR / Soil Health Card / State
-- Agricultural University (MPKV / PDKV / VNMKV) reference bands and crop
-- nutrient requirement guidelines. Administrators can edit or expand them.
-- ============================================================================

-- 1. SOIL TEST REFERENCE BANDS (fertilizer_reference_data)
INSERT INTO public.fertilizer_reference_data (
  parameter_name, testing_method, unit, region, soil_type,
  low_threshold, medium_high_threshold, excess_threshold,
  optimal_min, optimal_max, reference_source, verified, notes
) VALUES
(
  'nitrogen', 'alkaline_kmno4', 'kg/ha', 'Maharashtra', 'all',
  280, 560, 750, 280, 560,
  'ICAR / Govt. of India Soil Health Card Standard (Subbiah & Asija Alkaline KMnO4)',
  true,
  'Available N < 280 kg/ha is Low; 280-560 kg/ha is Medium; > 560 kg/ha is High; > 750 kg/ha indicates high accumulation requiring caution against excess vegetative growth.'
),
(
  'phosphorus', 'olsen', 'kg/ha', 'Maharashtra', 'all',
  10, 25, 45, 10, 25,
  'ICAR / Soil Health Card Standard (Olsen 0.5M NaHCO3, pH >= 6.5)',
  true,
  'Olsen P < 10 kg/ha is Low; 10-25 kg/ha is Medium; > 25 kg/ha is High. Do not compare directly with Bray P1 or Mehlich-3 values.'
),
(
  'phosphorus', 'bray_1', 'kg/ha', 'Maharashtra', 'red_lateritic',
  15, 35, 60, 15, 35,
  'ICAR / Konkan Lateritic Soil Calibration (Bray & Kurtz No. 1, pH < 6.5)',
  true,
  'Bray P1 is appropriate for acidic red/lateritic soils (pH < 6.5). Low < 15, Medium 15-35, High > 35 kg/ha.'
),
(
  'potassium', 'ammonium_acetate', 'kg/ha', 'Maharashtra', 'all',
  120, 280, 450, 120, 280,
  'ICAR / Soil Health Card Standard (Neutral 1N Ammonium Acetate)',
  true,
  'Available K < 120 kg/ha is Low; 120-280 kg/ha is Medium; > 280 kg/ha is High. Many Maharashtra Vertisols are inherently medium-to-high in K.'
),
(
  'ph', 'soil_water_1_2_5', 'pH', 'Maharashtra', 'all',
  6.0, 7.8, 8.5, 6.5, 7.5,
  'ICAR Soil Reaction Classification (1:2.5 Soil:Water Suspension)',
  true,
  'pH < 5.5 strongly acidic; 5.5-6.4 slightly acidic; 6.5-7.5 neutral; 7.6-8.5 slightly alkaline; > 8.5 strongly alkaline/sodic risk.'
)
ON CONFLICT (parameter_name, testing_method, region, soil_type) DO NOTHING;

-- 2. FERTILIZERS CATALOG
INSERT INTO public.fertilizers (
  slug, name_en, name_mr, name_hi, category,
  n_percent, p_percent, k_percent, secondary_nutrients,
  is_organic, ph_effect, suitable_crops,
  application_considerations, advantages, limitations, precautions,
  organic_alternative_slug
) VALUES
(
  'urea',
  'Urea (46% N)',
  'युरिया (४६% नत्र)',
  'यूरिया (46% नाइट्रोजन)',
  'nitrogenous',
  46, 0, 0, 'None',
  false, 'acidifying',
  ARRAY['wheat', 'rice', 'cotton', 'sugarcane', 'maize', 'tomato', 'onion'],
  'Apply in 2-3 split doses during active vegetative growth; incorporate into moist soil or apply before light irrigation to reduce ammonia volatilization.',
  'Highest nitrogen concentration (46%), cost-effective per unit N, suitable for foliar or top-dressing use.',
  'Prone to volatilization loss on calcareous/high-pH dry surfaces and leaching under heavy rainfall; contains no P, K, or S.',
  'Never broadcast onto standing dry alkaline soil in hot sun; avoid contact with germinating seeds; split doses to prevent lodging and nitrate leaching.',
  'neem-cake'
),
(
  'dap',
  'DAP - Di-Ammonium Phosphate (18-46-0)',
  'डीएपी (१८-४६-०)',
  'डीएपी (18-46-0)',
  'phosphatic',
  18, 46, 0, 'None',
  false, 'alkaline',
  ARRAY['wheat', 'soybean', 'cotton', 'chickpea', 'pigeon-pea', 'groundnut', 'maize'],
  'Best used as a basal dose placed 4-5 cm below or beside seed furrows at sowing because phosphorus is immobile in soil.',
  'Concentrated P source with starter nitrogen; reduces transport/handling volume; ideal for early root establishment.',
  'Lacks sulfur and calcium; high localized pH around granules can cause ammonia injury to emerging seedlings if placed in direct seed contact.',
  'Do not mix directly with seeds in the furrow; in sulfur-deficient or calcareous soils, SSP or supplementary sulfur should be evaluated.',
  'vermicompost'
),
(
  'mop',
  'MOP - Muriate of Potash (0-0-60)',
  'एमओपी / म्युरेट ऑफ पोटॅश (०-०-६०)',
  'एमओपी / म्यूरेट ऑफ पोटाश (0-0-60)',
  'potassic',
  0, 0, 60, 'Chloride (~47% Cl)',
  false, 'neutral',
  ARRAY['sugarcane', 'rice', 'wheat', 'cotton', 'maize', 'onion'],
  'Apply primarily at basal stage or split at panicle initiation/grand growth in high-demand crops like sugarcane and banana.',
  'Most economical concentrated potassium source (60% K2O); strengthens stalk strength, water regulation, and disease resistance.',
  'High chloride content can harm chloride-sensitive crops or aggravate salinity in saline/sodic soils.',
  'Avoid excessive MOP in saline-alkaline soils (pH > 8.5 / high EC) or chloride-sensitive crops; check soil K first since many Black Cotton soils already contain adequate K.',
  'organic-compost'
),
(
  'ssp',
  'SSP - Single Super Phosphate (0-16-0)',
  'एसएसपी / सिंगल सुपर फॉस्फेट (०-१६-०)',
  'एसएसपी / सिंगल सुपर फास्फेट (0-16-0)',
  'phosphatic',
  0, 16, 0, '11% Sulfur (S), 21% Calcium (Ca)',
  false, 'neutral',
  ARRAY['groundnut', 'soybean', 'chickpea', 'pigeon-pea', 'onion', 'cotton'],
  'Incorporate into root zone at sowing/basal stage; especially effective for oilseeds, pulses, and onion due to Sulfur and Calcium.',
  'Provides Phosphorus alongside essential Sulfur and Calcium; improves oil content in groundnut/soybean and root nodulation in pulses.',
  'Lower P concentration (16%) requires higher bulk handling compared to DAP.',
  'Confirm whether crop needs starter N separately; avoid surface application without incorporation.',
  'vermicompost'
),
(
  'npk-19-19-19',
  'NPK 19:19:19 Water Soluble Complex',
  'एनपीके १९:१९:१९ विद्राव्य खत',
  'एनपीके 19:19:19 घुलनशील उर्वरक',
  'complex_npk',
  19, 19, 19, 'Trace micronutrients (grade dependent)',
  false, 'neutral',
  ARRAY['tomato', 'onion', 'sugarcane', 'cotton'],
  'Designed for fertigation (drip irrigation) or foliar supplementation during balanced vegetative-to-flowering transition.',
  'Balanced 1:1:1 ratio with rapid solubility for drip systems and timely correction of multi-nutrient demands.',
  'Higher cost per kg nutrient than straight fertilizers; does not fix severe soil organic matter deficits.',
  'Check water EC and compatibility before tank-mixing with calcium nitrates; follow label concentration limits to prevent leaf scorch.',
  'vermicompost'
),
(
  'npk-10-26-26',
  'NPK 10:26:26 Complex Fertilizer',
  'एनपीके १०:२६:२६ संयुक्त खत',
  'एनपीके 10:26:26 मिश्रित उर्वरक',
  'complex_npk',
  10, 26, 26, 'None',
  false, 'neutral',
  ARRAY['sugarcane', 'cotton', 'maize', 'soybean', 'onion', 'tomato'],
  'Suitable for basal placement when soil test indicates simultaneous Phosphorus and Potassium deficits alongside starter Nitrogen.',
  'Supplies P and K in equal high proportion with starter N in uniform granules.',
  'Unnecessary K application if soil already tests High in Potassium (common in Maharashtra Vertisols).',
  'Verify soil K status before selecting 10:26:26 to avoid paying for unneeded potash.',
  'organic-compost'
),
(
  'npk-12-32-16',
  'NPK 12:32:16 Complex Fertilizer',
  'एनपीके १२:३२:१६ संयुक्त खत',
  'एनपीके 12:32:16 मिश्रित उर्वरक',
  'complex_npk',
  12, 32, 16, 'None',
  false, 'neutral',
  ARRAY['wheat', 'cotton', 'rice', 'maize', 'sugarcane'],
  'Basal soil placement prior to sowing when P is deficient and moderate K + starter N are required.',
  'High P with moderate K and starter N supports early root vigor.',
  'Not suitable as top-dressing during mid-vegetative N demand.',
  'Incorporate below seed depth; pair with split N management at vegetative stage if N remains low.',
  'vermicompost'
),
(
  'ammonium-sulphate',
  'Ammonium Sulphate (20.5% N + 24% S)',
  'अमोनियम सल्फेट (२०.५% नत्र + २४% गंधक)',
  'अमोनियम सल्फेट (20.5% नाइट्रोजन + 24% गंधक)',
  'nitrogenous',
  20.5, 0, 0, '24% Sulfur (S)',
  false, 'acidifying',
  ARRAY['rice', 'onion', 'sugarcane', 'cotton', 'groundnut'],
  'Ideal for alkaline/calcareous soils and flooded paddy or sulfur-loving crops like onion and oilseeds.',
  'Supplies both ammoniacal N (less prone to immediate leaching) and Sulfur; mild acidifying action helps slightly alkaline soils.',
  'Should NOT be used repeatedly on already acidic soils (pH < 6.0) as it lowers soil pH further.',
  'Avoid in strongly acidic soils (Konkan red lateritic soils without liming); store in dry conditions to prevent caking.',
  'neem-cake'
),
(
  'organic-compost',
  'Well-Decomposed Organic Compost / FYM',
  'चांगले कुजलेले सेंद्रिय खत / शेणखत',
  'अच्छी तरह सड़ी जैविक खाद / गोबर खाद',
  'organic',
  0.8, 0.4, 0.7, 'Humic substances, Ca, Mg, micronutrients',
  true, 'buffering',
  ARRAY['wheat', 'rice', 'cotton', 'sugarcane', 'soybean', 'maize', 'tomato', 'onion', 'groundnut', 'chickpea', 'pigeon-pea'],
  'Incorporate thoroughly into topsoil 2-3 weeks before sowing or planting during primary land preparation.',
  'Builds Soil Organic Carbon, improves water retention, buffers extreme pH, and supports beneficial soil microbes.',
  'Low nutrient concentration by weight and slow nutrient release; raw/uncomposted manure can tie up nitrogen and introduce weeds.',
  'Ensure compost is dark, crumbly, and odor-free (fully decomposed) before field incorporation.',
  'vermicompost'
),
(
  'vermicompost',
  'Vermicompost (Earthworm Castings)',
  'गांडूळ खत (व्हर्मीकंपोस्ट)',
  'केंचुआ खाद (वर्मीकम्पोस्ट)',
  'organic',
  1.5, 0.8, 1.1, 'Micronutrients, beneficial microbial flora',
  true, 'buffering',
  ARRAY['tomato', 'onion', 'sugarcane', 'cotton', 'soybean', 'wheat', 'groundnut'],
  'Apply near root zone at planting or as side-dressing in horticultural/vegetable beds; cover lightly with soil or mulch.',
  'Rich in plant-available humus, growth-promoting microbes, and gentle nutrients that reduce chemical leaching.',
  'Requires higher volume for full macronutrient replacement in high-demand field cereals; quality varies by feedstock.',
  'Protect from direct scorching sunlight after application; maintain moderate soil moisture for microbial activity.',
  'organic-compost'
),
(
  'neem-cake',
  'Neem Cake (Organic Nitrogen & Bio-amendment)',
  'निंबोळी पेंड',
  'नीम खली',
  'organic',
  4.5, 1.0, 1.4, 'Azadirachtin (slow-release nitrification inhibitor)',
  true, 'buffering',
  ARRAY['sugarcane', 'cotton', 'tomato', 'onion', 'rice', 'wheat'],
  'Mix into soil at basal preparation or blend carefully with nitrogenous fertilizers to slow nitrification losses.',
  'Slows conversion of urea/ammonium to leachable nitrate, improving nitrogen use efficiency while adding organic carbon.',
  'Acts slowly compared to mineral fertilizers; cannot correct severe acute NPK deficiencies alone overnight.',
  'Use unadulterated, dry, non-moldy neem cake; incorporate into moist soil.',
  'vermicompost'
)
ON CONFLICT (slug) DO NOTHING;

-- 3. CROPS CATALOG (11 core crops + adaptable Maharashtra metadata)
INSERT INTO public.crops (
  slug, name_en, name_mr, name_hi, category,
  supported_seasons, growth_stages, suitable_soil_types,
  optimal_ph_min, optimal_ph_max,
  description_en, description_mr, description_hi
) VALUES
(
  'wheat', 'Wheat', 'गहू', 'गेहूं', 'cereal',
  ARRAY['rabi'], '["basal", "vegetative", "flowering", "maturity"]'::jsonb,
  ARRAY['black_cotton', 'medium_black', 'alluvial', 'loamy', 'clay_loam'],
  6.0, 7.8,
  'Major Rabi cereal crop requiring split nitrogen management at crown root initiation and tillering alongside basal phosphorus.',
  'रब्बी हंगामातील प्रमुख तृणधान्य पीक; पेरणीवेळी स्फुरद आणि वाढीच्या टप्प्यात विभागून नत्र व्यवस्थापन आवश्यक असते.',
  'प्रमुख रबी अनाज फसल; बुवाई के समय फास्फोरस और कल्ले निकलते समय विभाजित नाइट्रोजन प्रबंधन की आवश्यकता होती है।'
),
(
  'rice', 'Rice (Paddy)', 'भात (तांदूळ)', 'धान (चावल)', 'cereal',
  ARRAY['kharif', 'rabi'], '["basal", "vegetative", "flowering", "maturity"]'::jsonb,
  ARRAY['clay_loam', 'alluvial', 'red_lateritic', 'loamy'],
  5.5, 7.2,
  'Staple Kharif crop across Konkan, Vidarbha, and Western Ghats; responds well to ammoniacal nitrogen splits and zinc/organic care.',
  'कोकण व विदर्भातील प्रमुख खरीप पीक; अमोनिअम स्वरूपातील नत्र व सेंद्रिय खत व्यवस्थापनास चांगला प्रतिसाद देते.',
  'प्रमुख खरीफ फसल; रोपाई से लेकर बाली बनने तक संतुलित नाइट्रोजन विभाजन और जैविक खाद से अच्छी उपज मिलती है।'
),
(
  'cotton', 'Cotton', 'कापूस', 'कपास', 'cash_crop',
  ARRAY['kharif'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['black_cotton', 'medium_black', 'clay_loam'],
  6.0, 8.2,
  'Key Kharif cash crop of Vidarbha and Marathwada Vertisols; benefits from balanced N splits and potassium during boll formation.',
  'विदर्भ व मराठवाड्यातील काळ्या जमिनीतील प्रमुख पीक; बोंडे भरण्याच्या अवस्थेत पालाश आणि संतुलित नत्र महत्त्वाचे असते.',
  'काली मिट्टी की प्रमुख नकदी फसल; टिंडे बनने के चरण में पोटाश और संतुलित नाइट्रोजन अत्यंत महत्वपूर्ण है।'
),
(
  'sugarcane', 'Sugarcane', 'ऊस', 'गन्ना', 'cash_crop',
  ARRAY['kharif', 'rabi', 'zaid'], '["basal", "vegetative", "maturity"]'::jsonb,
  ARRAY['black_cotton', 'medium_black', 'alluvial', 'clay_loam', 'loamy'],
  6.5, 8.0,
  'Long-duration nutrient-intensive crop requiring strong basal organic matter, split N, P, and high potassium for cane weight and sucrose.',
  'दीर्घ मुदतीचे व अधिक अन्नद्रव्ये लागणारे पीक; सेंद्रिय खत, विभागून नत्र आणि पालाश व्यवस्थापन उसाच्या गोडीसाठी आवश्यक असते.',
  'लंबी अवधि की अधिक पोषण मांग वाली फसल; जैविक खाद, विभाजित नाइट्रोजन और पोटाश से गन्ने की गुणवत्ता बढ़ती है।'
),
(
  'soybean', 'Soybean', 'सोयाबीन', 'सोयाबीन', 'oilseed',
  ARRAY['kharif'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['black_cotton', 'medium_black', 'loamy', 'clay_loam'],
  6.0, 7.5,
  'Leguminous oilseed fixing part of its nitrogen symbiotically; needs adequate phosphorus, sulfur, and starter nitrogen at sowing.',
  'शेंगवर्गीय तेलबिया पीक; मुळांवरील गाठींद्वारे नत्र स्थिरीकरण करत असल्याने स्फुरद आणि गंधक यांची भूमिका महत्त्वाची असते.',
  'दलहनी-तिलहनी फसल जो जड़ों में नाइट्रोजन स्थिरीकरण करती है; बुवाई पर फास्फोरस और गंधक आवश्यक होते हैं।'
),
(
  'maize', 'Maize', 'मका', 'मक्का', 'cereal',
  ARRAY['kharif', 'rabi', 'zaid'], '["basal", "vegetative", "flowering", "maturity"]'::jsonb,
  ARRAY['loamy', 'sandy_loam', 'medium_black', 'alluvial'],
  5.8, 7.5,
  'High-biomass cereal sensitive to nitrogen stress at knee-high and tasseling stages, plus early phosphorus availability.',
  'गुडघ्याएवढी वाढ आणि तुरा येण्याच्या अवस्थेत नत्राची गरज असणारे बहुहंगामी तृणधान्य पीक.',
  'घुटने की ऊंचाई और मंजर आने के समय नाइट्रोजन के प्रति संवेदनशील बहु-मौसमी अनाज फसल।'
),
(
  'tomato', 'Tomato', 'टोमॅटो', 'टमाटर', 'vegetable',
  ARRAY['kharif', 'rabi', 'zaid'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['loamy', 'sandy_loam', 'medium_black', 'red_lateritic'],
  6.0, 7.2,
  'High-value vegetable crop needing organic enrichment, steady potassium and calcium during flowering/fruit set, and controlled N.',
  'फुलधारणा व फळधारणेच्या टप्प्यात पालाश, स्फुरद आणि सेंद्रिय कर्बाची गरज असणारे भाजीपाला पीक.',
  'फूल और फल बनने के चरण में पोटाश, फास्फोरस और जैविक पदार्थ की संतुलित आपूर्ति चाहने वाली सब्जी फसल।'
),
(
  'onion', 'Onion', 'कांदा', 'प्याज', 'vegetable',
  ARRAY['kharif', 'rabi', 'zaid'], '["basal", "vegetative", "maturity"]'::jsonb,
  ARRAY['loamy', 'sandy_loam', 'medium_black', 'alluvial'],
  6.0, 7.5,
  'Shallow-rooted bulb crop (widely grown in Nashik/Pune belt) responsive to phosphorus, potassium, sulfur, and moderate split N.',
  'नाशिक व पुणे पट्ट्यातील प्रमुख कांदा पीक; कंद पोसण्यासाठी पालाश, गंधक आणि मर्यादित नत्र आवश्यक असते.',
  'उथली जड़ों वाली कंद फसल; कंद विकास और भंडारण गुणवत्ता के लिए पोटाश व गंधक महत्वपूर्ण होते हैं।'
),
(
  'groundnut', 'Groundnut', 'भुईमूग', 'मूंगफली', 'oilseed',
  ARRAY['kharif', 'zaid'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['sandy_loam', 'loamy', 'red_lateritic'],
  6.0, 7.3,
  'Oilseed legume needing friable well-drained soil, phosphorus, calcium, and sulfur (SSP favored) for pod filling.',
  'भुसभुशीत जमिनीतील तेलबिया पीक; शेंगा भरण्यासाठी स्फुरद, कॅल्शियम व गंधक (एसएसपी) उपयुक्त ठरते.',
  'भुरभुरी मिट्टी की तिलहनी फसल; फली भरने के लिए फास्फोरस, कैल्शियम और गंधक (एसएसपी) विशेष लाभकारी है।'
),
(
  'chickpea', 'Chickpea (Gram)', 'हरभरा', 'चना', 'pulse',
  ARRAY['rabi'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['black_cotton', 'medium_black', 'loamy', 'clay_loam'],
  6.0, 7.8,
  'Residual-moisture Rabi pulse crop; moderate starter nitrogen and basal phosphorus/sulfur support root nodulation.',
  'रब्बी हंगामातील कडधान्य पीक; पेरणीवेळी अल्प नत्र आणि स्फुरद-गंधक मुळांच्या गाठींच्या वाढीस मदत करतात.',
  'रबी की प्रमुख दलहनी फसल; बुवाई के समय हल्का नाइट्रोजन व फास्फोरस जड़ ग्रंथियों को मजबूत करता है।'
),
(
  'pigeon-pea', 'Pigeon Pea (Tur)', 'तूर', 'अरहर (तूर)', 'pulse',
  ARRAY['kharif'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['medium_black', 'black_cotton', 'red_lateritic', 'loamy'],
  6.0, 7.8,
  'Deep-rooted Kharif pulse crop important in Maharashtra intercropping; starter N and basal P support early establishment.',
  'खरीपातील महत्त्वाचे कडधान्य पीक; सुरुवातीच्या मुळांच्या वाढीसाठी स्फुरद व अल्प नत्राची आवश्यकता असते.',
  'गहरी जड़ वाली खरीफ दलहनी फसल; प्रारंभिक स्थापना के लिए फास्फोरस और कम स्टार्टर नाइट्रोजन पर्याप्त होता है।'
)
ON CONFLICT (slug) DO NOTHING;

-- 4. CROP NUTRIENT REQUIREMENTS (Verified Reference Baselines)
-- Seeded across Maharashtra Olsen-P / Alkaline-KMnO4-N / NH4OAc-K and selected Bray-1 P baselines.
WITH crop_map AS (
  SELECT id, slug FROM public.crops
)
INSERT INTO public.crop_nutrient_requirements (
  crop_id, season, growth_stage, region,
  n_method, p_method, k_method,
  target_n_kg_ha, target_p_kg_ha, target_k_kg_ha,
  stage_n_share_pct, stage_p_share_pct, stage_k_share_pct,
  reference_source, verified, notes
)
SELECT
  c.id, v.season, v.growth_stage, 'Maharashtra',
  v.n_method, v.p_method, v.k_method,
  v.target_n, v.target_p, v.target_k,
  v.n_share, v.p_share, v.k_share,
  v.source, true, v.notes
FROM crop_map c
JOIN (
  VALUES
  -- WHEAT (Rabi): General MPKV baseline ~ 120:60:40 kg/ha N:P2O5:K2O
  ('wheat', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 50, 100, 100, 'MPKV / ICAR Wheat Nutrient Reference Guideline', '50% N + 100% P & K at sowing; remaining N at CRI/tillering.'),
  ('wheat', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 50, 0, 0, 'MPKV / ICAR Wheat Nutrient Reference Guideline', 'Top-dress remaining N around 21-25 DAS (Crown Root Initiation) with irrigation.'),
  ('wheat', 'rabi', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 15, 0, 15, 'MPKV / ICAR Wheat Nutrient Reference Guideline', 'Avoid heavy N late at flowering; only correct severe deficiency.'),
  ('wheat', 'rabi', 'maturity', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 0, 0, 0, 'MPKV / ICAR Wheat Nutrient Reference Guideline', 'Fertilizer application is normally not recommended at physiological maturity.'),

  -- RICE (Kharif, Olsen & Bray-1 for acidic Konkan soils): ~ 100:50:50 kg/ha
  ('rice', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 50, 100, 100, 'ICAR / Dr. BSKKV Rice Reference Guideline', 'Basal incorporation before transplanting/puddling.'),
  ('rice', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 25, 0, 0, 'ICAR / Dr. BSKKV Rice Reference Guideline', 'Active tillering N top-dressing.'),
  ('rice', 'kharif', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 25, 0, 25, 'ICAR / Dr. BSKKV Rice Reference Guideline', 'Panicle initiation split (if prior stages missed).'),
  ('rice', 'kharif', 'basal', 'alkaline_kmno4', 'bray_1', 'ammonium_acetate', 100, 50, 50, 50, 100, 100, 'Dr. BSKKV Konkan Acidic Soil (Bray-1) Rice Guideline', 'Use Bray-1 calibration for acidic lateritic Konkan soils.'),
  ('rice', 'kharif', 'vegetative', 'alkaline_kmno4', 'bray_1', 'ammonium_acetate', 100, 50, 50, 25, 0, 0, 'Dr. BSKKV Konkan Acidic Soil (Bray-1) Rice Guideline', 'Active tillering split on acidic lateritic soils.'),

  -- COTTON (Kharif): ~ 120:60:60 kg/ha (irrigated/semi-irrigated reference)
  ('cotton', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 60, 20, 100, 50, 'CICR Nagpur / PDKV Cotton Reference Guideline', 'Apply 20% N + full P + half K at sowing.'),
  ('cotton', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 60, 40, 0, 0, 'CICR Nagpur / PDKV Cotton Reference Guideline', 'Vegetative square-formation N split at 30 DAS.'),
  ('cotton', 'kharif', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 60, 40, 0, 50, 'CICR Nagpur / PDKV Cotton Reference Guideline', 'Flowering & boll initiation N + K split at 60 DAS.'),
  ('cotton', 'kharif', 'fruiting_pod', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 60, 15, 0, 30, 'CICR Nagpur / PDKV Cotton Reference Guideline', 'Boll development potassium focus; avoid excessive late N.'),

  -- SUGARCANE (Adsali/Suru general reference ~ 250:115:115 kg/ha)
  ('sugarcane', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 250, 115, 115, 10, 50, 50, 'VSI / MPKV Sugarcane Nutrient Reference Guideline', 'Basal planting dose with heavy organic matter/FYM.'),
  ('sugarcane', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 250, 115, 115, 60, 50, 50, 'VSI / MPKV Sugarcane Nutrient Reference Guideline', 'Tillering and earthing-up split doses.'),
  ('sugarcane', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 250, 115, 115, 10, 50, 50, 'VSI / MPKV Pre-seasonal Sugarcane Guideline', 'Pre-seasonal planting basal dose.'),
  ('sugarcane', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 250, 115, 115, 60, 50, 50, 'VSI / MPKV Pre-seasonal Sugarcane Guideline', 'Active tillering / grand growth splits.'),
  ('sugarcane', 'zaid', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 250, 115, 115, 10, 50, 50, 'VSI / MPKV Suru Sugarcane Guideline', 'Suru planting basal dose.'),

  -- SOYBEAN (Kharif): ~ 30:60:30 kg/ha
  ('soybean', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 30, 60, 30, 100, 100, 100, 'ICAR-IISR / VNMKV Soybean Reference Guideline', 'Full starter N, P, K (+ S via SSP) at sowing; avoid excess N that suppresses nodulation.'),
  ('soybean', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 30, 60, 30, 15, 0, 0, 'ICAR-IISR / VNMKV Soybean Reference Guideline', 'Minimal N only if nodulation is poor and N tests severely low.'),
  ('soybean', 'kharif', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 30, 60, 30, 0, 0, 20, 'ICAR-IISR / VNMKV Soybean Reference Guideline', 'Focus on moisture conservation and foliar micronutrient check if needed.'),

  -- MAIZE (Kharif / Rabi): ~ 120:60:40 kg/ha
  ('maize', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 33, 100, 100, 'ICAR-IIMR / MPKV Maize Reference Guideline', '1/3 N + full P & K at sowing.'),
  ('maize', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 33, 0, 0, 'ICAR-IIMR / MPKV Maize Reference Guideline', 'Knee-high (30 DAS) N top-dressing.'),
  ('maize', 'kharif', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 34, 0, 0, 'ICAR-IIMR / MPKV Maize Reference Guideline', 'Pre-tasseling N split.'),
  ('maize', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 33, 100, 100, 'ICAR-IIMR / MPKV Rabi Maize Reference Guideline', 'Basal incorporation at sowing.'),
  ('maize', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 33, 0, 0, 'ICAR-IIMR / MPKV Rabi Maize Reference Guideline', 'Knee-high N split.'),

  -- TOMATO: ~ 150:80:80 kg/ha
  ('tomato', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 150, 80, 80, 30, 100, 50, 'MPKV / IIHR Tomato Nutrient Guideline', 'Basal P + half K + 30% N with well-rotted FYM.'),
  ('tomato', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 150, 80, 80, 30, 100, 50, 'MPKV / IIHR Tomato Nutrient Guideline', 'Basal application prior to transplanting.'),
  ('tomato', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 150, 80, 80, 35, 0, 25, 'MPKV / IIHR Tomato Nutrient Guideline', 'Top-dressing / fertigation during vegetative canopy growth.'),
  ('tomato', 'rabi', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 150, 80, 80, 35, 0, 25, 'MPKV / IIHR Tomato Nutrient Guideline', 'Flowering & fruit set potassium + controlled N.'),

  -- ONION: ~ 100:50:50 kg/ha (+ Sulfur awareness)
  ('onion', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 50, 100, 100, 'ICAR-DOGR Rajgurunagar / MPKV Onion Guideline', 'Half N + full P & K (+ S) before transplanting.'),
  ('onion', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 50, 0, 0, 'ICAR-DOGR Rajgurunagar / MPKV Onion Guideline', 'Remaining N in splits up to 45 DAT; stop N before bulb maturation.'),
  ('onion', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 50, 100, 100, 'ICAR-DOGR Kharif Onion Guideline', 'Basal P, K, S and starter N on raised beds.'),

  -- GROUNDNUT: ~ 25:50:30 kg/ha
  ('groundnut', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 100, 100, 100, 'ICAR-DGR / MPKV Groundnut Guideline', 'Starter N + full P (prefer SSP for S+Ca) + K at sowing.'),
  ('groundnut', 'kharif', 'basal', 'alkaline_kmno4', 'bray_1', 'ammonium_acetate', 25, 50, 30, 100, 100, 100, 'Dr. BSKKV Lateritic Soil Groundnut (Bray-1) Guideline', 'Acidic soil Bray-1 calibration; lime amendment may be needed if pH < 5.8.'),
  ('groundnut', 'zaid', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 100, 100, 100, 'ICAR-DGR Summer Groundnut Guideline', 'Summer irrigated basal P (SSP) + Ca/S support.'),

  -- CHICKPEA (Rabi): ~ 25:50:30 kg/ha
  ('chickpea', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 100, 100, 100, 'ICAR-IIPR / MPKV Chickpea Guideline', 'Basal placement of starter N, full P, and K (when K is low).'),
  ('chickpea', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 0, 0, 0, 'ICAR-IIPR / MPKV Chickpea Guideline', 'Chickpea relies on basal nutrition and Rhizobium nodulation; avoid excess N.'),

  -- PIGEON PEA (Kharif): ~ 25:50:30 kg/ha
  ('pigeon-pea', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 100, 100, 100, 'ICAR-IIPR / VNMKV Pigeon Pea Guideline', 'Basal application of starter N + P (+ S via SSP).'),
  ('pigeon-pea', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 0, 0, 0, 'ICAR-IIPR / VNMKV Pigeon Pea Guideline', 'Maintain weed-free establishment; avoid late vegetative nitrogen excess.')
) AS v(slug, season, growth_stage, n_method, p_method, k_method, target_n, target_p, target_k, n_share, p_share, k_share, source, notes)
  ON c.slug = v.slug
ON CONFLICT (crop_id, season, growth_stage, region, n_method, p_method, k_method) DO NOTHING;


NOTIFY pgrst, 'reload schema';
