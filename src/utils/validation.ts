export interface SoilFormValues {
  farm_id: string;
  crop_id: string;
  nitrogen_kg_ha: string;
  phosphorus_kg_ha: string;
  potassium_kg_ha: string;
  soil_ph: string;
  soil_moisture_pct: string;
  soil_type: string;
  n_method: string;
  p_method: string;
  k_method: string;
  season: string;
  growth_stage: string;
  land_area: string;
  area_unit: string;
  lab_report_id?: string | null;
}

export interface ValidationErrors {
  [field: string]: string;
}

export function validateSoilForm(values: SoilFormValues): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!values.farm_id) errors.farm_id = 'Please select a farm.';
  if (!values.crop_id) errors.crop_id = 'Please select a crop.';

  const n = Number(values.nitrogen_kg_ha);
  if (values.nitrogen_kg_ha.trim() === '' || !Number.isFinite(n) || n < 0 || n > 2500) {
    errors.nitrogen_kg_ha = 'Nitrogen (N) must be between 0 and 2500 kg/ha.';
  }

  const p = Number(values.phosphorus_kg_ha);
  if (values.phosphorus_kg_ha.trim() === '' || !Number.isFinite(p) || p < 0 || p > 1000) {
    errors.phosphorus_kg_ha = 'Phosphorus (P) must be between 0 and 1000 kg/ha.';
  }

  const k = Number(values.potassium_kg_ha);
  if (values.potassium_kg_ha.trim() === '' || !Number.isFinite(k) || k < 0 || k > 3000) {
    errors.potassium_kg_ha = 'Potassium (K) must be between 0 and 3000 kg/ha.';
  }

  const ph = Number(values.soil_ph);
  if (values.soil_ph.trim() === '' || !Number.isFinite(ph) || ph < 3.0 || ph > 10.5) {
    errors.soil_ph = 'Soil pH must be between 3.0 and 10.5.';
  }

  if (values.soil_moisture_pct.trim() !== '') {
    const m = Number(values.soil_moisture_pct);
    if (!Number.isFinite(m) || m < 0 || m > 100) {
      errors.soil_moisture_pct = 'Soil moisture must be between 0% and 100%.';
    }
  }

  const area = Number(values.land_area);
  if (values.land_area.trim() === '' || !Number.isFinite(area) || area <= 0 || area > 10000) {
    errors.land_area = 'Land area must be greater than 0 and up to 10,000.';
  }

  if (!values.soil_type) errors.soil_type = 'Please select soil type.';
  if (!values.season) errors.season = 'Please select farming season.';
  if (!values.growth_stage) errors.growth_stage = 'Please select growth stage.';

  return errors;
}

export const ALLOWED_UPLOAD_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateUploadFile(file: File): string | null {
  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(file.type as (typeof ALLOWED_UPLOAD_MIME_TYPES)[number])) {
    return 'Unsupported file type. Upload PDF, JPG, PNG, or WEBP only.';
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    return 'File size must be greater than 0 bytes and at most 5 MB.';
  }
  return null;
}
