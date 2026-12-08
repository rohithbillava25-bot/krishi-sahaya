# Agriculture Domain & Official Sources Registry

**Last Accessed / Verified:** 2026-12-06  
**Primary Geography:** Karnataka, India (all 31 districts across Belagavi, Bengaluru, Kalaburagi, and Mysuru divisions)  
**Target Season at Launch:** Rabi / Winter (December) — dry, cool nights, morning dew in southern/malnad tracts, residual soil moisture conservation in northern dry zones, plus post-harvest storage of Kharif produce and irrigated Rabi/perennial crop care.

---

## 1. Confirmed Crops & December (Rabi) Focus in Karnataka

| Crop | Primary Season / December Relevance in Karnataka | Primary Institutional Authorities |
|---|---|---|
| **Ragi (Finger Millet)** | Late Kharif post-harvest & irrigated/residual-moisture Rabi; watch for leaf/neck blast (`Pyricularia grisea`) in cool dew/humid pockets. | UAS Bangalore, ICAR-IIMR |
| **Paddy (Rice)** | Kharif harvest drying/storage (12–14% moisture) + Rabi nursery initiation in command areas; watch for neck blast & leaf roller. | UAS Bangalore, UAS Raichur, ICAR-NRRI |
| **Maize** | Rabi / irrigated vegetative stage; Fall Armyworm (FAW) whorl scouting, weed-free first 30–45 days, earthing-up. | UAS Bangalore, UAS Dharwad, Karnataka Dept. of Agriculture |
| **Jowar (Rabi Sorghum)** | Major Rabi crop in northern dry zones (Vijayapura, Dharwad, Kalaburagi, Raichur); moisture conservation, life-saving irrigation at flag-leaf/flowering, shoot fly & aphids. | UAS Dharwad, ICAR-IIMR |
| **Wheat** | Rabi timely-sown wheat at Crown Root Initiation (CRI, 20–25 DAS) to tillering; first irrigation at CRI + top-dressing. | UAS Dharwad |
| **Chickpea (Bengal Gram)** | Key Rabi pulse in northern Karnataka; intercultivation around 30–35 DAS, Pod Borer (`Helicoverpa`) & Fusarium wilt monitoring. | UAS Dharwad, UAS Raichur |
| **Groundnut** | Rabi / summer-sown or irrigated tracts; flowering-to-pegging moisture, gypsum at pegging, Tikka leaf spot & rust watch in morning dew. | UAS Dharwad, UAS Bangalore |
| **Sunflower** | Rabi flowering / head-development; morning hand pollination (8–11 AM) or bee activity for seed setting, head borer & mirid bug watch. | UAS Raichur, UAS Bangalore, ICAR-IIOR / Raita Mitra |
| **Tomato** | Year-round / Rabi irrigated crop; light regular irrigation, whitefly / Leaf Curl Virus monitoring, staking & flower-drop care. | ICAR-IIHR (Bengaluru), UAS Bangalore |
| **Onion** | Rabi irrigated onion; raised-bed transplanting, drip/sprinkler irrigation, weed control in first 30–45 days. | ICAR-DOGR, UAS Dharwad |
| **Sugarcane** | Standing crop irrigation (7–10 day interval), trash mulching, earthing-up, rust & borer monitoring. | ICAR-SBI, UAS Bangalore / Dharwad |
| **Arecanut** | Perennial plantation (Malnad & Coastal Karnataka); winter irrigation/mulching, koleroga/fruit-rot sanitation & post-monsoon management. | ICAR-CPCRI (Regional Station Vittal, Karnataka) |
| **Coffee** | Perennial plantation (Kodagu, Chikkamagaluru, Hassan); Arabica/Robusta winter harvest & drying hygiene, white stem borer & leaf rust post-harvest care. | Coffee Board of India |

---

## 2. General Cross-Cutting Topics & Schemes

1. **Soil Testing & Soil Health Card (SHC):** Pre-season soil sampling, NPK/micronutrient interpretation, avoiding excess nitrogen.
2. **Integrated Pest Management (IPM):** Cultural sanitation, resistant varieties, pheromone/sticky traps, biologicals before chemical control; confirm any chemical choice and label dose with KVK / RSK.
3. **Pesticide Safety:** Reading label colour bands, PPE, wind/rain spray timing, safe locked storage away from food/children, triple-rinse disposal.
4. **Water Management:** Micro-irrigation (drip/sprinkler), critical-stage irrigation (CRI in wheat, pegging in groundnut, flowering in jowar/chickpea), mulching.
5. **Post-Harvest & Storage:** Sun-drying grains to safe moisture (12–14% for paddy), clean bags/godown hygiene, moisture checks.
6. **Government Schemes:**
   - **PM-KISAN:** Income support registration, e-KYC, Aadhaar-bank seeding, beneficiary status check.
   - **PMFBY (Pradhan Mantri Fasal Bima Yojana):** Crop insurance enrolment via CSC/bank/portal, notified crops/cut-off verification per district, 72-hour crop-loss reporting.
   - **Kisan Credit Card (KCC):** Short-term crop credit & PM-KISAN KCC saturation linkage through commercial/RRB/cooperative banks.

