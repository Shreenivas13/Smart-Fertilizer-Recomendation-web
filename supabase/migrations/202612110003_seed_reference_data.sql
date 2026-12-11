-- ============================================================================
-- Migration 0003: Seed Agronomic Reference Data (Maharashtra / ICAR-aligned)
-- Note: These values represent general ICAR / Soil Health Card / State
-- Agricultural University (MPKV / PDKV / VNMKV) reference bands and crop
-- nutrient requirement guidelines. Administrators can edit or expand them.
-- ============================================================================

-- 1. SOIL TEST REFERENCE BANDS (fertilizer_reference_data)
INSERT INTO public.fertilizer_reference_data (
  parameter_name, testing_method, unit, region, soil_type,
  low_threshold, medium_high_threshold, excess_threshold,
  optimal_min, optimal_max, reference_source, verified, notes
) VALUES
(
  'nitrogen', 'alkaline_kmno4', 'kg/ha', 'Maharashtra', 'all',
  280, 560, 750, 280, 560,
  'ICAR / Govt. of India Soil Health Card Standard (Subbiah & Asija Alkaline KMnO4)',
  true,
  'Available N < 280 kg/ha is Low; 280-560 kg/ha is Medium; > 560 kg/ha is High; > 750 kg/ha indicates high accumulation requiring caution against excess vegetative growth.'
),
(
  'phosphorus', 'olsen', 'kg/ha', 'Maharashtra', 'all',
  10, 25, 45, 10, 25,
  'ICAR / Soil Health Card Standard (Olsen 0.5M NaHCO3, pH >= 6.5)',
  true,
  'Olsen P < 10 kg/ha is Low; 10-25 kg/ha is Medium; > 25 kg/ha is High. Do not compare directly with Bray P1 or Mehlich-3 values.'
),
(
  'phosphorus', 'bray_1', 'kg/ha', 'Maharashtra', 'red_lateritic',
  15, 35, 60, 15, 35,
  'ICAR / Konkan Lateritic Soil Calibration (Bray & Kurtz No. 1, pH < 6.5)',
  true,
  'Bray P1 is appropriate for acidic red/lateritic soils (pH < 6.5). Low < 15, Medium 15-35, High > 35 kg/ha.'
),
(
  'potassium', 'ammonium_acetate', 'kg/ha', 'Maharashtra', 'all',
  120, 280, 450, 120, 280,
  'ICAR / Soil Health Card Standard (Neutral 1N Ammonium Acetate)',
  true,
  'Available K < 120 kg/ha is Low; 120-280 kg/ha is Medium; > 280 kg/ha is High. Many Maharashtra Vertisols are inherently medium-to-high in K.'
),
(
  'ph', 'soil_water_1_2_5', 'pH', 'Maharashtra', 'all',
  6.0, 7.8, 8.5, 6.5, 7.5,
  'ICAR Soil Reaction Classification (1:2.5 Soil:Water Suspension)',
  true,
  'pH < 5.5 strongly acidic; 5.5-6.4 slightly acidic; 6.5-7.5 neutral; 7.6-8.5 slightly alkaline; > 8.5 strongly alkaline/sodic risk.'
)
ON CONFLICT (parameter_name, testing_method, region, soil_type) DO NOTHING;

