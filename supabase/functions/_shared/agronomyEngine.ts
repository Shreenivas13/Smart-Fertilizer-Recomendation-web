// ============================================================================
// Core Server-Side Smart Fertilizer Recommendation Engine
// Scientific Principles:
//   1. Evaluates N, P, K ONLY against matching verified extraction methods.
//   2. Returns "Insufficient verified data for a precise fertilizer recommendation."
//      when verified crop/method reference records are missing.
//   3. Never labels soil "healthy" or "unhealthy" based on NPK alone.
//   4. Distinguishes soil-test interpretation, fertilizer suggestions, and
//      actual field application rates.
// ============================================================================

export type IndicatorColor = 'green' | 'yellow' | 'red' | 'unverified';
export type NutrientRating = 'low' | 'medium' | 'high' | 'excess' | 'unverified';

export interface ReferenceBand {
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

export interface CropRecord {
  id: string;
  slug: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  category: string;
  supported_seasons: string[];
  suitable_soil_types: string[];
  optimal_ph_min: number;
  optimal_ph_max: number;
}

export interface CropRequirementRecord {
  crop_id: string;
  season: string;
  growth_stage: string;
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

export interface FertilizerRecord {
  id: string;
  slug: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  category: string;
  n_percent: number;
  p_percent: number;
  k_percent: number;
  secondary_nutrients: string;
  is_organic: boolean;
  ph_effect: string;
  suitable_crops: string[];
  application_considerations: string;
  precautions: string;
  organic_alternative_slug?: string | null;
}

export interface EngineInput {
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
  region: string;
}

export interface GeneratedRecommendationItem {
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

export interface EngineOutput {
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
  items: GeneratedRecommendationItem[];
  organic_alternatives: string[];
  precautions: string[];
  soil_improvement_tips: string[];
  reference_metadata: {
    n_method: string;
    p_method: string;
    k_method: string;
    reference_sources: string[];
    area_hectares: number;
    method_warnings: string[];
    stage_baseline_kg_ha?: { n: number; p: number; k: number };
  };
  disclaimer: string;
}

const INSUFFICIENT_DATA_MSG =
  'Insufficient verified data for a precise fertilizer recommendation.';

const STANDARD_DISCLAIMER =
  'Advisory Disclaimer: Soil-test interpretation and fertilizer suggestions are decision-support outputs derived from configured ICAR / Soil Health Card / State Agricultural University reference data. Actual field application rates must be verified with local Krishi Vigyan Kendra (KVK) / agricultural university guidelines, cultivar maturity, moisture/irrigation regime, and certified Soil Health Card reports.';

const SNAPSHOT_NOTE =
  'Partial Chemical Snapshot (N, P, K & Soil pH only): Do not label this soil sample as broadly "healthy" or "unhealthy" from N-P-K values alone. Soil Organic Carbon, Electrical Conductivity (salinity), secondary/micronutrients (S, Zn, Fe, B), soil structure, and microbial activity also determine overall soil health.';

function selectReferenceBand(
  bands: ReferenceBand[],
  parameter: ReferenceBand['parameter_name'],
  method: string,
  region: string,
  soilType: string,
): ReferenceBand | undefined {
  return (
    bands.find(
      (b) =>
        b.verified &&
        b.parameter_name === parameter &&
        b.testing_method === method &&
        b.region === region &&
        b.soil_type === soilType,
    ) ||
    bands.find(
      (b) =>
        b.verified &&
        b.parameter_name === parameter &&
        b.testing_method === method &&
        b.region === region &&
        b.soil_type === 'all',
    ) ||
    bands.find(
      (b) =>
        b.verified &&
        b.parameter_name === parameter &&
        b.testing_method === method &&
        b.soil_type === 'all',
    )
  );
}

function classifyNutrient(
  value: number,
  band: ReferenceBand | undefined,
): { rating: NutrientRating; color: IndicatorColor } {
  if (!band || band.low_threshold === null || band.medium_high_threshold === null) {
    return { rating: 'unverified', color: 'unverified' };
  }
  const lowThreshold = Number(band.low_threshold);
  const mediumHighThreshold = Number(band.medium_high_threshold);
  const excessThreshold =
    band.excess_threshold !== null && band.excess_threshold !== undefined
      ? Number(band.excess_threshold)
      : null;

  if (value < lowThreshold) {
    return { rating: 'low', color: 'red' };
  }
  if (value <= mediumHighThreshold) {
    return { rating: 'medium', color: 'green' };
  }
  if (excessThreshold !== null && value > excessThreshold) {
    return { rating: 'excess', color: 'red' };
  }
  return { rating: 'high', color: 'yellow' };
}

function interpretPh(
  ph: number,
  crop: CropRecord,
  band: ReferenceBand | undefined,
): { interpretation: string; color: IndicatorColor; needsLiming: boolean; isAlkaline: boolean } {
  if (!band) {
    return {
      interpretation: 'unverified_ph_reference',
      color: 'unverified',
      needsLiming: false,
      isAlkaline: false,
    };
  }
  const cropMinPh = Number(crop.optimal_ph_min);
  const cropMaxPh = Number(crop.optimal_ph_max);

  if (ph < 5.5) {
    return {
      interpretation: 'strongly_acidic',
      color: 'red',
      needsLiming: true,
      isAlkaline: false,
    };
  }
  if (ph < Math.max(6.0, cropMinPh)) {
    return {
      interpretation: 'slightly_acidic',
      color: 'yellow',
      needsLiming: ph < 5.8,
      isAlkaline: false,
    };
  }
  if (ph > 8.5) {
    return {
      interpretation: 'strongly_alkaline',
      color: 'red',
      needsLiming: false,
      isAlkaline: true,
    };
  }
  if (ph > Math.min(8.5, cropMaxPh)) {
    return {
      interpretation: 'slightly_alkaline',
      color: 'yellow',
      needsLiming: false,
      isAlkaline: true,
    };
  }
  return {
    interpretation: 'neutral_optimal',
    color: 'green',
    needsLiming: false,
    isAlkaline: false,
  };
}

function shcAdjustmentFactor(rating: NutrientRating): number {
  // General Soil Health Card qualitative adjustment multipliers:
  // Low soil reserve -> 1.15x of baseline stage demand (within safe agronomic bounds)
  // Medium soil reserve -> 1.0x maintenance baseline
  // High soil reserve -> 0.5x maintenance (or skip non-essential buildup)
  // Excess -> 0x (do not add chemical nutrient)
  switch (rating) {
    case 'low':
      return 1.15;
    case 'medium':
      return 1.0;
    case 'high':
      return 0.5;
    case 'excess':
      return 0;
    default:
      return 0;
  }
}

export function generateFertilizerRecommendation(params: {
  input: EngineInput;
  crop: CropRecord;
  cropRequirement: CropRequirementRecord | null;
  referenceBands: ReferenceBand[];
  fertilizers: FertilizerRecord[];
}): EngineOutput {
  const { input, crop, cropRequirement, referenceBands, fertilizers } = params;
  const areaHectares =
    input.area_unit === 'acre'
      ? Math.round(input.land_area * 0.404686 * 100) / 100
      : input.land_area;

  const nBand = selectReferenceBand(
    referenceBands,
    'nitrogen',
    input.n_method,
    input.region,
    input.soil_type,
  );
  const pBand = selectReferenceBand(
    referenceBands,
    'phosphorus',
    input.p_method,
    input.region,
    input.soil_type,
  );
  const kBand = selectReferenceBand(
    referenceBands,
    'potassium',
    input.k_method,
    input.region,
    input.soil_type,
  );
  const phBand = selectReferenceBand(
    referenceBands,
    'ph',
    'soil_water_1_2_5',
    input.region,
    input.soil_type,
  );

  const nClass = classifyNutrient(input.nitrogen_kg_ha, nBand);
  const pClass = classifyNutrient(input.phosphorus_kg_ha, pBand);
  const kClass = classifyNutrient(input.potassium_kg_ha, kBand);
  const phInfo = interpretPh(input.soil_ph, crop, phBand);

  const methodWarnings: string[] = [];
  if (input.p_method === 'olsen' && input.soil_ph < 5.5) {
    methodWarnings.push(
      'Olsen P extraction is calibrated primarily for neutral-to-alkaline soils (pH >= 6.5); strongly acidic soils (pH < 5.5) are better evaluated via Bray-1.',
    );
  }
  if (input.p_method === 'bray_1' && input.soil_ph > 7.5) {
    methodWarnings.push(
      'Bray-1 P extraction can underestimate/misread calcareous alkaline soils (pH > 7.5); Olsen NaHCO3 method is standard for alkaline Maharashtra soils.',
    );
  }
  if (!crop.supported_seasons.includes(input.season)) {
    methodWarnings.push(
      `${crop.name_en} is not typically grown in ${input.season.toUpperCase()} season in the configured regional catalog.`,
    );
  }

  const missingVerification =
    !nBand ||
    !pBand ||
    !kBand ||
    !phBand ||
    !cropRequirement ||
    !cropRequirement.verified;

  const deficiencies: string[] = [];
  const excesses: string[] = [];
  if (nClass.rating === 'low') deficiencies.push('Nitrogen (N)');
  if (pClass.rating === 'low') deficiencies.push('Phosphorus (P)');
  if (kClass.rating === 'low') deficiencies.push('Potassium (K)');
  if (nClass.rating === 'excess') excesses.push('Nitrogen (N)');
  if (pClass.rating === 'excess') excesses.push('Phosphorus (P)');
  if (kClass.rating === 'excess') excesses.push('Potassium (K)');

  const sources = Array.from(
    new Set(
      [
        nBand?.reference_source,
        pBand?.reference_source,
        kBand?.reference_source,
        phBand?.reference_source,
        cropRequirement?.reference_source,
      ].filter((s): s is string => Boolean(s)),
    ),
  );

  // STRICT SCIENTIFIC GUARDRAIL: Never fabricate precise recommendations when verified reference data is missing
  if (missingVerification) {
    const missingReasons: string[] = [];
    if (!nBand) missingReasons.push(`unverified Nitrogen testing method (${input.n_method})`);
    if (!pBand) missingReasons.push(`unverified Phosphorus testing method (${input.p_method})`);
    if (!kBand) missingReasons.push(`unverified Potassium testing method (${input.k_method})`);
    if (!cropRequirement || !cropRequirement.verified) {
      missingReasons.push(
        `no verified regional crop nutrient baseline for ${crop.name_en} (${input.season}, ${input.growth_stage}, ${input.p_method})`,
      );
    }

    const reasonDetails = missingReasons.join('; ');
    return {
      status: 'insufficient_data',
      n_status: nClass.color,
      p_status: pClass.color,
      k_status: kClass.color,
      ph_status: phInfo.color,
      n_rating: nClass.rating,
      p_rating: pClass.rating,
      k_rating: kClass.rating,
      ph_interpretation: phInfo.interpretation,
      deficiencies,
      excesses,
      soil_snapshot_note: SNAPSHOT_NOTE,
      summary_en: `${INSUFFICIENT_DATA_MSG} Reason: ${reasonDetails}. Do not compare laboratory values obtained using unverified or mismatched extraction methods against standard kg/ha thresholds.`,
      summary_mr: `अचूक खत शिफारशीसाठी पुरेसा प्रमाणित संदर्भ डेटा उपलब्ध नाही (${INSUFFICIENT_DATA_MSG}). कारण: ${reasonDetails}. वेगवेगळ्या प्रयोगशाळा चाचणी पद्धतींची थेट तुलना करू नये.`,
      summary_hi: `सटीक उर्वरक सिफारिश के लिए पर्याप्त सत्यापित संदर्भ डेटा उपलब्ध नहीं है (${INSUFFICIENT_DATA_MSG})। कारण: ${reasonDetails}। विभिन्न प्रयोगशाला परीक्षण विधियों की सीधे तुलना न करें।`,
      items: [],
      organic_alternatives: [
        'Well-decomposed Organic Compost / FYM and Vermicompost can be incorporated safely before sowing to support general soil organic matter while obtaining a verified KVK soil test.',
      ],
      precautions: [
        'Do not apply arbitrary chemical fertilizer quantities without matching the soil-testing extraction method to local KVK / agricultural university guidelines.',
        ...methodWarnings,
      ],
      soil_improvement_tips: [
        'Submit a representative composite soil sample to an accredited Soil Health Card / KVK laboratory using standard Alkaline KMnO4 (N), Olsen or Bray-1 (P), and NH4OAc (K) methods.',
        'Build Soil Organic Carbon through green manuring (dhaincha/sunnhemp) and crop residue recycling.',
      ],
      reference_metadata: {
        n_method: input.n_method,
        p_method: input.p_method,
        k_method: input.k_method,
        reference_sources: sources,
        area_hectares: areaHectares,
        method_warnings: methodWarnings,
      },
      disclaimer: STANDARD_DISCLAIMER,
    };
  }

  // Verified reference data available -> compute stage-adjusted agronomic guidance
  const isLegume = ['soybean', 'chickpea', 'pigeon-pea', 'groundnut'].includes(crop.slug);
  const isOilseedOrOnion = ['groundnut', 'soybean', 'onion'].includes(crop.slug);
  const stageN = Math.round(
    Number(cropRequirement.target_n_kg_ha) *
      (Number(cropRequirement.stage_n_share_pct) / 100) *
      shcAdjustmentFactor(nClass.rating),
  );
  const stageP = Math.round(
    Number(cropRequirement.target_p_kg_ha) *
      (Number(cropRequirement.stage_p_share_pct) / 100) *
      shcAdjustmentFactor(pClass.rating),
  );
  const stageK = Math.round(
    Number(cropRequirement.target_k_kg_ha) *
      (Number(cropRequirement.stage_k_share_pct) / 100) *
      shcAdjustmentFactor(kClass.rating),
  );

  const findFert = (slug: string) => fertilizers.find((f) => f.slug === slug);
  const items: GeneratedRecommendationItem[] = [];
  let priority = 1;

  // 1. Maturity stage rule
  if (input.growth_stage === 'maturity') {
    const compost = findFert('organic-compost');
    items.push({
      fertilizer_id: compost?.id ?? null,
      fertilizer_name: compost?.name_en ?? 'Post-Harvest Organic Compost / Residue Incorporation',
      nutrient_focus: 'Post-Harvest Soil Conditioning',
      is_organic: true,
      priority: priority++,
      application_timing: 'After harvest during next land preparation',
      guidance_note:
        'Skip active chemical N-P-K top-dressing at physiological maturity; prepare compost incorporation for the upcoming cycle.',
      reason_en: `${crop.name_en} is at the maturity stage, where late mineral fertilizers reduce nutrient efficiency and risk lodging or quality loss.`,
      reason_mr: `${crop.name_mr} पीक पक्वतेच्या अवस्थेत असल्यामुळे या टप्प्यावर रासायनिक खते देणे फायदेशीर नसते; काढणीनंतर सेंद्रिय खत वापरावे.`,
      reason_hi: `${crop.name_hi} फसल परिपक्वता चरण में है, इसलिए इस समय रासायनिक उर्वरक देना उपयोगी नहीं होता; कटाई के बाद जैविक खाद का उपयोग करें।`,
      precaution_en: 'Avoid late nitrogen application close to harvest.',
      precaution_mr: 'काढणीपूर्वी उशिरा नत्रयुक्त खत देणे टाळावे.',
      precaution_hi: 'कटाई के नजदीक देर से नाइट्रोजन उर्वरक देने से बचें।',
    });
  } else {
    // 2. Phosphorus & Starter Complex selection (especially at basal stage)
    if (stageP > 0 && (pClass.rating === 'low' || pClass.rating === 'medium')) {
      if (isOilseedOrOnion || isLegume || phInfo.isAlkaline) {
        const ssp = findFert('ssp');
        const approxProductKgHa = Math.round((stageP / 0.16) * 10) / 10;
        items.push({
          fertilizer_id: ssp?.id ?? null,
          fertilizer_name: ssp?.name_en ?? 'SSP - Single Super Phosphate (0-16-0)',
          nutrient_focus: 'Phosphorus (P2O5) + Sulfur + Calcium',
          is_organic: false,
          priority: priority++,
          application_timing: `At ${input.growth_stage} / root-zone placement`,
          guidance_note: `Reference stage nutrient target ~${stageP} kg P2O5/ha (indicative ~${approxProductKgHa} kg SSP/ha; confirm exact rate with local KVK).`,
          reason_en: `Soil Phosphorus (${input.phosphorus_kg_ha} kg/ha via ${input.p_method}) is ${pClass.rating.toUpperCase()}. SSP is prioritized for ${crop.name_en} because it supplies both P and essential Sulfur/Calcium without raising soil alkalinity.`,
          reason_mr: `मातीतील उपलब्ध स्फुरद (${input.phosphorus_kg_ha} kg/ha) पातळी ${pClass.rating === 'low' ? 'कमी' : 'मध्यम'} आहे. ${crop.name_mr} साठी एसएसपी उपयुक्त ठरते कारण त्यातून स्फुरदासोबत गंधक व कॅल्शियम मिळते.`,
          reason_hi: `मिट्टी में उपलब्ध फास्फोरस (${input.phosphorus_kg_ha} kg/ha) स्तर ${pClass.rating === 'low' ? 'कम' : 'मध्यम'} है। ${crop.name_hi} के लिए एसएसपी उपयुक्त है क्योंकि यह फास्फोरस के साथ गंधक और कैल्शियम भी देता है।`,
          precaution_en: ssp?.precautions ?? 'Incorporate into the root zone rather than surface broadcasting.',
          precaution_mr: 'एसएसपी जमिनीत मुळांच्या कक्षेत मिसळून द्यावे.',
          precaution_hi: 'एसएसपी को मिट्टी की सतह पर फैलाने के बजाय जड़ क्षेत्र में मिलाएं।',
        });
      } else if (stageK > 0 && kClass.rating === 'low') {
        const npk123216 = findFert('npk-12-32-16');
        items.push({
          fertilizer_id: npk123216?.id ?? null,
          fertilizer_name: npk123216?.name_en ?? 'NPK 12:32:16 Complex Fertilizer',
          nutrient_focus: 'Phosphorus + Starter Nitrogen + Potassium',
          is_organic: false,
          priority: priority++,
          application_timing: 'Basal placement 4-5 cm below seed furrow',
          guidance_note: `Reference stage nutrient target ~${stageP} kg P2O5/ha and ~${stageK} kg K2O/ha; verify exact NPK complex bag count with KVK.`,
          reason_en: `Both Phosphorus (${input.phosphorus_kg_ha} kg/ha) and Potassium (${input.potassium_kg_ha} kg/ha) show deficits for ${crop.name_en}; a high-P NPK complex covers basal establishment efficiently.`,
          reason_mr: `स्फुरद आणि पालाश दोन्ही कमी असल्यामुळे ${crop.name_mr} पिकाच्या सुरुवातीच्या वाढीसाठी एनपीके १२:३२:१६ उपयुक्त ठरते.`,
          reason_hi: `फास्फोरस और पोटाश दोनों कम होने पर ${crop.name_hi} की प्रारंभिक जड़ वृद्धि के लिए एनपीके 12:32:16 उपयोगी है।`,
          precaution_en: npk123216?.precautions ?? 'Avoid direct contact with germinating seeds.',
          precaution_mr: 'बियाण्याशी थेट संपर्क टाळावा; पेरणीखाली ५ सेमी अंतरावर द्यावे.',
          precaution_hi: 'बीजों के सीधे संपर्क से बचें; बुवाई से 4-5 सेमी नीचे दें।',
        });
      } else {
        const dap = findFert('dap');
        const approxProductKgHa = Math.round((stageP / 0.46) * 10) / 10;
        items.push({
          fertilizer_id: dap?.id ?? null,
          fertilizer_name: dap?.name_en ?? 'DAP - Di-Ammonium Phosphate (18-46-0)',
          nutrient_focus: 'Phosphorus (P2O5) + Starter Nitrogen',
          is_organic: false,
          priority: priority++,
          application_timing: 'Basal soil placement at sowing',
          guidance_note: `Reference stage nutrient target ~${stageP} kg P2O5/ha (indicative ~${approxProductKgHa} kg DAP/ha; verify locally).`,
          reason_en: `Phosphorus (${input.phosphorus_kg_ha} kg/ha via ${input.p_method}) is ${pClass.rating.toUpperCase()}. DAP supplies concentrated basal P plus starter N for root growth in ${crop.name_en}.`,
          reason_mr: `मातीतील स्फुरद (${input.phosphorus_kg_ha} kg/ha) ${pClass.rating === 'low' ? 'कमी' : 'मध्यम'} असल्याने मुळांच्या जोमदार वाढीसाठी पेरणीवेळी डीएपी उपयुक्त आहे.`,
          reason_hi: `मिट्टी में फास्फोरस (${input.phosphorus_kg_ha} kg/ha) ${pClass.rating === 'low' ? 'कम' : 'मध्यम'} होने के कारण बुवाई के समय जड़ विकास के लिए डीएपी उपयोगी है।`,
          precaution_en: dap?.precautions ?? 'Do not mix directly with seed; watch for sulfur deficiency in continuous DAP use.',
          precaution_mr: 'बियाण्यासोबत थेट मिसळू नये; गंधकाची कमतरता असल्यास एसएसपीचा विचार करावा.',
          precaution_hi: 'बीज के साथ सीधे न मिलाएं; गंधक की कमी होने पर एसएसपी पर विचार करें।',
        });
      }
    }

    // 3. Nitrogen selection
    if (stageN > 0 && (nClass.rating === 'low' || (nClass.rating === 'medium' && !isLegume))) {
      // Choose Ammonium Sulphate on alkaline soils / rice / onion when pH >= 6.5, otherwise Urea + Neem Cake
      const preferAS = (phInfo.isAlkaline || crop.slug === 'onion' || crop.slug === 'rice') && input.soil_ph >= 6.5;
      if (preferAS) {
        const asFert = findFert('ammonium-sulphate');
        const approxProductKgHa = Math.round((stageN / 0.205) * 10) / 10;
        items.push({
          fertilizer_id: asFert?.id ?? null,
          fertilizer_name: asFert?.name_en ?? 'Ammonium Sulphate (20.5% N + 24% S)',
          nutrient_focus: 'Nitrogen + Sulfur (Alkaline Soil Fit)',
          is_organic: false,
          priority: priority++,
          application_timing: `Split application at ${input.growth_stage} with soil moisture`,
          guidance_note: `Reference stage N guidance ~${stageN} kg N/ha (indicative ~${approxProductKgHa} kg Ammonium Sulphate/ha; adjust for starter N from DAP if applied).`,
          reason_en: `Available Nitrogen (${input.nitrogen_kg_ha} kg/ha) is ${nClass.rating.toUpperCase()} and soil pH is ${input.soil_ph}. Ammonium Sulphate reduces volatilization loss compared to surface urea in alkaline soils while supplying 24% Sulfur.`,
          reason_mr: `उपलब्ध नत्र (${input.nitrogen_kg_ha} kg/ha) ${nClass.rating === 'low' ? 'कमी' : 'मध्यम'} असून मातीचा सामू ${input.soil_ph} आहे. अल्कधर्मी जमिनीत अमोनियम सल्फेटमुळे नत्राचा ऱ्हास कमी होतो आणि गंधकही मिळते.`,
          reason_hi: `उपलब्ध नाइट्रोजन (${input.nitrogen_kg_ha} kg/ha) ${nClass.rating === 'low' ? 'कम' : 'मध्यम'} है और मिट्टी का pH ${input.soil_ph} है। क्षारीय मिट्टी में अमोनियम सल्फेट नाइट्रोजन हानि को कम करता है और गंधक भी देता है।`,
          precaution_en: asFert?.precautions ?? 'Avoid repeated acidifying application if soil pH drops below 6.0.',
          precaution_mr: 'मातीचा सामू ६.० पेक्षा कमी असल्यास वारंवार वापर टाळावा.',
          precaution_hi: 'यदि मिट्टी का pH 6.0 से कम हो तो इसका बार-बार उपयोग न करें।',
        });
      } else {
        const urea = findFert('urea');
        const approxProductKgHa = Math.round((stageN / 0.46) * 10) / 10;
        items.push({
          fertilizer_id: urea?.id ?? null,
          fertilizer_name: urea?.name_en ?? 'Urea (46% N) in Split Doses',
          nutrient_focus: 'Nitrogen (Leaf & Vegetative Vigour)',
          is_organic: false,
          priority: priority++,
          application_timing:
            input.growth_stage === 'basal'
              ? 'Starter split at sowing; remaining N at active vegetative stage'
              : `Top-dress in moist soil at ${input.growth_stage} stage`,
          guidance_note: `Reference stage N guidance ~${stageN} kg N/ha (indicative ~${approxProductKgHa} kg Urea/ha; subtract N already provided by DAP/complex).`,
          reason_en: `Available Nitrogen (${input.nitrogen_kg_ha} kg/ha via ${input.n_method}) is ${nClass.rating.toUpperCase()} for ${crop.name_en} at ${input.growth_stage} stage. Split Urea supports chlorophyll synthesis and vegetative biomass.`,
          reason_mr: `${crop.name_mr} पिकाच्या ${input.growth_stage} अवस्थेत उपलब्ध नत्र (${input.nitrogen_kg_ha} kg/ha) ${nClass.rating === 'low' ? 'कमी' : 'मध्यम'} असल्याने विभागून युरिया देण्याची शिफारस आहे.`,
          reason_hi: `${crop.name_hi} फसल के ${input.growth_stage} चरण में उपलब्ध नाइट्रोजन (${input.nitrogen_kg_ha} kg/ha) ${nClass.rating === 'low' ? 'कम' : 'मध्यम'} है, इसलिए विभाजित यूरिया की सिफारिश की गई है।`,
          precaution_en: urea?.precautions ?? 'Apply before light irrigation or incorporate; avoid hot dry surface broadcasting.',
          precaution_mr: 'कोरड्या उन्हात वरवर फवारणी करू नये; हलक्या सिंचनापूर्वी जमिनीत मिसळावे.',
          precaution_hi: 'तेज धूप में सूखी सतह पर न बिखेरें; हल्की सिंचाई से पहले मिट्टी में मिलाएं।',
        });
      }
    }

    // 4. Potassium selection (only when low or medium on K-sensitive stages/crops, and NOT already covered by NPK complex)
    const complexAlreadyAdded = items.some((i) => i.fertilizer_name.includes('12:32:16'));
    if (
      !complexAlreadyAdded &&
      stageK > 0 &&
      (kClass.rating === 'low' || (kClass.rating === 'medium' && ['sugarcane', 'cotton', 'tomato', 'onion'].includes(crop.slug)))
    ) {
      const mop = findFert('mop');
      const approxProductKgHa = Math.round((stageK / 0.6) * 10) / 10;
      items.push({
        fertilizer_id: mop?.id ?? null,
        fertilizer_name: mop?.name_en ?? 'MOP - Muriate of Potash (0-0-60)',
        nutrient_focus: 'Potassium (Stress Tolerance & Quality)',
        is_organic: false,
        priority: priority++,
        application_timing: `Apply at ${input.growth_stage} stage in root zone`,
        guidance_note:
          input.soil_type === 'saline_alkaline' || input.soil_ph > 8.5
            ? `Potassium is needed (~${stageK} kg K2O/ha), but avoid chloride-rich MOP on saline/alkaline soil; consult KVK for Sulphate of Potash (0-0-50).`
            : `Reference stage K guidance ~${stageK} kg K2O/ha (indicative ~${approxProductKgHa} kg MOP/ha; verify locally).`,
        reason_en: `Available Potassium (${input.potassium_kg_ha} kg/ha via ${input.k_method}) is ${kClass.rating.toUpperCase()} for ${crop.name_en}. Adequate K improves drought tolerance, stem strength, and grain/fruit quality.`,
        reason_mr: `उपलब्ध पालाश (${input.potassium_kg_ha} kg/ha) ${kClass.rating === 'low' ? 'कमी' : 'मध्यम'} असल्यामुळे पिकाची रोगप्रतिकारक शक्ती व गुणवत्ता वाढवण्यासाठी पालाश आवश्यक आहे.`,
        reason_hi: `उपलब्ध पोटाश (${input.potassium_kg_ha} kg/ha) ${kClass.rating === 'low' ? 'कम' : 'मध्यम'} होने के कारण तनाव सहनशक्ति और उपज गुणवत्ता हेतु पोटाश आवश्यक है।`,
        precaution_en: mop?.precautions ?? 'Avoid MOP in high-salinity soils.',
        precaution_mr: 'क्षारयुक्त जमिनीत जास्त क्लोराईडयुक्त एमओपी टाळावे.',
        precaution_hi: 'लवणीय या क्षारीय मिट्टी में एमओपी के अधिक प्रयोग से बचें।',
      });
    }

    // 5. Integrated Organic Nutrient Support (always include at least one organic / INM option)
    const organicSlug = nClass.rating === 'low' ? 'neem-cake' : 'vermicompost';
    const organicFert = findFert(organicSlug) ?? findFert('organic-compost');
    items.push({
      fertilizer_id: organicFert?.id ?? null,
      fertilizer_name: organicFert?.name_en ?? 'Vermicompost / Well-Decomposed FYM',
      nutrient_focus: 'Organic Carbon & Nutrient Use Efficiency (INM)',
      is_organic: true,
      priority: priority++,
      application_timing: 'Land preparation or root-zone side-dressing',
      guidance_note:
        'Integrated Nutrient Management (INM): combine organic compost/vermicompost/neem cake to sustain soil structure, moisture retention, and microbial life.',
      reason_en:
        nClass.rating === 'low'
          ? 'Neem cake slows nitrogen losses while enriching Soil Organic Carbon alongside mineral fertilizers.'
          : 'Organic compost or vermicompost buffers soil pH and supplies secondary/micronutrients beyond N-P-K.',
      reason_mr:
        'रासायनिक खतांसोबत सेंद्रिय खते/गांडूळ खत/निंबोळी पेंड वापरल्याने जमिनीतील सेंद्रिय कर्ब वाढतो आणि खतांची कार्यक्षमता सुधारते.',
      reason_hi:
        'संतुलित उर्वरक प्रबंधन के लिए जैविक खाद/वर्मीकम्पोस्ट/नीम खली मिलाने से मिट्टी का जैविक कार्बन और पोषक दक्षता बढ़ती है।',
      precaution_en: organicFert?.precautions ?? 'Ensure organic manure is fully decomposed before incorporation.',
      precaution_mr: 'सेंद्रिय खत पूर्णपणे कुजलेले असल्याची खात्री करा.',
      precaution_hi: 'सुनिश्चित करें कि जैविक खाद पूरी तरह सड़ी हुई हो।',
    });
  }

  // Precautions & soil improvement guidance
  const precautions: string[] = [...methodWarnings];
  if (nClass.rating === 'high' || nClass.rating === 'excess') {
    precautions.push(
      `Soil Nitrogen is ${nClass.rating.toUpperCase()} (${input.nitrogen_kg_ha} kg/ha): reduce or skip additional Nitrogen to prevent lush pest-prone foliage, lodging, and groundwater nitrate leaching.`,
    );
  }
  if (pClass.rating === 'high' || pClass.rating === 'excess') {
    precautions.push(
      `Soil Phosphorus is ${pClass.rating.toUpperCase()} (${input.phosphorus_kg_ha} kg/ha): skip excess P application because over-accumulation can induce Zinc (Zn) and Iron (Fe) deficiencies.`,
    );
  }
  if (kClass.rating === 'high' || kClass.rating === 'excess') {
    precautions.push(
      `Soil Potassium is ${kClass.rating.toUpperCase()} (${input.potassium_kg_ha} kg/ha): avoid unnecessary MOP/potash spending; many Maharashtra Black Cotton soils have adequate natural K reserves.`,
    );
  }
  if (isLegume) {
    precautions.push(
      `${crop.name_en} is a legume: limit nitrogen doses strictly to starter levels and consider crop-specific Rhizobium + PSB biofertilizer seed treatment.`,
    );
  }
  if (phInfo.needsLiming) {
    precautions.push(
      `Soil pH (${input.soil_ph}) is acidic: Phosphorus availability drops below pH 5.8. Consult your KVK for lime requirement testing before heavy mineral fertilization.`,
    );
  }
  if (phInfo.isAlkaline) {
    precautions.push(
      `Soil pH (${input.soil_ph}) is alkaline: Phosphates can fix with Calcium and micronutrients (Fe, Zn) become less available. Incorporate organic matter and test EC/ESP before any gypsum use.`,
    );
  }
  if (input.soil_moisture_pct !== null && input.soil_moisture_pct < 15) {
    precautions.push(
      `Low reported soil moisture (${input.soil_moisture_pct}%): avoid surface urea application until light irrigation or rainfall moisture is available.`,
    );
  }

  const organicAlternatives = [
    'Well-decomposed Farmyard Manure (FYM) / Compost (builds organic carbon and water-holding capacity)',
    'Vermicompost (gentle slow-release nutrients + beneficial rhizosphere microbes)',
    'Neem Cake (improves nitrogen retention when blended with basal fertilizer)',
    isLegume
      ? 'Rhizobium + Phosphate Solubilizing Bacteria (PSB) biofertilizer seed inoculation'
      : 'Azotobacter / Azospirillum + PSB biofertilizers as supplementary biological support',
  ];

  const soilImprovementTips = [
    'Practice crop rotation with legumes (Soybean, Chickpea, Pigeon Pea) to replenish organic nitrogen naturally.',
    'Adopt green manuring (Sunnhemp / Dhaincha incorporation before flowering) where moisture permits.',
    'Monitor Soil Organic Carbon (SOC), Electrical Conductivity (EC), and micronutrients (Zn, Fe, B, S) alongside N-P-K every 2–3 years.',
    'Avoid flood over-irrigation immediately after nitrogen application to minimize nutrient runoff and leaching.',
  ];

  const statusTextEn = `Nitrogen: ${nClass.rating.toUpperCase()} | Phosphorus: ${pClass.rating.toUpperCase()} | Potassium: ${kClass.rating.toUpperCase()} | Soil pH: ${input.soil_ph} (${phInfo.interpretation.replace('_', ' ')}).`;
  const summaryEn = `${crop.name_en} (${input.season.toUpperCase()}, ${input.growth_stage} stage) on ${input.land_area} ${input.area_unit} (${areaHectares} ha): ${statusTextEn} ${
    deficiencies.length > 0
      ? `Potential deficits identified in: ${deficiencies.join(', ')}.`
      : 'No severe N-P-K deficiencies detected against configured reference bands.'
  } ${
    excesses.length > 0 ? `Elevated/excess levels detected in: ${excesses.join(', ')}.` : ''
  }`;

  const summaryMr = `${crop.name_mr} (${input.season}, ${input.growth_stage} अवस्था) — क्षेत्र: ${input.land_area} ${input.area_unit} (${areaHectares} हेक्टर). नत्र: ${nClass.rating}, स्फुरद: ${pClass.rating}, पालाश: ${kClass.rating}, मातीचा सामू: ${input.soil_ph}. ${
    deficiencies.length > 0
      ? `संभाव्य अन्नद्रव्य कमतरता: ${deficiencies.join(', ')}.`
      : 'नत्र-स्फुरद-पालाश पातळी संदर्भ मर्यादेत किंवा पुरेशी आहे.'
  }`;

  const summaryHi = `${crop.name_hi} (${input.season}, ${input.growth_stage} चरण) — क्षेत्र: ${input.land_area} ${input.area_unit} (${areaHectares} हेक्टेयर)। नाइट्रोजन: ${nClass.rating}, फास्फोरस: ${pClass.rating}, पोटाश: ${kClass.rating}, मिट्टी pH: ${input.soil_ph}। ${
    deficiencies.length > 0
      ? `संभावित पोषक तत्व कमी: ${deficiencies.join(', ')}।`
      : 'कॉन्फ़िगर संदर्भ सीमाओं में एन-पी-के की गंभीर कमी नहीं पाई गई।'
  }`;

  return {
    status: 'complete',
    n_status: nClass.color,
    p_status: pClass.color,
    k_status: kClass.color,
    ph_status: phInfo.color,
    n_rating: nClass.rating,
    p_rating: pClass.rating,
    k_rating: kClass.rating,
    ph_interpretation: phInfo.interpretation,
    deficiencies,
    excesses,
    soil_snapshot_note: SNAPSHOT_NOTE,
    summary_en: summaryEn,
    summary_mr: summaryMr,
    summary_hi: summaryHi,
    items,
    organic_alternatives: organicAlternatives,
    precautions,
    soil_improvement_tips: soilImprovementTips,
    reference_metadata: {
      n_method: input.n_method,
      p_method: input.p_method,
      k_method: input.k_method,
      reference_sources: sources,
      area_hectares: areaHectares,
      method_warnings: methodWarnings,
      stage_baseline_kg_ha: { n: stageN, p: stageP, k: stageK },
    },
    disclaimer: STANDARD_DISCLAIMER,
  };
}
