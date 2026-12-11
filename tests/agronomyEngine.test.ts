import { describe, expect, it } from 'vitest';
import { generateFertilizerRecommendation } from '../supabase/functions/_shared/agronomyEngine';
import { validateSoilAnalysisPayload } from '../supabase/functions/_shared/validation';
import {
  CROP_REQUIREMENTS_FALLBACK,
  CROPS_CATALOG_FALLBACK,
  FERTILIZERS_CATALOG_FALLBACK,
  REFERENCE_BANDS_FALLBACK,
} from '../src/data/referenceCatalog';

function getCrop(slug: string) {
  const c = CROPS_CATALOG_FALLBACK.find((item) => item.slug === slug);
  if (!c) throw new Error(`Missing test crop ${slug}`);
  return c;
}

describe('Server-Side Agronomy Recommendation Engine', () => {
  it('identifies N & P deficiencies and omits unnecessary MOP when K is high for Vidarbha Cotton', () => {
    const cotton = getCrop('cotton');
    const req = CROP_REQUIREMENTS_FALLBACK.find(
      (r) => r.crop_id === cotton.id && r.season === 'kharif' && r.growth_stage === 'basal',
    )!;

    const result = generateFertilizerRecommendation({
      input: {
        nitrogen_kg_ha: 185,
        phosphorus_kg_ha: 7.5,
        potassium_kg_ha: 345,
        soil_ph: 7.9,
        soil_moisture_pct: 28,
        soil_type: 'black_cotton',
        n_method: 'alkaline_kmno4',
        p_method: 'olsen',
        k_method: 'ammonium_acetate',
        season: 'kharif',
        growth_stage: 'basal',
        land_area: 3,
        area_unit: 'hectare',
        region: 'Maharashtra',
      },
      crop: cotton,
      cropRequirement: req,
      referenceBands: REFERENCE_BANDS_FALLBACK,
      fertilizers: FERTILIZERS_CATALOG_FALLBACK,
    });

    expect(result.status).toBe('complete');
    expect(result.n_status).toBe('red');
    expect(result.p_status).toBe('red');
    expect(result.k_status).toBe('yellow');
    expect(result.deficiencies).toEqual(['Nitrogen (N)', 'Phosphorus (P)']);
    expect(result.items.some((i) => i.fertilizer_name.includes('MOP'))).toBe(false);
    expect(result.soil_snapshot_note).toContain('Partial Chemical Snapshot');
  });

  it('refuses to fabricate quantities when extraction method lacks verified reference data (Mehlich-3)', () => {
    const wheat = getCrop('wheat');

    const result = generateFertilizerRecommendation({
      input: {
        nitrogen_kg_ha: 220,
        phosphorus_kg_ha: 18,
        potassium_kg_ha: 190,
        soil_ph: 7.0,
        soil_moisture_pct: 30,
        soil_type: 'medium_black',
        n_method: 'alkaline_kmno4',
        p_method: 'mehlich_3',
        k_method: 'ammonium_acetate',
        season: 'rabi',
        growth_stage: 'basal',
        land_area: 2,
        area_unit: 'acre',
        region: 'Maharashtra',
      },
      crop: wheat,
      cropRequirement: null,
      referenceBands: REFERENCE_BANDS_FALLBACK,
      fertilizers: FERTILIZERS_CATALOG_FALLBACK,
    });

    expect(result.status).toBe('insufficient_data');
    expect(result.summary_en).toContain(
      'Insufficient verified data for a precise fertilizer recommendation.',
    );
    expect(result.items).toHaveLength(0);
  });

  it('flags acidic soil pH (< 5.5) with Bray-1 Rice and avoids Ammonium Sulphate', () => {
    const rice = getCrop('rice');
    const req = CROP_REQUIREMENTS_FALLBACK.find(
      (r) =>
        r.crop_id === rice.id &&
        r.season === 'kharif' &&
        r.growth_stage === 'basal' &&
        r.p_method === 'bray_1',
    )!;

    const result = generateFertilizerRecommendation({
      input: {
        nitrogen_kg_ha: 210,
        phosphorus_kg_ha: 11,
        potassium_kg_ha: 105,
        soil_ph: 5.2,
        soil_moisture_pct: 45,
        soil_type: 'red_lateritic',
        n_method: 'alkaline_kmno4',
        p_method: 'bray_1',
        k_method: 'ammonium_acetate',
        season: 'kharif',
        growth_stage: 'basal',
        land_area: 2,
        area_unit: 'acre',
        region: 'Maharashtra',
      },
      crop: rice,
      cropRequirement: req,
      referenceBands: REFERENCE_BANDS_FALLBACK,
      fertilizers: FERTILIZERS_CATALOG_FALLBACK,
    });

    expect(result.status).toBe('complete');
    expect(result.ph_status).toBe('red');
    expect(result.ph_interpretation).toBe('strongly_acidic');
    expect(result.items.some((i) => i.fertilizer_name.includes('Ammonium Sulphate'))).toBe(false);
    expect(result.precautions.some((p) => p.toLowerCase().includes('lime'))).toBe(true);
  });

  it('detects excess Nitrogen (> 750 kg/ha) and skips Urea application', () => {
    const onion = getCrop('onion');
    const req = CROP_REQUIREMENTS_FALLBACK.find(
      (r) => r.crop_id === onion.id && r.season === 'rabi' && r.growth_stage === 'basal',
    )!;

    const result = generateFertilizerRecommendation({
      input: {
        nitrogen_kg_ha: 820,
        phosphorus_kg_ha: 18,
        potassium_kg_ha: 110,
        soil_ph: 7.4,
        soil_moisture_pct: 28,
        soil_type: 'loamy',
        n_method: 'alkaline_kmno4',
        p_method: 'olsen',
        k_method: 'ammonium_acetate',
        season: 'rabi',
        growth_stage: 'basal',
        land_area: 2,
        area_unit: 'acre',
        region: 'Maharashtra',
      },
      crop: onion,
      cropRequirement: req,
      referenceBands: REFERENCE_BANDS_FALLBACK,
      fertilizers: FERTILIZERS_CATALOG_FALLBACK,
    });

    expect(result.n_rating).toBe('excess');
    expect(result.n_status).toBe('red');
    expect(result.excesses).toContain('Nitrogen (N)');
    expect(result.items.some((i) => i.fertilizer_name.includes('Urea'))).toBe(false);
  });

  it('validates server request payload bounds strictly', () => {
    const invalid = validateSoilAnalysisPayload({
      farm_id: 'not-a-uuid',
      crop_id: '00000000-0000-4000-8000-000000000101',
      nitrogen_kg_ha: -5,
      phosphorus_kg_ha: 20,
      potassium_kg_ha: 180,
      soil_ph: 14,
      soil_type: 'black_cotton',
      season: 'kharif',
      growth_stage: 'basal',
      land_area: 2,
      area_unit: 'acre',
    });

    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(3);
  });
});
