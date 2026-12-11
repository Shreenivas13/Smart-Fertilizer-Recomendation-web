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