-- 2. FERTILIZERS CATALOG
INSERT INTO public.fertilizers (
  slug, name_en, name_mr, name_hi, category,
  n_percent, p_percent, k_percent, secondary_nutrients,
  is_organic, ph_effect, suitable_crops,
  application_considerations, advantages, limitations, precautions,
  organic_alternative_slug
) VALUES
(
  'urea',
  'Urea (46% N)',
  'युरिया (४६% नत्र)',
  'यूरिया (46% नाइट्रोजन)',
  'nitrogenous',
  46, 0, 0, 'None',
  false, 'acidifying',
  ARRAY['wheat', 'rice', 'cotton', 'sugarcane', 'maize', 'tomato', 'onion'],
  'Apply in 2-3 split doses during active vegetative growth; incorporate into moist soil or apply before light irrigation to reduce ammonia volatilization.',
  'Highest nitrogen concentration (46%), cost-effective per unit N, suitable for foliar or top-dressing use.',
  'Prone to volatilization loss on calcareous/high-pH dry surfaces and leaching under heavy rainfall; contains no P, K, or S.',
  'Never broadcast onto standing dry alkaline soil in hot sun; avoid contact with germinating seeds; split doses to prevent lodging and nitrate leaching.',
  'neem-cake'
),
(
  'dap',
  'DAP - Di-Ammonium Phosphate (18-46-0)',
  'डीएपी (१८-४६-०)',
  'डीएपी (18-46-0)',
  'phosphatic',
  18, 46, 0, 'None',
  false, 'alkaline',
  ARRAY['wheat', 'soybean', 'cotton', 'chickpea', 'pigeon-pea', 'groundnut', 'maize'],
  'Best used as a basal dose placed 4-5 cm below or beside seed furrows at sowing because phosphorus is immobile in soil.',
  'Concentrated P source with starter nitrogen; reduces transport/handling volume; ideal for early root establishment.',
  'Lacks sulfur and calcium; high localized pH around granules can cause ammonia injury to emerging seedlings if placed in direct seed contact.',
  'Do not mix directly with seeds in the furrow; in sulfur-deficient or calcareous soils, SSP or supplementary sulfur should be evaluated.',
  'vermicompost'
),
(
  'mop',
  'MOP - Muriate of Potash (0-0-60)',
  'एमओपी / म्युरेट ऑफ पोटॅश (०-०-६०)',
  'एमओपी / म्यूरेट ऑफ पोटाश (0-0-60)',
  'potassic',
  0, 0, 60, 'Chloride (~47% Cl)',
  false, 'neutral',
  ARRAY['sugarcane', 'rice', 'wheat', 'cotton', 'maize', 'onion'],
  'Apply primarily at basal stage or split at panicle initiation/grand growth in high-demand crops like sugarcane and banana.',
  'Most economical concentrated potassium source (60% K2O); strengthens stalk strength, water regulation, and disease resistance.',
  'High chloride content can harm chloride-sensitive crops or aggravate salinity in saline/sodic soils.',
  'Avoid excessive MOP in saline-alkaline soils (pH > 8.5 / high EC) or chloride-sensitive crops; check soil K first since many Black Cotton soils already contain adequate K.',
  'organic-compost'
),
(
  'ssp',
  'SSP - Single Super Phosphate (0-16-0)',
  'एसएसपी / सिंगल सुपर फॉस्फेट (०-१६-०)',
  'एसएसपी / सिंगल सुपर फास्फेट (0-16-0)',
  'phosphatic',
  0, 16, 0, '11% Sulfur (S), 21% Calcium (Ca)',
  false, 'neutral',
  ARRAY['groundnut', 'soybean', 'chickpea', 'pigeon-pea', 'onion', 'cotton'],
  'Incorporate into root zone at sowing/basal stage; especially effective for oilseeds, pulses, and onion due to Sulfur and Calcium.',
  'Provides Phosphorus alongside essential Sulfur and Calcium; improves oil content in groundnut/soybean and root nodulation in pulses.',
  'Lower P concentration (16%) requires higher bulk handling compared to DAP.',
  'Confirm whether crop needs starter N separately; avoid surface application without incorporation.',
  'vermicompost'
),
(
  'npk-19-19-19',
  'NPK 19:19:19 Water Soluble Complex',
  'एनपीके १९:१९:१९ विद्राव्य खत',
  'एनपीके 19:19:19 घुलनशील उर्वरक',
  'complex_npk',
  19, 19, 19, 'Trace micronutrients (grade dependent)',
  false, 'neutral',
  ARRAY['tomato', 'onion', 'sugarcane', 'cotton'],
  'Designed for fertigation (drip irrigation) or foliar supplementation during balanced vegetative-to-flowering transition.',
  'Balanced 1:1:1 ratio with rapid solubility for drip systems and timely correction of multi-nutrient demands.',
  'Higher cost per kg nutrient than straight fertilizers; does not fix severe soil organic matter deficits.',
  'Check water EC and compatibility before tank-mixing with calcium nitrates; follow label concentration limits to prevent leaf scorch.',
  'vermicompost'
),
(
  'npk-10-26-26',
  'NPK 10:26:26 Complex Fertilizer',
  'एनपीके १०:२६:२६ संयुक्त खत',
  'एनपीके 10:26:26 मिश्रित उर्वरक',
  'complex_npk',
  10, 26, 26, 'None',
  false, 'neutral',
  ARRAY['sugarcane', 'cotton', 'maize', 'soybean', 'onion', 'tomato'],
  'Suitable for basal placement when soil test indicates simultaneous Phosphorus and Potassium deficits alongside starter Nitrogen.',
  'Supplies P and K in equal high proportion with starter N in uniform granules.',
  'Unnecessary K application if soil already tests High in Potassium (common in Maharashtra Vertisols).',
  'Verify soil K status before selecting 10:26:26 to avoid paying for unneeded potash.',
  'organic-compost'
),
(
  'npk-12-32-16',
  'NPK 12:32:16 Complex Fertilizer',
  'एनपीके १२:३२:१६ संयुक्त खत',
  'एनपीके 12:32:16 मिश्रित उर्वरक',
  'complex_npk',
  12, 32, 16, 'None',
  false, 'neutral',
  ARRAY['wheat', 'cotton', 'rice', 'maize', 'sugarcane'],
  'Basal soil placement prior to sowing when P is deficient and moderate K + starter N are required.',
  'High P with moderate K and starter N supports early root vigor.',
  'Not suitable as top-dressing during mid-vegetative N demand.',
  'Incorporate below seed depth; pair with split N management at vegetative stage if N remains low.',
  'vermicompost'
),
(
  'ammonium-sulphate',
  'Ammonium Sulphate (20.5% N + 24% S)',
  'अमोनियम सल्फेट (२०.५% नत्र + २४% गंधक)',
  'अमोनियम सल्फेट (20.5% नाइट्रोजन + 24% गंधक)',
  'nitrogenous',
  20.5, 0, 0, '24% Sulfur (S)',
  false, 'acidifying',
  ARRAY['rice', 'onion', 'sugarcane', 'cotton', 'groundnut'],
  'Ideal for alkaline/calcareous soils and flooded paddy or sulfur-loving crops like onion and oilseeds.',
  'Supplies both ammoniacal N (less prone to immediate leaching) and Sulfur; mild acidifying action helps slightly alkaline soils.',
  'Should NOT be used repeatedly on already acidic soils (pH < 6.0) as it lowers soil pH further.',
  'Avoid in strongly acidic soils (Konkan red lateritic soils without liming); store in dry conditions to prevent caking.',
  'neem-cake'
),
(
  'organic-compost',
  'Well-Decomposed Organic Compost / FYM',
  'चांगले कुजलेले सेंद्रिय खत / शेणखत',
  'अच्छी तरह सड़ी जैविक खाद / गोबर खाद',
  'organic',
  0.8, 0.4, 0.7, 'Humic substances, Ca, Mg, micronutrients',
  true, 'buffering',
  ARRAY['wheat', 'rice', 'cotton', 'sugarcane', 'soybean', 'maize', 'tomato', 'onion', 'groundnut', 'chickpea', 'pigeon-pea'],
  'Incorporate thoroughly into topsoil 2-3 weeks before sowing or planting during primary land preparation.',
  'Builds Soil Organic Carbon, improves water retention, buffers extreme pH, and supports beneficial soil microbes.',
  'Low nutrient concentration by weight and slow nutrient release; raw/uncomposted manure can tie up nitrogen and introduce weeds.',
  'Ensure compost is dark, crumbly, and odor-free (fully decomposed) before field incorporation.',
  'vermicompost'
),
(
  'vermicompost',
  'Vermicompost (Earthworm Castings)',
  'गांडूळ खत (व्हर्मीकंपोस्ट)',
  'केंचुआ खाद (वर्मीकम्पोस्ट)',
  'organic',
  1.5, 0.8, 1.1, 'Micronutrients, beneficial microbial flora',
  true, 'buffering',
  ARRAY['tomato', 'onion', 'sugarcane', 'cotton', 'soybean', 'wheat', 'groundnut'],
  'Apply near root zone at planting or as side-dressing in horticultural/vegetable beds; cover lightly with soil or mulch.',
  'Rich in plant-available humus, growth-promoting microbes, and gentle nutrients that reduce chemical leaching.',
  'Requires higher volume for full macronutrient replacement in high-demand field cereals; quality varies by feedstock.',
  'Protect from direct scorching sunlight after application; maintain moderate soil moisture for microbial activity.',
  'organic-compost'
),
(
  'neem-cake',
  'Neem Cake (Organic Nitrogen & Bio-amendment)',
  'निंबोळी पेंड',
  'नीम खली',
  'organic',
  4.5, 1.0, 1.4, 'Azadirachtin (slow-release nitrification inhibitor)',
  true, 'buffering',
  ARRAY['sugarcane', 'cotton', 'tomato', 'onion', 'rice', 'wheat'],
  'Mix into soil at basal preparation or blend carefully with nitrogenous fertilizers to slow nitrification losses.',
  'Slows conversion of urea/ammonium to leachable nitrate, improving nitrogen use efficiency while adding organic carbon.',
  'Acts slowly compared to mineral fertilizers; cannot correct severe acute NPK deficiencies alone overnight.',
  'Use unadulterated, dry, non-moldy neem cake; incorporate into moist soil.',
  'vermicompost'
)
ON CONFLICT (slug) DO NOTHING;

