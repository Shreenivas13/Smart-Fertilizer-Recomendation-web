export const ALLOWED_SOIL_TYPES = [
  'black_cotton',
  'medium_black',
  'red_lateritic',
  'alluvial',
  'loamy',
  'sandy_loam',
  'clay_loam',
  'saline_alkaline',
] as const;

export const ALLOWED_SEASONS = ['kharif', 'rabi', 'zaid'] as const;
export const ALLOWED_GROWTH_STAGES = [
  'basal',
  'vegetative',
  'flowering',
  'fruiting_pod',
  'maturity',
] as const;
export const ALLOWED_AREA_UNITS = ['acre', 'hectare'] as const;
export const ALLOWED_N_METHODS = ['alkaline_kmno4', 'organic_carbon_proxy', 'unknown'] as const;
export const ALLOWED_P_METHODS = ['olsen', 'bray_1', 'mehlich_3', 'unknown'] as const;
export const ALLOWED_K_METHODS = ['ammonium_acetate', 'mehlich_3', 'unknown'] as const;

export interface SoilAnalysisPayload {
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

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function validateSoilAnalysisPayload(raw: unknown): {
  valid: boolean;
  errors: string[];
  data?: SoilAnalysisPayload;
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Request payload must be a JSON object.'] };
  }

  const input = raw as Record<string, unknown>;

  if (!isUuid(input.farm_id)) errors.push('Invalid farm_id UUID.');
  if (!isUuid(input.crop_id)) errors.push('Invalid crop_id UUID.');

  const n = Number(input.nitrogen_kg_ha);
  const p = Number(input.phosphorus_kg_ha);
  const k = Number(input.potassium_kg_ha);
  const ph = Number(input.soil_ph);
  const area = Number(input.land_area);
  const moisture =
    input.soil_moisture_pct === null || input.soil_moisture_pct === undefined || input.soil_moisture_pct === ''
      ? null
      : Number(input.soil_moisture_pct);

  if (!Number.isFinite(n) || n < 0 || n > 2500) {
    errors.push('Nitrogen (N) must be between 0 and 2500 kg/ha.');
  }
  if (!Number.isFinite(p) || p < 0 || p > 1000) {
    errors.push('Phosphorus (P) must be between 0 and 1000 kg/ha.');
  }
  if (!Number.isFinite(k) || k < 0 || k > 3000) {
    errors.push('Potassium (K) must be between 0 and 3000 kg/ha.');
  }
  if (!Number.isFinite(ph) || ph < 3.0 || ph > 10.5) {
    errors.push('Soil pH must be between 3.0 and 10.5.');
  }
  if (moisture !== null && (!Number.isFinite(moisture) || moisture < 0 || moisture > 100)) {
    errors.push('Soil moisture must be between 0% and 100%.');
  }
  if (!Number.isFinite(area) || area <= 0 || area > 10000) {
    errors.push('Land area must be greater than 0 and up to 10,000.');
  }

  const soilType = String(input.soil_type || '').trim();
  if (!ALLOWED_SOIL_TYPES.includes(soilType as (typeof ALLOWED_SOIL_TYPES)[number])) {
    errors.push('Unsupported soil_type value.');
  }

  const season = String(input.season || '').trim();
  if (!ALLOWED_SEASONS.includes(season as (typeof ALLOWED_SEASONS)[number])) {
    errors.push('Season must be kharif, rabi, or zaid.');
  }

  const stage = String(input.growth_stage || '').trim();
  if (!ALLOWED_GROWTH_STAGES.includes(stage as (typeof ALLOWED_GROWTH_STAGES)[number])) {
    errors.push('Invalid crop growth_stage.');
  }

  const areaUnit = String(input.area_unit || 'acre').trim();
  if (!ALLOWED_AREA_UNITS.includes(areaUnit as (typeof ALLOWED_AREA_UNITS)[number])) {
    errors.push('area_unit must be acre or hectare.');
  }

  const nMethod = String(input.n_method || 'alkaline_kmno4').trim();
  const pMethod = String(input.p_method || 'olsen').trim();
  const kMethod = String(input.k_method || 'ammonium_acetate').trim();

  if (!ALLOWED_N_METHODS.includes(nMethod as (typeof ALLOWED_N_METHODS)[number])) {
    errors.push('Unsupported Nitrogen testing method.');
  }
  if (!ALLOWED_P_METHODS.includes(pMethod as (typeof ALLOWED_P_METHODS)[number])) {
    errors.push('Unsupported Phosphorus testing method.');
  }
  if (!ALLOWED_K_METHODS.includes(kMethod as (typeof ALLOWED_K_METHODS)[number])) {
    errors.push('Unsupported Potassium testing method.');
  }

  if (input.lab_report_id && !isUuid(input.lab_report_id)) {
    errors.push('Invalid lab_report_id UUID.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    data: {
      farm_id: String(input.farm_id).trim(),
      crop_id: String(input.crop_id).trim(),
      nitrogen_kg_ha: Math.round(n * 100) / 100,
      phosphorus_kg_ha: Math.round(p * 100) / 100,
      potassium_kg_ha: Math.round(k * 100) / 100,
      soil_ph: Math.round(ph * 100) / 100,
      soil_moisture_pct: moisture === null ? null : Math.round(moisture * 100) / 100,
      soil_type: soilType,
      n_method: nMethod,
      p_method: pMethod,
      k_method: kMethod,
      season,
      growth_stage: stage,
      land_area: Math.round(area * 100) / 100,
      area_unit: areaUnit,
      lab_report_id: input.lab_report_id ? String(input.lab_report_id).trim() : null,
      region: typeof input.region === 'string' && input.region.trim() ? input.region.trim() : 'Maharashtra',
    },
  };
}
