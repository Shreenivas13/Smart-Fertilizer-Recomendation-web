import {
  CROP_REQUIREMENTS_FALLBACK,
  CROPS_CATALOG_FALLBACK,
  FERTILIZERS_CATALOG_FALLBACK,
  REFERENCE_BANDS_FALLBACK,
} from '../data/referenceCatalog';
import type {
  ActivityLog,
  Crop,
  CropNutrientRequirement,
  Farm,
  Fertilizer,
  FertilizerReferenceBand,
  Recommendation,
  SoilTest,
  UploadedReport,
  UserProfile,
} from '../types/domain';
import { validateUploadFile } from '../utils/validation';
import { getSupabaseClient } from './supabaseClient';

export interface AnalyzeSoilRequest {
  farm_id: string;
  crop_id: string;
  nitrogen_kg_ha: number;
  phosphorus_kg_ha: number;
  potassium_kg_ha: number;
  soil_ph: number;
  soil_moisture_pct: number | null;
  soil_type: string;
  n_method: string;
  p_method: string;
  k_method: string;
  season: string;
  growth_stage: string;
  land_area: number;
  area_unit: string;
  lab_report_id?: string | null;
  region?: string;
}

export async function extractFunctionError(
  error: unknown,
  data: unknown,
  fallback: string,
): Promise<string> {
  if (data && typeof data === 'object' && 'error' in data) {
    const payload = data as { error?: string; details?: unknown };
    if (payload.error) {
      return Array.isArray(payload.details)
        ? `${payload.error} ${payload.details.join(' ')}`
        : payload.error;
    }
  }
  if (error && typeof error === 'object') {
    const errObj = error as { message?: string; context?: Response };
    if (errObj.context && typeof errObj.context.json === 'function') {
      if (errObj.context.status === 404) {
        return 'Backend Edge Function is not deployed yet on your Supabase project. Deploy supabase/functions/* via Supabase CLI.';
      }
      try {
        const body = (await errObj.context.clone().json()) as {
          error?: string;
          details?: unknown;
        };
        if (body?.error) {
          return Array.isArray(body.details)
            ? `${body.error} ${body.details.join(' ')}`
            : body.error;
        }
      } catch {
        // ignore non-JSON error bodies
      }
    }
    if (errObj.message) return errObj.message;
  }
  return fallback;
}

export async function fetchCrops(): Promise<{ data: Crop[]; fromLiveDb: boolean }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: CROPS_CATALOG_FALLBACK, fromLiveDb: false };
  const { data, error } = await supabase
    .from('crops')
    .select('*')
    .eq('is_active', true)
    .order('name_en');
  if (error || !data) throw new Error(error?.message || 'Failed to load crops.');
  return { data: data as Crop[], fromLiveDb: true };
}

export async function fetchFertilizers(): Promise<{ data: Fertilizer[]; fromLiveDb: boolean }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: FERTILIZERS_CATALOG_FALLBACK, fromLiveDb: false };
  const { data, error } = await supabase
    .from('fertilizers')
    .select('*')
    .eq('is_active', true)
    .order('is_organic')
    .order('name_en');
  if (error || !data) throw new Error(error?.message || 'Failed to load fertilizers.');
  return { data: data as Fertilizer[], fromLiveDb: true };
}

export async function fetchReferenceBands(): Promise<FertilizerReferenceBand[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return REFERENCE_BANDS_FALLBACK;
  const { data, error } = await supabase
    .from('fertilizer_reference_data')
    .select('*')
    .order('parameter_name');
  if (error) throw new Error(error.message);
  return (data ?? []) as FertilizerReferenceBand[];
}

export async function fetchCropRequirements(): Promise<CropNutrientRequirement[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return CROP_REQUIREMENTS_FALLBACK;
  const { data, error } = await supabase
    .from('crop_nutrient_requirements')
    .select('*')
    .order('season');
  if (error) throw new Error(error.message);
  return (data ?? []) as CropNutrientRequirement[];
}

export async function fetchFarmerFarms(farmerId: string): Promise<Farm[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('farms')
    .select('*')
    .eq('farmer_id', farmerId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Farm[];
}

export async function createFarm(
  farmerId: string,
  farm: Omit<Farm, 'id' | 'farmer_id' | 'created_at'>,
): Promise<Farm> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('farms')
    .insert({ ...farm, farmer_id: farmerId })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Failed to register farm.');
  return data as Farm;
}

export async function updateFarm(
  farmId: string,
  updates: Partial<Omit<Farm, 'id' | 'farmer_id' | 'created_at'>>,
): Promise<Farm> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('farms')
    .update(updates)
    .eq('id', farmId)
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Failed to update farm.');
  return data as Farm;
}

export async function deleteFarm(farmId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('farms').delete().eq('id', farmId);
  if (error) throw new Error(error.message);
}

export async function analyzeSoilServerSide(payload: AnalyzeSoilRequest): Promise<{
  soil_test: SoilTest;
  recommendation: Recommendation;
  crop: Crop;
  farm: Farm;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase.functions.invoke('analyze-soil', {
    body: payload,
  });

  if (error || data?.error) {
    throw new Error(await extractFunctionError(error, data, 'Server-side soil analysis failed.'));
  }
  return data;
}