---

## 3. Official Source Registry (Verified 2026-12-06)

Every entry in the knowledge base (`data/kb/*.json`) will cite only verified sources from this table. Entries relying on portals that blocked automated HTTP verification (`403`/`timeout`) or need localized district parameters will be cross-checked against accessible official sources or flagged with `needs_verification: true` where appropriate.

| ID | Organization / Portal | Official URL | Domain Coverage | Date Accessed | HTTP Check (`2026-12-06`) |
|---|---|---|---|---|---|
| `SRC-KA-AGRI` | Karnataka Dept. of Agriculture (Raita Mitra) | https://raitamitra.karnataka.gov.in/ | State crop schemes, RSK directory, Karnataka advisories | 2026-12-06 | `200 OK` |
| `SRC-KSNDMC` | Karnataka State Natural Disaster Monitoring Centre | https://ksndmc.org/ | Karnataka weather, rainfall & agromet alerts | 2026-12-06 | `200 OK` |
| `SRC-UASB` | University of Agricultural Sciences, Bangalore | https://uasbangalore.edu.in/ | Southern Karnataka Package of Practices (ragi, paddy, maize, tomato, sugarcane) | 2026-12-06 | `200 OK` |
| `SRC-UASD` | University of Agricultural Sciences, Dharwad | https://uasd.edu/ | Northern Karnataka Rabi Package of Practices (jowar, wheat, chickpea, groundnut, onion) | 2026-12-06 | `200 OK` |
| `SRC-UASR` | University of Agricultural Sciences, Raichur | https://www.uasraichur.edu.in/ | Kalyana Karnataka crops (jowar, chickpea, sunflower, paddy) | 2026-12-06 | `500` on check; cited with `needs_verification` note if sole source |
| `SRC-ATARI` | ICAR-ATARI Bengaluru (Zone XI) | https://ataribengaluru.org/ | Karnataka Krishi Vigyan Kendra (KVK) network directory | 2026-12-06 | `200 OK` |
| `SRC-ICAR` | Indian Council of Agricultural Research (ICAR) | https://icar.org.in/ | National crop research & advisory umbrella | 2026-12-06 | `200 OK` |
| `SRC-IIMR` | ICAR-Indian Institute of Millets Research | https://www.millets.res.in/ | Ragi (finger millet) & jowar (sorghum) cultivation & blast/pest IPM | 2026-12-06 | `200 OK` |
| `SRC-NRRI` | ICAR-National Rice Research Institute | https://nrri.in/ | Paddy cultivation, post-harvest drying, blast & leaf roller IPM | 2026-12-06 | `200 OK` |
| `SRC-SBI` | ICAR-Sugarcane Breeding Institute | https://sugarcane.res.in/ | Sugarcane irrigation, earthing-up, rust & borer management | 2026-12-06 | `200 OK` |
| `SRC-CPCRI` | ICAR-Central Plantation Crops Research Institute | https://cpcri.gov.in/ | Arecanut cultivation & disease management (Vittal, Karnataka station) | 2026-12-06 | `200 OK` |
| `SRC-IIHR` | ICAR-Indian Institute of Horticultural Research (Bengaluru) | https://iihr.res.in/ | Tomato & horticultural crop guidance | 2026-12-06 | `403` to automated script (WAF); verified via search grounding |
| `SRC-DOGR` | ICAR-Directorate of Onion and Garlic Research | https://www.dogr.res.in/ | Rabi onion nursery, irrigation, nutrient & weed management | 2026-12-06 | DNS check failed from script; cross-sourced with UASD / ICAR |
| `SRC-COFFEE` | Coffee Board of India | https://coffeeboard.gov.in/ | Coffee advisories, harvest hygiene, stem borer & rust | 2026-12-06 | `404` on root check; verified via search grounding |
| `SRC-SHC` | Soil Health Card Portal (DAC&FW) | https://soilhealth.dac.gov.in/ | Soil sampling, Soil Health Card testing & nutrient advice | 2026-12-06 | `200 OK` |
| `SRC-PMKISAN` | PM-KISAN Official Portal | https://pmkisan.gov.in/ | PM-KISAN scheme rules, e-KYC, KCC saturation linkage | 2026-12-06 | `200 OK` |
| `SRC-PMFBY` | Pradhan Mantri Fasal Bima Yojana Portal | https://www.pmfby.gov.in/ | Crop insurance enrolment, loss reporting, official portal | 2026-12-06 | `200 OK` |
| `SRC-AGRIWEL` | Ministry of Agriculture & Farmers Welfare | https://agriwelfare.gov.in/ | KCC policy, Kisan Call Centre (`1800-180-1551`), national schemes | 2026-12-06 | `200 OK` |
| `SRC-RBI` | Reserve Bank of India (KCC Guidelines) | https://www.rbi.org.in/ | Kisan Credit Card Master Circular & banking norms | 2026-12-06 | `200 OK` |
| `SRC-CIBRC` | Directorate of Plant Protection (PPQS / CIB&RC) | https://ppqs.gov.in/ | Registered pesticides, label compliance, IPM policy | 2026-12-06 | `200 OK` |
| `SRC-IMD` | IMD Agromet Services (Meghdoot) | https://imdagrimet.gov.in/ | Weather-based agromet advisories & spray/irrigation timing | 2026-12-06 | `200 OK` |
| `SRC-AGMARK` | AGMARKNET Portal | https://agmarknet.gov.in/ | APMC mandi price reference portal | 2026-12-06 | `200 OK` |
| `SRC-OPENMETEO` | Open-Meteo Forecast & Geocoding API | https://api.open-meteo.com/ | Live weather forecast & geocoding (no API key required) | 2026-12-06 | `200 OK` |
| `SRC-NPIC` | AIIMS National Poisons Information Centre | https://www.aiims.edu/ | Toll-free 24/7 poison emergency (`1800-116-117`) | 2026-12-06 | `200 OK` |
| `SRC-TELEMANAS` | Tele-MANAS (MoHFW) | https://telemanas.mohfw.gov.in/ | 24/7 national mental health helpline (`14416`) | 2026-12-06 | `200 OK` |

