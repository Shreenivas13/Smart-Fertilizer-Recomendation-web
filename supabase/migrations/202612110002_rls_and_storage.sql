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
