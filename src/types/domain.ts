export type Language = 'en' | 'mr' | 'hi';
export type UserRole = 'farmer' | 'admin';

export type SoilType =
  | 'black_cotton'
  | 'medium_black'
  | 'red_lateritic'
  | 'alluvial'
  | 'loamy'
  | 'sandy_loam'
  | 'clay_loam'
  | 'saline_alkaline';

export type IrrigationType =
  | 'rainfed'
  | 'drip'
  | 'sprinkler'
  | 'canal'
  | 'borewell'
  | 'flood';

export type Season = 'kharif' | 'rabi' | 'zaid';
export type GrowthStage = 'basal' | 'vegetative' | 'flowering' | 'fruiting_pod' | 'maturity';
export type AreaUnit = 'acre' | 'hectare';
export type IndicatorColor = 'green' | 'yellow' | 'red' | 'unverified';
export type NutrientRating = 'low' | 'medium' | 'high' | 'excess' | 'unverified';

export type NitrogenMethod = 'alkaline_kmno4' | 'organic_carbon_proxy' | 'unknown';
export type PhosphorusMethod = 'olsen' | 'bray_1' | 'mehlich_3' | 'unknown';
export type PotassiumMethod = 'ammonium_acetate' | 'mehlich_3' | 'unknown';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  village: string;
  district: string;
  state: string;
  role: UserRole;
  preferred_language: Language;
  created_at: string;
  updated_at?: string;
}

export interface Farm {
  id: string;
  farmer_id: string;
  farm_name: string;
  village: string;
  district: string;
  state: string;
  land_area: number;
  area_unit: AreaUnit;
  soil_type: SoilType;
  irrigation_type: IrrigationType | null;
  created_at: string;
}

export interface Crop {
  id: string;
  slug: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  category: 'cereal' | 'pulse' | 'oilseed' | 'cash_crop' | 'vegetable' | 'horticulture';
  supported_seasons: Season[];
  growth_stages: GrowthStage[];
  suitable_soil_types: SoilType[];
  optimal_ph_min: number;
  optimal_ph_max: number;
  description_en: string;
  description_mr: string;
  description_hi: string;
  is_active: boolean;
}

export interface CropNutrientRequirement {
  id: string;
  crop_id: string;
  season: Season;
  growth_stage: GrowthStage;
  region: string;
  n_method: string;
  p_method: string;
  k_method: string;
  target_n_kg_ha: number;
  target_p_kg_ha: number;
  target_k_kg_ha: number;
  stage_n_share_pct: number;
  stage_p_share_pct: number;
  stage_k_share_pct: number;
  reference_source: string;
  verified: boolean;
  notes: string;
}

export interface FertilizerReferenceBand {
  id: string;
  parameter_name: 'nitrogen' | 'phosphorus' | 'potassium' | 'ph';
  testing_method: string;
  unit: string;
  region: string;
  soil_type: string;
  low_threshold: number | null;
  medium_high_threshold: number | null;
  excess_threshold: number | null;
  optimal_min: number | null;
  optimal_max: number | null;
  reference_source: string;
  verified: boolean;
  notes: string;
}

export interface Fertilizer {
  id: string;
  slug: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  category: 'nitrogenous' | 'phosphatic' | 'potassic' | 'complex_npk' | 'organic' | 'soil_amendment';
  n_percent: number;
  p_percent: number;
  k_percent: number;
  secondary_nutrients: string;
  is_organic: boolean;
  ph_effect: 'acidifying' | 'alkaline' | 'neutral' | 'buffering';
  suitable_crops: string[];
  application_considerations: string;
  advantages: string;
  limitations: string;
  precautions: string;
  organic_alternative_slug: string | null;
  is_active: boolean;
}

export interface SoilTest {
  id: string;
  farmer_id: string;
  farm_id: string;
  crop_id: string;
  nitrogen_kg_ha: number;
  phosphorus_kg_ha: number;
  potassium_kg_ha: number;
  soil_ph: number;
  soil_moisture_pct: number | null;
  soil_type: SoilType;
  n_method: NitrogenMethod;
  p_method: PhosphorusMethod;
  k_method: PotassiumMethod;
  season: Season;
  growth_stage: GrowthStage;
  land_area: number;
  area_unit: AreaUnit;
  lab_report_id: string | null;
  tested_at: string;
  created_at: string;
  farms?: Farm;
  crops?: Crop;
}

export interface RecommendationItem {
  id: string;
  recommendation_id: string;
  fertilizer_id: string | null;
  fertilizer_name: string;
  nutrient_focus: string;
  is_organic: boolean;
  priority: number;
  application_timing: string;
  guidance_note: string;
  reason_en: string;
  reason_mr: string;
  reason_hi: string;
  precaution_en: string;
  precaution_mr: string;
  precaution_hi: string;
}

export interface Recommendation {
  id: string;
  report_code: string;
  soil_test_id: string;
  farmer_id: string;
  status: 'complete' | 'insufficient_data';
  n_status: IndicatorColor;
  p_status: IndicatorColor;
  k_status: IndicatorColor;
  ph_status: IndicatorColor;
  n_rating: NutrientRating;
  p_rating: NutrientRating;
  k_rating: NutrientRating;
  ph_interpretation: string;
  deficiencies: string[];
  excesses: string[];
  soil_snapshot_note: string;
  summary_en: string;
  summary_mr: string;
  summary_hi: string;
  organic_alternatives: string[];
  precautions: string[];
  soil_improvement_tips: string[];
  reference_metadata: {
    n_method?: string;
    p_method?: string;
    k_method?: string;
    reference_sources?: string[];
    area_hectares?: number;
    method_warnings?: string[];
    stage_baseline_kg_ha?: { n: number; p: number; k: number };
  };
  disclaimer: string;
  created_at: string;
  items?: RecommendationItem[];
  recommendation_items?: RecommendationItem[];
  soil_tests?: SoilTest;
}

export interface UploadedReport {
  id: string;
  farmer_id: string;
  farm_id: string | null;
  file_name: string;
  file_path: string;
  mime_type: string;
  file_size_bytes: number;
  lab_name: string | null;
  notes: string | null;
  ocr_status: 'manual_entry_required';
  uploaded_at: string;
}

export interface ActivityLog {
  id: string;
  actor_id: string | null;
  actor_role: 'farmer' | 'admin' | 'system';
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}