-- 3. CROPS CATALOG (11 core crops + adaptable Maharashtra metadata)
INSERT INTO public.crops (
  slug, name_en, name_mr, name_hi, category,
  supported_seasons, growth_stages, suitable_soil_types,
  optimal_ph_min, optimal_ph_max,
  description_en, description_mr, description_hi
) VALUES
(
  'wheat', 'Wheat', 'गहू', 'गेहूं', 'cereal',
  ARRAY['rabi'], '["basal", "vegetative", "flowering", "maturity"]'::jsonb,
  ARRAY['black_cotton', 'medium_black', 'alluvial', 'loamy', 'clay_loam'],
  6.0, 7.8,
  'Major Rabi cereal crop requiring split nitrogen management at crown root initiation and tillering alongside basal phosphorus.',
  'रब्बी हंगामातील प्रमुख तृणधान्य पीक; पेरणीवेळी स्फुरद आणि वाढीच्या टप्प्यात विभागून नत्र व्यवस्थापन आवश्यक असते.',
  'प्रमुख रबी अनाज फसल; बुवाई के समय फास्फोरस और कल्ले निकलते समय विभाजित नाइट्रोजन प्रबंधन की आवश्यकता होती है।'
),
(
  'rice', 'Rice (Paddy)', 'भात (तांदूळ)', 'धान (चावल)', 'cereal',
  ARRAY['kharif', 'rabi'], '["basal", "vegetative", "flowering", "maturity"]'::jsonb,
  ARRAY['clay_loam', 'alluvial', 'red_lateritic', 'loamy'],
  5.5, 7.2,
  'Staple Kharif crop across Konkan, Vidarbha, and Western Ghats; responds well to ammoniacal nitrogen splits and zinc/organic care.',
  'कोकण व विदर्भातील प्रमुख खरीप पीक; अमोनिअम स्वरूपातील नत्र व सेंद्रिय खत व्यवस्थापनास चांगला प्रतिसाद देते.',
  'प्रमुख खरीफ फसल; रोपाई से लेकर बाली बनने तक संतुलित नाइट्रोजन विभाजन और जैविक खाद से अच्छी उपज मिलती है।'
),
(
  'cotton', 'Cotton', 'कापूस', 'कपास', 'cash_crop',
  ARRAY['kharif'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['black_cotton', 'medium_black', 'clay_loam'],
  6.0, 8.2,
  'Key Kharif cash crop of Vidarbha and Marathwada Vertisols; benefits from balanced N splits and potassium during boll formation.',
  'विदर्भ व मराठवाड्यातील काळ्या जमिनीतील प्रमुख पीक; बोंडे भरण्याच्या अवस्थेत पालाश आणि संतुलित नत्र महत्त्वाचे असते.',
  'काली मिट्टी की प्रमुख नकदी फसल; टिंडे बनने के चरण में पोटाश और संतुलित नाइट्रोजन अत्यंत महत्वपूर्ण है।'
),
(
  'sugarcane', 'Sugarcane', 'ऊस', 'गन्ना', 'cash_crop',
  ARRAY['kharif', 'rabi', 'zaid'], '["basal", "vegetative", "maturity"]'::jsonb,
  ARRAY['black_cotton', 'medium_black', 'alluvial', 'clay_loam', 'loamy'],
  6.5, 8.0,
  'Long-duration nutrient-intensive crop requiring strong basal organic matter, split N, P, and high potassium for cane weight and sucrose.',
  'दीर्घ मुदतीचे व अधिक अन्नद्रव्ये लागणारे पीक; सेंद्रिय खत, विभागून नत्र आणि पालाश व्यवस्थापन उसाच्या गोडीसाठी आवश्यक असते.',
  'लंबी अवधि की अधिक पोषण मांग वाली फसल; जैविक खाद, विभाजित नाइट्रोजन और पोटाश से गन्ने की गुणवत्ता बढ़ती है।'
),
(
  'soybean', 'Soybean', 'सोयाबीन', 'सोयाबीन', 'oilseed',
  ARRAY['kharif'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['black_cotton', 'medium_black', 'loamy', 'clay_loam'],
  6.0, 7.5,
  'Leguminous oilseed fixing part of its nitrogen symbiotically; needs adequate phosphorus, sulfur, and starter nitrogen at sowing.',
  'शेंगवर्गीय तेलबिया पीक; मुळांवरील गाठींद्वारे नत्र स्थिरीकरण करत असल्याने स्फुरद आणि गंधक यांची भूमिका महत्त्वाची असते.',
  'दलहनी-तिलहनी फसल जो जड़ों में नाइट्रोजन स्थिरीकरण करती है; बुवाई पर फास्फोरस और गंधक आवश्यक होते हैं।'
),
(
  'maize', 'Maize', 'मका', 'मक्का', 'cereal',
  ARRAY['kharif', 'rabi', 'zaid'], '["basal", "vegetative", "flowering", "maturity"]'::jsonb,
  ARRAY['loamy', 'sandy_loam', 'medium_black', 'alluvial'],
  5.8, 7.5,
  'High-biomass cereal sensitive to nitrogen stress at knee-high and tasseling stages, plus early phosphorus availability.',
  'गुडघ्याएवढी वाढ आणि तुरा येण्याच्या अवस्थेत नत्राची गरज असणारे बहुहंगामी तृणधान्य पीक.',
  'घुटने की ऊंचाई और मंजर आने के समय नाइट्रोजन के प्रति संवेदनशील बहु-मौसमी अनाज फसल।'
),
(
  'tomato', 'Tomato', 'टोमॅटो', 'टमाटर', 'vegetable',
  ARRAY['kharif', 'rabi', 'zaid'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['loamy', 'sandy_loam', 'medium_black', 'red_lateritic'],
  6.0, 7.2,
  'High-value vegetable crop needing organic enrichment, steady potassium and calcium during flowering/fruit set, and controlled N.',
  'फुलधारणा व फळधारणेच्या टप्प्यात पालाश, स्फुरद आणि सेंद्रिय कर्बाची गरज असणारे भाजीपाला पीक.',
  'फूल और फल बनने के चरण में पोटाश, फास्फोरस और जैविक पदार्थ की संतुलित आपूर्ति चाहने वाली सब्जी फसल।'
),
(
  'onion', 'Onion', 'कांदा', 'प्याज', 'vegetable',
  ARRAY['kharif', 'rabi', 'zaid'], '["basal", "vegetative", "maturity"]'::jsonb,
  ARRAY['loamy', 'sandy_loam', 'medium_black', 'alluvial'],
  6.0, 7.5,
  'Shallow-rooted bulb crop (widely grown in Nashik/Pune belt) responsive to phosphorus, potassium, sulfur, and moderate split N.',
  'नाशिक व पुणे पट्ट्यातील प्रमुख कांदा पीक; कंद पोसण्यासाठी पालाश, गंधक आणि मर्यादित नत्र आवश्यक असते.',
  'उथली जड़ों वाली कंद फसल; कंद विकास और भंडारण गुणवत्ता के लिए पोटाश व गंधक महत्वपूर्ण होते हैं।'
),
(
  'groundnut', 'Groundnut', 'भुईमूग', 'मूंगफली', 'oilseed',
  ARRAY['kharif', 'zaid'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['sandy_loam', 'loamy', 'red_lateritic'],
  6.0, 7.3,
  'Oilseed legume needing friable well-drained soil, phosphorus, calcium, and sulfur (SSP favored) for pod filling.',
  'भुसभुशीत जमिनीतील तेलबिया पीक; शेंगा भरण्यासाठी स्फुरद, कॅल्शियम व गंधक (एसएसपी) उपयुक्त ठरते.',
  'भुरभुरी मिट्टी की तिलहनी फसल; फली भरने के लिए फास्फोरस, कैल्शियम और गंधक (एसएसपी) विशेष लाभकारी है।'
),
(
  'chickpea', 'Chickpea (Gram)', 'हरभरा', 'चना', 'pulse',
  ARRAY['rabi'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['black_cotton', 'medium_black', 'loamy', 'clay_loam'],
  6.0, 7.8,
  'Residual-moisture Rabi pulse crop; moderate starter nitrogen and basal phosphorus/sulfur support root nodulation.',
  'रब्बी हंगामातील कडधान्य पीक; पेरणीवेळी अल्प नत्र आणि स्फुरद-गंधक मुळांच्या गाठींच्या वाढीस मदत करतात.',
  'रबी की प्रमुख दलहनी फसल; बुवाई के समय हल्का नाइट्रोजन व फास्फोरस जड़ ग्रंथियों को मजबूत करता है।'
),
(
  'pigeon-pea', 'Pigeon Pea (Tur)', 'तूर', 'अरहर (तूर)', 'pulse',
  ARRAY['kharif'], '["basal", "vegetative", "flowering", "fruiting_pod", "maturity"]'::jsonb,
  ARRAY['medium_black', 'black_cotton', 'red_lateritic', 'loamy'],
  6.0, 7.8,
  'Deep-rooted Kharif pulse crop important in Maharashtra intercropping; starter N and basal P support early establishment.',
  'खरीपातील महत्त्वाचे कडधान्य पीक; सुरुवातीच्या मुळांच्या वाढीसाठी स्फुरद व अल्प नत्राची आवश्यकता असते.',
  'गहरी जड़ वाली खरीफ दलहनी फसल; प्रारंभिक स्थापना के लिए फास्फोरस और कम स्टार्टर नाइट्रोजन पर्याप्त होता है।'
)
ON CONFLICT (slug) DO NOTHING;

-- 4. CROP NUTRIENT REQUIREMENTS (Verified Reference Baselines)
-- Seeded across Maharashtra Olsen-P / Alkaline-KMnO4-N / NH4OAc-K and selected Bray-1 P baselines.
WITH crop_map AS (
  SELECT id, slug FROM public.crops
)
INSERT INTO public.crop_nutrient_requirements (
  crop_id, season, growth_stage, region,
  n_method, p_method, k_method,
  target_n_kg_ha, target_p_kg_ha, target_k_kg_ha,
  stage_n_share_pct, stage_p_share_pct, stage_k_share_pct,
  reference_source, verified, notes
)
SELECT
  c.id, v.season, v.growth_stage, 'Maharashtra',
  v.n_method, v.p_method, v.k_method,
  v.target_n, v.target_p, v.target_k,
  v.n_share, v.p_share, v.k_share,
  v.source, true, v.notes
FROM crop_map c
JOIN (
  VALUES
  -- WHEAT (Rabi): General MPKV baseline ~ 120:60:40 kg/ha N:P2O5:K2O
  ('wheat', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 50, 100, 100, 'MPKV / ICAR Wheat Nutrient Reference Guideline', '50% N + 100% P & K at sowing; remaining N at CRI/tillering.'),
  ('wheat', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 50, 0, 0, 'MPKV / ICAR Wheat Nutrient Reference Guideline', 'Top-dress remaining N around 21-25 DAS (Crown Root Initiation) with irrigation.'),
  ('wheat', 'rabi', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 15, 0, 15, 'MPKV / ICAR Wheat Nutrient Reference Guideline', 'Avoid heavy N late at flowering; only correct severe deficiency.'),
  ('wheat', 'rabi', 'maturity', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 0, 0, 0, 'MPKV / ICAR Wheat Nutrient Reference Guideline', 'Fertilizer application is normally not recommended at physiological maturity.'),

  -- RICE (Kharif, Olsen & Bray-1 for acidic Konkan soils): ~ 100:50:50 kg/ha
  ('rice', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 50, 100, 100, 'ICAR / Dr. BSKKV Rice Reference Guideline', 'Basal incorporation before transplanting/puddling.'),
  ('rice', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 25, 0, 0, 'ICAR / Dr. BSKKV Rice Reference Guideline', 'Active tillering N top-dressing.'),
  ('rice', 'kharif', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 25, 0, 25, 'ICAR / Dr. BSKKV Rice Reference Guideline', 'Panicle initiation split (if prior stages missed).'),
  ('rice', 'kharif', 'basal', 'alkaline_kmno4', 'bray_1', 'ammonium_acetate', 100, 50, 50, 50, 100, 100, 'Dr. BSKKV Konkan Acidic Soil (Bray-1) Rice Guideline', 'Use Bray-1 calibration for acidic lateritic Konkan soils.'),
  ('rice', 'kharif', 'vegetative', 'alkaline_kmno4', 'bray_1', 'ammonium_acetate', 100, 50, 50, 25, 0, 0, 'Dr. BSKKV Konkan Acidic Soil (Bray-1) Rice Guideline', 'Active tillering split on acidic lateritic soils.'),

  -- COTTON (Kharif): ~ 120:60:60 kg/ha (irrigated/semi-irrigated reference)
  ('cotton', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 60, 20, 100, 50, 'CICR Nagpur / PDKV Cotton Reference Guideline', 'Apply 20% N + full P + half K at sowing.'),
  ('cotton', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 60, 40, 0, 0, 'CICR Nagpur / PDKV Cotton Reference Guideline', 'Vegetative square-formation N split at 30 DAS.'),
  ('cotton', 'kharif', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 60, 40, 0, 50, 'CICR Nagpur / PDKV Cotton Reference Guideline', 'Flowering & boll initiation N + K split at 60 DAS.'),
  ('cotton', 'kharif', 'fruiting_pod', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 60, 15, 0, 30, 'CICR Nagpur / PDKV Cotton Reference Guideline', 'Boll development potassium focus; avoid excessive late N.'),

  -- SUGARCANE (Adsali/Suru general reference ~ 250:115:115 kg/ha)
  ('sugarcane', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 250, 115, 115, 10, 50, 50, 'VSI / MPKV Sugarcane Nutrient Reference Guideline', 'Basal planting dose with heavy organic matter/FYM.'),
  ('sugarcane', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 250, 115, 115, 60, 50, 50, 'VSI / MPKV Sugarcane Nutrient Reference Guideline', 'Tillering and earthing-up split doses.'),
  ('sugarcane', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 250, 115, 115, 10, 50, 50, 'VSI / MPKV Pre-seasonal Sugarcane Guideline', 'Pre-seasonal planting basal dose.'),
  ('sugarcane', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 250, 115, 115, 60, 50, 50, 'VSI / MPKV Pre-seasonal Sugarcane Guideline', 'Active tillering / grand growth splits.'),
  ('sugarcane', 'zaid', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 250, 115, 115, 10, 50, 50, 'VSI / MPKV Suru Sugarcane Guideline', 'Suru planting basal dose.'),

  -- SOYBEAN (Kharif): ~ 30:60:30 kg/ha
  ('soybean', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 30, 60, 30, 100, 100, 100, 'ICAR-IISR / VNMKV Soybean Reference Guideline', 'Full starter N, P, K (+ S via SSP) at sowing; avoid excess N that suppresses nodulation.'),
  ('soybean', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 30, 60, 30, 15, 0, 0, 'ICAR-IISR / VNMKV Soybean Reference Guideline', 'Minimal N only if nodulation is poor and N tests severely low.'),
  ('soybean', 'kharif', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 30, 60, 30, 0, 0, 20, 'ICAR-IISR / VNMKV Soybean Reference Guideline', 'Focus on moisture conservation and foliar micronutrient check if needed.'),

  -- MAIZE (Kharif / Rabi): ~ 120:60:40 kg/ha
  ('maize', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 33, 100, 100, 'ICAR-IIMR / MPKV Maize Reference Guideline', '1/3 N + full P & K at sowing.'),
  ('maize', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 33, 0, 0, 'ICAR-IIMR / MPKV Maize Reference Guideline', 'Knee-high (30 DAS) N top-dressing.'),
  ('maize', 'kharif', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 34, 0, 0, 'ICAR-IIMR / MPKV Maize Reference Guideline', 'Pre-tasseling N split.'),
  ('maize', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 33, 100, 100, 'ICAR-IIMR / MPKV Rabi Maize Reference Guideline', 'Basal incorporation at sowing.'),
  ('maize', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 120, 60, 40, 33, 0, 0, 'ICAR-IIMR / MPKV Rabi Maize Reference Guideline', 'Knee-high N split.'),

  -- TOMATO: ~ 150:80:80 kg/ha
  ('tomato', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 150, 80, 80, 30, 100, 50, 'MPKV / IIHR Tomato Nutrient Guideline', 'Basal P + half K + 30% N with well-rotted FYM.'),
  ('tomato', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 150, 80, 80, 30, 100, 50, 'MPKV / IIHR Tomato Nutrient Guideline', 'Basal application prior to transplanting.'),
  ('tomato', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 150, 80, 80, 35, 0, 25, 'MPKV / IIHR Tomato Nutrient Guideline', 'Top-dressing / fertigation during vegetative canopy growth.'),
  ('tomato', 'rabi', 'flowering', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 150, 80, 80, 35, 0, 25, 'MPKV / IIHR Tomato Nutrient Guideline', 'Flowering & fruit set potassium + controlled N.'),

  -- ONION: ~ 100:50:50 kg/ha (+ Sulfur awareness)
  ('onion', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 50, 100, 100, 'ICAR-DOGR Rajgurunagar / MPKV Onion Guideline', 'Half N + full P & K (+ S) before transplanting.'),
  ('onion', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 50, 0, 0, 'ICAR-DOGR Rajgurunagar / MPKV Onion Guideline', 'Remaining N in splits up to 45 DAT; stop N before bulb maturation.'),
  ('onion', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 100, 50, 50, 50, 100, 100, 'ICAR-DOGR Kharif Onion Guideline', 'Basal P, K, S and starter N on raised beds.'),

  -- GROUNDNUT: ~ 25:50:30 kg/ha
  ('groundnut', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 100, 100, 100, 'ICAR-DGR / MPKV Groundnut Guideline', 'Starter N + full P (prefer SSP for S+Ca) + K at sowing.'),
  ('groundnut', 'kharif', 'basal', 'alkaline_kmno4', 'bray_1', 'ammonium_acetate', 25, 50, 30, 100, 100, 100, 'Dr. BSKKV Lateritic Soil Groundnut (Bray-1) Guideline', 'Acidic soil Bray-1 calibration; lime amendment may be needed if pH < 5.8.'),
  ('groundnut', 'zaid', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 100, 100, 100, 'ICAR-DGR Summer Groundnut Guideline', 'Summer irrigated basal P (SSP) + Ca/S support.'),

  -- CHICKPEA (Rabi): ~ 25:50:30 kg/ha
  ('chickpea', 'rabi', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 100, 100, 100, 'ICAR-IIPR / MPKV Chickpea Guideline', 'Basal placement of starter N, full P, and K (when K is low).'),
  ('chickpea', 'rabi', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 0, 0, 0, 'ICAR-IIPR / MPKV Chickpea Guideline', 'Chickpea relies on basal nutrition and Rhizobium nodulation; avoid excess N.'),

  -- PIGEON PEA (Kharif): ~ 25:50:30 kg/ha
  ('pigeon-pea', 'kharif', 'basal', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 100, 100, 100, 'ICAR-IIPR / VNMKV Pigeon Pea Guideline', 'Basal application of starter N + P (+ S via SSP).'),
  ('pigeon-pea', 'kharif', 'vegetative', 'alkaline_kmno4', 'olsen', 'ammonium_acetate', 25, 50, 30, 0, 0, 0, 'ICAR-IIPR / VNMKV Pigeon Pea Guideline', 'Maintain weed-free establishment; avoid late vegetative nitrogen excess.')
) AS v(slug, season, growth_stage, n_method, p_method, k_method, target_n, target_p, target_k, n_share, p_share, k_share, source, notes)
  ON c.slug = v.slug
ON CONFLICT (crop_id, season, growth_stage, region, n_method, p_method, k_method) DO NOTHING;
