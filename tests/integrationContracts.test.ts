import { describe, expect, it } from 'vitest';
import { extractFunctionError } from '../src/services/apiService';
import {
  CROP_REQUIREMENTS_FALLBACK,
  CROPS_CATALOG_FALLBACK,
  FERTILIZERS_CATALOG_FALLBACK,
  REFERENCE_BANDS_FALLBACK,
} from '../src/data/referenceCatalog';
import { generateFertilizerRecommendation } from '../supabase/functions/_shared/agronomyEngine';

describe('Frontend <-> Backend Integration Contracts', () => {
  it('extracts detailed Edge Function 422/403 JSON errors from Response context', async () => {
    const httpError = {
      message: 'Edge Function returned a non-2xx status code',
      context: new Response(
        JSON.stringify({
          error: 'Validation failed.',
          details: ['Soil pH must be between 3.0 and 10.5.'],
        }),
        { status: 422, headers: { 'Content-Type': 'application/json' } },
      ),
    };

    const parsed = await extractFunctionError(httpError, null, 'Fallback');
    expect(parsed).toBe('Validation failed. Soil pH must be between 3.0 and 10.5.');
  });

  it('handles stringified Postgres numeric columns identically to JS numbers in agronomyEngine', () => {
    const wheat = CROPS_CATALOG_FALLBACK.find((c) => c.slug === 'wheat')!;
    const req = CROP_REQUIREMENTS_FALLBACK.find(
      (r) => r.crop_id === wheat.id && r.season === 'rabi' && r.growth_stage === 'basal',
    )!;

    const result = generateFertilizerRecommendation({
      input: {
        nitrogen_kg_ha: 250,
        phosphorus_kg_ha: 9,
        potassium_kg_ha: 200,
        soil_ph: 7.0,
        soil_moisture_pct: 30,
        soil_type: 'medium_black',
        n_method: 'alkaline_kmno4',
        p_method: 'olsen',
        k_method: 'ammonium_acetate',
        season: 'rabi',
        growth_stage: 'basal',
        land_area: 2,
        area_unit: 'acre',
        region: 'Maharashtra',
      },
      crop: {
        ...wheat,
        optimal_ph_min: '6.0' as unknown as number,
        optimal_ph_max: '7.8' as unknown as number,
      },
      cropRequirement: {
        ...req,
        target_n_kg_ha: '120' as unknown as number,
        target_p_kg_ha: '60' as unknown as number,
        target_k_kg_ha: '40' as unknown as number,
        stage_n_share_pct: '50' as unknown as number,
        stage_p_share_pct: '100' as unknown as number,
        stage_k_share_pct: '100' as unknown as number,
      },
      referenceBands: REFERENCE_BANDS_FALLBACK.map((b) => ({
        ...b,
        low_threshold: String(b.low_threshold) as unknown as number,
        medium_high_threshold: String(b.medium_high_threshold) as unknown as number,
        excess_threshold: b.excess_threshold ? (String(b.excess_threshold) as unknown as number) : null,
      })),
      fertilizers: FERTILIZERS_CATALOG_FALLBACK,
    });

    expect(result.status).toBe('complete');
    expect(result.n_rating).toBe('low');
    expect(result.p_rating).toBe('low');
    expect(result.k_rating).toBe('medium');
    expect(result.ph_status).toBe('green');
    expect(result.reference_metadata.stage_baseline_kg_ha).toEqual({ n: 69, p: 69, k: 40 });
  });

  it('keeps Crop Nutrient Requirement IDs aligned with the seeded crop catalog', () => {
    const cropIds = new Set(CROPS_CATALOG_FALLBACK.map((c) => c.id));

    for (const req of CROP_REQUIREMENTS_FALLBACK) {
      expect(cropIds.has(req.crop_id)).toBe(true);
    }
  });
});