---

## 4. Emergency & Farmer Helpline Verification (Verified 2026-12-06)

All helpline numbers are centralized in `src/server/config/contacts.ts` (ported from the original Python config) and verified against official Indian / Karnataka government portals:

| Service | Toll-Free / Short Code | Official Authority & Source URL | Notes |
|---|---|---|---|
| **ERSS National Emergency** | `112` | Ministry of Home Affairs — [https://112.gov.in/](https://112.gov.in/) | Pan-India police, fire, and emergency response |
| **Arogya Kavacha Ambulance (Karnataka)** | `108` | Dept. of Health & Family Welfare, Govt. of Karnataka — [https://karunadu.karnataka.gov.in/hfw](https://karunadu.karnataka.gov.in/hfw) | 24/7 emergency medical & trauma ambulance dispatch |
| **National Poisons Information Centre (NPIC)** | `1800-116-117` | Dept. of Pharmacology, AIIMS New Delhi — [https://www.aiims.edu/](https://www.aiims.edu/) | 24/7 poisoning toxicology & exposure helpline |
| **Kisan Call Centre (KCC)** | `1800-180-1551` | Ministry of Agriculture & Farmers Welfare — [https://agriwelfare.gov.in/](https://agriwelfare.gov.in/) | 6:00 AM – 10:00 PM daily agricultural expert helpline (22 languages including Kannada) |
| **Tele-MANAS (Mental Health)** | `14416` | Ministry of Health & Family Welfare — [https://telemanas.mohfw.gov.in/](https://telemanas.mohfw.gov.in/) | 24/7 free, confidential tele-counseling (alternate: `1800-89-14416`) |

---

## 5. Content Quality & Non-Fabrication Rules Applied to the Knowledge Base

1. **No invented pesticide brands, chemical concentrations, or dosages:** Every disease/pest document prioritizes cultural, sanitation, resistant-variety, and mechanical IPM steps first, and explicitly states: *"Consult your local Krishi Vigyan Kendra (KVK) or Agriculture Officer for a site-specific chemical recommendation and follow the CIB&RC-approved product label."*
2. **No invented prices, scheme payout amounts, or seasonal cut-off dates:** Scheme documents explain the official process and direct users to verify current district-notified deadlines and eligibility on `pmfby.gov.in`, `pmkisan.gov.in`, or their nearest RSK/CSC.
3. **Mandi prices clearly separated from verified KB:** Any sample mandi price output is strictly generated by a clearly flagged `DEMO DATA` tool (`is_demo: true`) with a pointer to `agmarknet.gov.in`.
4. **Helpline verification note:** All emergency and farmer helpline numbers (`112`, `108`, `1800-116-117`, `1800-180-1551`, `14416`) live in a single server configuration file (`src/server/config/contacts.ts`) with a comment noting they must be periodically verified against official government directories.
