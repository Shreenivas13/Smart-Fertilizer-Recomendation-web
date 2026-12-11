import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { getAuthClients } from '../_shared/supabaseClients.ts';
import { isUuid } from '../_shared/validation.ts';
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

    const body = (await req.json()) as { soil_test_id?: string };
    if (!isUuid(body.soil_test_id)) {
      return errorResponse('Invalid soil_test_id UUID.', 422);
    }

    const { data: soilTest, error: testError } = await serviceClient
      .from('soil_tests')
      .select('*, farms(*), crops(*)')
      .eq('id', body.soil_test_id)
      .single();

    if (testError || !soilTest || soilTest.farmer_id !== user.id) {
      return errorResponse('Soil test record not found or access denied.', 404);
    }

    const rawRegion = String(soilTest.farms?.state || 'Maharashtra').trim();
    const region = rawRegion.toLowerCase() === 'maharashtra' ? 'Maharashtra' : rawRegion;

    const [refRes, reqRes, fertRes] = await Promise.all([
      serviceClient.from('fertilizer_reference_data').select('*').eq('verified', true),
      serviceClient
        .from('crop_nutrient_requirements')
        .select('*')
        .eq('crop_id', soilTest.crop_id)
        .eq('season', soilTest.season)
        .eq('growth_stage', soilTest.growth_stage)
        .eq('region', region)
        .eq('n_method', soilTest.n_method)
        .eq('p_method', soilTest.p_method)
        .eq('k_method', soilTest.k_method)
        .maybeSingle(),
      serviceClient.from('fertilizers').select('*').eq('is_active', true),
    ]);

    const engineResult = generateFertilizerRecommendation({
      input: {
        nitrogen_kg_ha: Number(soilTest.nitrogen_kg_ha),
        phosphorus_kg_ha: Number(soilTest.phosphorus_kg_ha),
        potassium_kg_ha: Number(soilTest.potassium_kg_ha),
        soil_ph: Number(soilTest.soil_ph),
        soil_moisture_pct:
          soilTest.soil_moisture_pct === null ? null : Number(soilTest.soil_moisture_pct),
        soil_type: soilTest.soil_type,
        n_method: soilTest.n_method,
        p_method: soilTest.p_method,
        k_method: soilTest.k_method,
        season: soilTest.season,
        growth_stage: soilTest.growth_stage,
        land_area: Number(soilTest.land_area),
        area_unit: soilTest.area_unit,
        region,
      },
      crop: soilTest.crops,
      cropRequirement: reqRes.data ?? null,
      referenceBands: refRes.data ?? [],
      fertilizers: fertRes.data ?? [],
    });

    // Replace existing recommendation for this soil_test_id
    await serviceClient.from('recommendations').delete().eq('soil_test_id', soilTest.id);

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
      return errorResponse('Failed to persist recalculated recommendation.', 500, recError?.message);
    }

    let savedItems: unknown[] = [];
    if (engineResult.items.length > 0) {
      const { data: insertedItems } = await serviceClient
        .from('recommendation_items')
        .insert(
          engineResult.items.map((item) => ({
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
          })),
        )
        .select('*');
      savedItems = insertedItems ?? [];
    }

    return jsonResponse({
      recommendation: {
        ...recommendation,
        items: savedItems,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return errorResponse(message, 500);
  }
});
