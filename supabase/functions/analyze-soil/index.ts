import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { getAuthClients } from '../_shared/supabaseClients.ts';
import { validateSoilAnalysisPayload } from '../_shared/validation.ts';
import { generateFertilizerRecommendation } from '../_shared/agronomyEngine.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return errorResponse('Method not allowed', 405);
  }

  try {
    const { userClient, serviceClient } = getAuthClients(req);

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return errorResponse('Unauthorized: valid session required.', 401);
    }

    const body = await req.json();
    const validation = validateSoilAnalysisPayload(body);
    if (!validation.valid || !validation.data) {
      return errorResponse('Validation failed.', 422, validation.errors);
    }

    const input = validation.data;

    // Verify farmer owns the selected farm
    const { data: farm, error: farmError } = await serviceClient
      .from('farms')
      .select('id, farmer_id, farm_name, village, district, state')
      .eq('id', input.farm_id)
      .single();

    if (farmError || !farm || farm.farmer_id !== user.id) {
      return errorResponse('Forbidden: farm not found for authenticated farmer.', 403);
    }

    // Verify lab_report_id ownership if provided
    if (input.lab_report_id) {
      const { data: reportRow } = await serviceClient
        .from('uploaded_reports')
        .select('id, farmer_id')
        .eq('id', input.lab_report_id)
        .single();
      if (!reportRow || reportRow.farmer_id !== user.id) {
        return errorResponse('Forbidden: uploaded lab report does not belong to user.', 403);
      }
    }

    // Load active crop, reference bands, crop requirements, and fertilizers
    const rawRegion = (input.region || farm.state || 'Maharashtra').trim();
    const region = rawRegion.toLowerCase() === 'maharashtra' ? 'Maharashtra' : rawRegion;

    const [cropRes, refRes, reqRes, fertRes] = await Promise.all([
      serviceClient.from('crops').select('*').eq('id', input.crop_id).single(),
      serviceClient.from('fertilizer_reference_data').select('*').eq('verified', true),
      serviceClient
        .from('crop_nutrient_requirements')
        .select('*')
        .eq('crop_id', input.crop_id)
        .eq('season', input.season)
        .eq('growth_stage', input.growth_stage)
        .eq('region', region)
        .eq('n_method', input.n_method)
        .eq('p_method', input.p_method)
        .eq('k_method', input.k_method)
        .maybeSingle(),
      serviceClient.from('fertilizers').select('*').eq('is_active', true),
    ]);

    if (cropRes.error || !cropRes.data) {
      return errorResponse('Selected crop not found.', 404);
    }

    const engineResult = generateFertilizerRecommendation({
      input: {
        ...input,
        region,
      },
      crop: cropRes.data,
      cropRequirement: reqRes.data ?? null,
      referenceBands: refRes.data ?? [],
      fertilizers: fertRes.data ?? [],
    });

    // Persist soil test
    const { data: soilTest, error: soilError } = await serviceClient
      .from('soil_tests')
      .insert({
        farmer_id: user.id,
        farm_id: input.farm_id,
        crop_id: input.crop_id,
        nitrogen_kg_ha: input.nitrogen_kg_ha,
        phosphorus_kg_ha: input.phosphorus_kg_ha,
        potassium_kg_ha: input.potassium_kg_ha,
        soil_ph: input.soil_ph,
        soil_moisture_pct: input.soil_moisture_pct,
        soil_type: input.soil_type,
        n_method: input.n_method,
        p_method: input.p_method,
        k_method: input.k_method,
        season: input.season,
        growth_stage: input.growth_stage,
        land_area: input.land_area,
        area_unit: input.area_unit,
        lab_report_id: input.lab_report_id ?? null,
      })
      .select('*')
      .single();

    if (soilError || !soilTest) {
      return errorResponse('Failed to store soil test record.', 500, soilError?.message);
    }

    const reportCode = `KS-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

    const { data: recommendation, error: recError } = await serviceClient
      .from('recommendations')
      .insert({
        report_code: reportCode,
        soil_test_id: soilTest.id,
        farmer_id: user.id,
        status: engineResult.status,
        n_status: engineResult.n_status,
        p_status: engineResult.p_status,
        k_status: engineResult.k_status,
        ph_status: engineResult.ph_status,
        n_rating: engineResult.n_rating,
        p_rating: engineResult.p_rating,
        k_rating: engineResult.k_rating,
        ph_interpretation: engineResult.ph_interpretation,
        deficiencies: engineResult.deficiencies,
        excesses: engineResult.excesses,
        soil_snapshot_note: engineResult.soil_snapshot_note,
        summary_en: engineResult.summary_en,
        summary_mr: engineResult.summary_mr,
        summary_hi: engineResult.summary_hi,
        organic_alternatives: engineResult.organic_alternatives,
        precautions: engineResult.precautions,
        soil_improvement_tips: engineResult.soil_improvement_tips,
        reference_metadata: engineResult.reference_metadata,
        disclaimer: engineResult.disclaimer,
      })
      .select('*')
      .single();

    if (recError || !recommendation) {
      return errorResponse('Failed to save recommendation report.', 500, recError?.message);
    }

    let savedItems: unknown[] = [];
    if (engineResult.items.length > 0) {
      const itemsToInsert = engineResult.items.map((item) => ({
        recommendation_id: recommendation.id,
        fertilizer_id: item.fertilizer_id,
        fertilizer_name: item.fertilizer_name,
        nutrient_focus: item.nutrient_focus,
        is_organic: item.is_organic,
        priority: item.priority,
        application_timing: item.application_timing,
        guidance_note: item.guidance_note,
        reason_en: item.reason_en,
        reason_mr: item.reason_mr,
        reason_hi: item.reason_hi,
        precaution_en: item.precaution_en,
        precaution_mr: item.precaution_mr,
        precaution_hi: item.precaution_hi,
      }));

      const { data: insertedItems, error: itemsError } = await serviceClient
        .from('recommendation_items')
        .insert(itemsToInsert)
        .select('*');

      if (itemsError) {
        return errorResponse('Failed to save recommendation items.', 500, itemsError.message);
      }
      savedItems = insertedItems ?? [];
    }

    await serviceClient.from('activity_logs').insert({
      actor_id: user.id,
      actor_role: 'farmer',
      action: 'soil_analysis_completed',
      entity_type: 'recommendation',
      entity_id: recommendation.id,
      details: {
        report_code: reportCode,
        crop: cropRes.data.slug,
        status: engineResult.status,
      },
    });

    return jsonResponse(
      {
        soil_test: soilTest,
        recommendation: {
          ...recommendation,
          items: savedItems,
        },
        crop: cropRes.data,
        farm,
      },
      201,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return errorResponse(message, 500);
  }
});
