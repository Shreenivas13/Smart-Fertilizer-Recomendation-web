# Smart Fertilizer Recommendation Methodology

## 1. Scientific Integrity Rules
1. **Method-Specific Thresholds**: Soil N, P, and K are evaluated strictly against matching extraction methods:
   - Nitrogen (`alkaline_kmno4`): `< 280` Low, `280–560` Medium, `> 560` High, `> 750` Excess (kg/ha)
   - Phosphorus (`olsen` for neutral/alkaline soils): `< 10` Low, `10–25` Medium, `> 25` High, `> 45` Excess (kg/ha)
   - Phosphorus (`bray_1` for acidic soils): `< 15` Low, `15–35` Medium, `> 35` High, `> 60` Excess (kg/ha)
   - Potassium (`ammonium_acetate`): `< 120` Low, `120–280` Medium, `> 280` High, `> 450` Excess (kg/ha)
   - Soil pH (`soil_water_1_2_5`): `< 5.5` Strongly Acidic, `5.5–6.4` Slightly Acidic, `6.5–7.5` Neutral, `7.6–8.5` Slightly Alkaline, `> 8.5` Strongly Alkaline.
2. **No Cross-Method Miscomparison**: Unverified or mismatched extraction methods (e.g., `mehlich_3` or `unknown`) trigger:
   > *"Insufficient verified data for a precise fertilizer recommendation."*
3. **No Broad Soil Health Labeling from NPK Alone**: Output reports explicitly classify chemical measurements as a *Partial Chemical Snapshot* and note that Organic Carbon, EC, micronutrients, and biology are also required for complete soil health assessment.
4. **Distinction Between Interpretation, Suggestion, and Field Rate**:
   - Interpretation classifies lab readings against Soil Health Card bands.
   - Fertilizer selection matches nutrient deficits, pH compatibility (e.g., avoiding Ammonium Sulphate on strongly acidic soils; preferring SSP for oilseeds/pulses/alkaline soils), and growth stage.
   - Reference stage baselines must always be confirmed against local KVK / state agricultural university (MPKV, Dr. PDKV, VNMKV, Dr. BSKKV) guidance.
