import type { Crop, Fertilizer, IndicatorColor, Language, NutrientRating } from '../types/domain';

export function getLocalizedCropName(crop: Pick<Crop, 'name_en' | 'name_mr' | 'name_hi'>, lang: Language): string {
  if (lang === 'mr') return crop.name_mr;
  if (lang === 'hi') return crop.name_hi;
  return crop.name_en;
}

export function getLocalizedCropDesc(
  crop: Pick<Crop, 'description_en' | 'description_mr' | 'description_hi'>,
  lang: Language,
): string {
  if (lang === 'mr') return crop.description_mr;
  if (lang === 'hi') return crop.description_hi;
  return crop.description_en;
}

export function getLocalizedFertilizerName(
  fert: Pick<Fertilizer, 'name_en' | 'name_mr' | 'name_hi'>,
  lang: Language,
): string {
  if (lang === 'mr') return fert.name_mr;
  if (lang === 'hi') return fert.name_hi;
  return fert.name_en;
}

export function getIndicatorClasses(color: IndicatorColor): {
  bg: string;
  text: string;
  border: string;
  dot: string;
} {
  switch (color) {
    case 'green':
      return {
        bg: 'bg-emerald-50',
        text: 'text-emerald-800',
        border: 'border-emerald-200',
        dot: 'bg-emerald-500',
      };
    case 'yellow':
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        border: 'border-amber-200',
        dot: 'bg-amber-500',
      };
    case 'red':
      return {
        bg: 'bg-rose-50',
        text: 'text-rose-800',
        border: 'border-rose-200',
        dot: 'bg-rose-500',
      };
    default:
      return {
        bg: 'bg-slate-100',
        text: 'text-slate-700',
        border: 'border-slate-300',
        dot: 'bg-slate-500',
      };
  }
}

export function formatRatingLabel(rating: NutrientRating, lang: Language): string {
  const map: Record<NutrientRating, Record<Language, string>> = {
    low: { en: 'Low (Deficit)', mr: 'कमी (कमतरता)', hi: 'कम (कमी)' },
    medium: { en: 'Medium (Reference Range)', mr: 'मध्यम (योग्य मर्यादेत)', hi: 'मध्यम (संदर्भ सीमा में)' },
    high: { en: 'High (Above Reference)', mr: 'जास्त (सावधगिरी आवश्यक)', hi: 'अधिक (ध्यान योग्य)' },
    excess: { en: 'Excess (Avoid Over-Application)', mr: 'अतिरिक्त (जादा खत टाळा)', hi: 'अत्यधिक (अतिरिक्त खाद न दें)' },
    unverified: { en: 'Unverified Method', mr: 'अप्रमाणित पद्धत', hi: 'असत्यापित विधि' },
  };
  return map[rating]?.[lang] ?? rating;
}

export function formatPhInterpretation(interp: string, lang: Language): string {
  const map: Record<string, Record<Language, string>> = {
    strongly_acidic: { en: 'Strongly Acidic (< 5.5)', mr: 'तीव्र आम्लयुक्त (< ५.५)', hi: 'अत्यधिक अम्लीय (< 5.5)' },
    slightly_acidic: { en: 'Slightly Acidic (5.5–6.4)', mr: 'सौम्य आम्लयुक्त (५.५–६.४)', hi: 'हल्की अम्लीय (5.5–6.4)' },
    neutral_optimal: { en: 'Neutral / Optimal Range', mr: 'उदासीन / योग्य मर्यादेत', hi: 'उदासीन / उपयुक्त सीमा' },
    slightly_alkaline: { en: 'Slightly Alkaline (7.6–8.5)', mr: 'सौम्य अल्कधर्मी (७.६–८.५)', hi: 'हल्की क्षारीय (7.6–8.5)' },
    strongly_alkaline: { en: 'Strongly Alkaline (> 8.5)', mr: 'तीव्र अल्कधर्मी (> ८.५)', hi: 'अत्यधिक क्षारीय (> 8.5)' },
    unverified_ph_reference: { en: 'Unverified pH Reference', mr: 'अप्रमाणित सामू संदर्भ', hi: 'असत्यापित pH संदर्भ' },
  };
  return map[interp]?.[lang] ?? interp;
}