export async function prepareReportServerSide(recommendationId: string): Promise<{
  prepared_at: string;
  farmer: UserProfile | null;
  recommendation: Recommendation;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.functions.invoke('prepare-report', {
    body: { recommendation_id: recommendationId },
  });
  if (error || data?.error) {
    throw new Error(await extractFunctionError(error, data, 'Failed to prepare report.'));
  }
  return data;
}

export async function fetchFarmerHistory(farmerId: string): Promise<{
  soilTests: SoilTest[];
  recommendations: Recommendation[];
}> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const [testsRes, recsRes] = await Promise.all([
    supabase
      .from('soil_tests')
      .select('*, farms(*), crops(*)')
      .eq('farmer_id', farmerId)
      .order('tested_at', { ascending: false }),
    supabase
      .from('recommendations')
      .select('*, recommendation_items(*), soil_tests(*, farms(*), crops(*))')
      .eq('farmer_id', farmerId)
      .order('created_at', { ascending: false }),
  ]);

  if (testsRes.error) throw new Error(testsRes.error.message);
  if (recsRes.error) throw new Error(recsRes.error.message);

  const normalizedRecs = (recsRes.data ?? []).map((r) => ({
    ...r,
    items: r.recommendation_items ?? [],
  })) as Recommendation[];

  return {
    soilTests: (testsRes.data ?? []) as SoilTest[],
    recommendations: normalizedRecs,
  };
}

export async function fetchRecommendationById(recommendationId: string): Promise<Recommendation | null> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('recommendations')
    .select('*, recommendation_items(*), soil_tests(*, farms(*), crops(*))')
    .eq('id', recommendationId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    ...data,
    items: data.recommendation_items ?? [],
  } as Recommendation;
}

export async function deleteSoilTestRecord(soilTestId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('soil_tests').delete().eq('id', soilTestId);
  if (error) throw new Error(error.message);
}

export async function fetchUploadedReports(farmerId: string): Promise<UploadedReport[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('uploaded_reports')
    .select('*')
    .eq('farmer_id', farmerId)
    .order('uploaded_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as UploadedReport[];
}

export async function uploadLabReportFile(params: {
  farmerId: string;
  file: File;
  farmId: string | null;
  labName: string;
  notes: string;
}): Promise<UploadedReport> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const fileError = validateUploadFile(params.file);
  if (fileError) throw new Error(fileError);

  const sanitizedName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${params.farmerId}/${Date.now()}_${sanitizedName}`;

  const { error: uploadErr } = await supabase.storage
    .from('soil-reports')
    .upload(storagePath, params.file, {
      contentType: params.file.type,
      upsert: false,
    });

  if (uploadErr) throw new Error(uploadErr.message);

  const { data, error: dbErr } = await supabase
    .from('uploaded_reports')
    .insert({
      farmer_id: params.farmerId,
      farm_id: params.farmId || null,
      file_name: params.file.name,
      file_path: storagePath,
      mime_type: params.file.type,
      file_size_bytes: params.file.size,
      lab_name: params.labName || null,
      notes: params.notes || null,
      ocr_status: 'manual_entry_required',
    })
    .select('*')
    .single();

  if (dbErr || !data) {
    await supabase.storage.from('soil-reports').remove([storagePath]);
    throw new Error(dbErr?.message || 'Failed to save uploaded report metadata.');
  }

  return data as UploadedReport;
}

export async function getPrivateReportSignedUrl(filePath: string): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.storage
    .from('soil-reports')
    .createSignedUrl(filePath, 600);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Could not generate temporary preview link.');
  }
  return data.signedUrl;
}

export async function deleteUploadedReport(report: UploadedReport): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  await supabase.storage.from('soil-reports').remove([report.file_path]);
  const { error } = await supabase.from('uploaded_reports').delete().eq('id', report.id);
  if (error) throw new Error(error.message);
}

// ============================================================================
// ADMIN APIs (protected server-side by RLS + Edge Function role verification)
// ============================================================================
export async function fetchAdminOverview(): Promise<{
  farmers: UserProfile[];
  totalTests: number;
  totalRecs: number;
  activityLogs: ActivityLog[];
}> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const [profilesRes, testsCountRes, recsCountRes, logsRes] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    supabase.from('soil_tests').select('id', { count: 'exact', head: true }),
    supabase.from('recommendations').select('id', { count: 'exact', head: true }),
    supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(50),
  ]);

  if (profilesRes.error) throw new Error(profilesRes.error.message);
  if (logsRes.error) throw new Error(logsRes.error.message);

  return {
    farmers: (profilesRes.data ?? []) as UserProfile[],
    totalTests: testsCountRes.count ?? 0,
    totalRecs: recsCountRes.count ?? 0,
    activityLogs: (logsRes.data ?? []) as ActivityLog[],
  };
}

export async function adminManageResource(params: {
  resource: 'crops' | 'fertilizers' | 'crop_nutrient_requirements' | 'fertilizer_reference_data';
  operation: 'create' | 'update' | 'delete';
  id?: string;
  payload?: Record<string, unknown>;
}) {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.functions.invoke('admin-manage', {
    body: params,
  });
  if (error || data?.error) {
    throw new Error(await extractFunctionError(error, data, 'Admin update failed.'));
  }
  return data.data;
}
