"""Karnataka districts, crops, and advisory context metadata."""

from __future__ import annotations

from app.models.schemas import OptionItem

# All 31 districts of Karnataka with approximate district headquarters coordinates
# used only as fallback metadata if live geocoding is unavailable.
KARNATAKA_DISTRICTS: list[dict[str, object]] = [
    {"id": "mandya", "name": "Mandya", "division": "Mysuru", "lat": 12.5218, "lon": 76.8951},
    {"id": "mysuru", "name": "Mysuru", "division": "Mysuru", "lat": 12.2958, "lon": 76.6394},
    {"id": "bengaluru_rural", "name": "Bengaluru Rural", "division": "Bengaluru", "lat": 13.2846, "lon": 77.5960},
    {"id": "bengaluru_urban", "name": "Bengaluru Urban", "division": "Bengaluru", "lat": 12.9716, "lon": 77.5946},
    {"id": "dharwad", "name": "Dharwad", "division": "Belagavi", "lat": 15.4589, "lon": 75.0078},
    {"id": "belagavi", "name": "Belagavi", "division": "Belagavi", "lat": 15.8497, "lon": 74.4977},
    {"id": "raichur", "name": "Raichur", "division": "Kalaburagi", "lat": 16.2120, "lon": 77.3439},
    {"id": "kalaburagi", "name": "Kalaburagi", "division": "Kalaburagi", "lat": 17.3297, "lon": 76.8343},
    {"id": "hassan", "name": "Hassan", "division": "Mysuru", "lat": 13.0033, "lon": 76.1004},
    {"id": "tumakuru", "name": "Tumakuru", "division": "Bengaluru", "lat": 13.3379, "lon": 77.1173},
    {"id": "kolar", "name": "Kolar", "division": "Bengaluru", "lat": 13.1362, "lon": 78.1291},
    {"id": "chikkaballapura", "name": "Chikkaballapura", "division": "Bengaluru", "lat": 13.4355, "lon": 77.7315},
    {"id": "ramanagara", "name": "Ramanagara", "division": "Bengaluru", "lat": 12.7209, "lon": 77.2799},
    {"id": "chitradurga", "name": "Chitradurga", "division": "Bengaluru", "lat": 14.2251, "lon": 76.3980},
    {"id": "davanagere", "name": "Davanagere", "division": "Bengaluru", "lat": 14.4644, "lon": 75.9218},
    {"id": "shivamogga", "name": "Shivamogga", "division": "Bengaluru", "lat": 13.9299, "lon": 75.5681},
    {"id": "bagalkote", "name": "Bagalkote", "division": "Belagavi", "lat": 16.1691, "lon": 75.6615},
    {"id": "vijayapura", "name": "Vijayapura", "division": "Belagavi", "lat": 16.8302, "lon": 75.7100},
    {"id": "gadag", "name": "Gadag", "division": "Belagavi", "lat": 15.4315, "lon": 75.6355},
    {"id": "haveri", "name": "Haveri", "division": "Belagavi", "lat": 14.7951, "lon": 75.3991},
    {"id": "uttara_kannada", "name": "Uttara Kannada", "division": "Belagavi", "lat": 14.7956, "lon": 74.6869},
    {"id": "ballari", "name": "Ballari", "division": "Kalaburagi", "lat": 15.1394, "lon": 76.9214},
    {"id": "vijayanagara", "name": "Vijayanagara", "division": "Kalaburagi", "lat": 15.2689, "lon": 76.3909},
    {"id": "bidar", "name": "Bidar", "division": "Kalaburagi", "lat": 17.9104, "lon": 77.5199},
    {"id": "koppal", "name": "Koppal", "division": "Kalaburagi", "lat": 15.3455, "lon": 76.1548},
    {"id": "yadgir", "name": "Yadgir", "division": "Kalaburagi", "lat": 16.7702, "lon": 77.1376},
    {"id": "chamarajanagar", "name": "Chamarajanagar", "division": "Mysuru", "lat": 11.9261, "lon": 76.9437},
    {"id": "chikkamagaluru", "name": "Chikkamagaluru", "division": "Mysuru", "lat": 13.3161, "lon": 75.7720},
    {"id": "dakshina_kannada", "name": "Dakshina Kannada", "division": "Mysuru", "lat": 12.9141, "lon": 74.8560},
    {"id": "kodagu", "name": "Kodagu", "division": "Mysuru", "lat": 12.3375, "lon": 75.8069},
    {"id": "udupi", "name": "Udupi", "division": "Mysuru", "lat": 13.3409, "lon": 74.7421},
]

CROPS: list[OptionItem] = [
    OptionItem(id="general", label="General / All Crops"),
    OptionItem(id="ragi", label="Ragi (Finger Millet)"),
    OptionItem(id="paddy", label="Paddy (Rice)"),
    OptionItem(id="maize", label="Maize"),
    OptionItem(id="jowar", label="Jowar (Sorghum)"),
    OptionItem(id="wheat", label="Wheat"),
    OptionItem(id="chickpea", label="Chickpea (Bengal Gram)"),
    OptionItem(id="groundnut", label="Groundnut"),
    OptionItem(id="sunflower", label="Sunflower"),
    OptionItem(id="tomato", label="Tomato"),
    OptionItem(id="onion", label="Onion"),
    OptionItem(id="sugarcane", label="Sugarcane"),
    OptionItem(id="arecanut", label="Arecanut"),
    OptionItem(id="coffee", label="Coffee"),
]

CONTEXT_TYPES: list[OptionItem] = [
    OptionItem(id="crop_advisory", label="Crop Advisory"),
    OptionItem(id="pest_disease", label="Pest & Disease"),
    OptionItem(id="weather", label="Weather & Spraying"),
    OptionItem(id="schemes", label="Government Schemes"),
    OptionItem(id="service_status", label="Market / Service Status"),
    OptionItem(id="emergency", label="Emergency & Helplines"),
]

NORTH_KARNATAKA_DISTRICTS: set[str] = {
    "bagalkote",
    "ballari",
    "belagavi",
    "bidar",
    "dharwad",
    "gadag",
    "haveri",
    "kalaburagi",
    "koppal",
    "raichur",
    "vijayapura",
    "vijayanagara",
    "yadgir",
}

SOUTH_MALNAD_COASTAL_DISTRICTS: set[str] = {
    "bengaluru rural",
    "bengaluru urban",
    "chamarajanagar",
    "chikkaballapura",
    "chikkamagaluru",
    "chitradurga",
    "dakshina kannada",
    "davanagere",
    "hassan",
    "kodagu",
    "kolar",
    "mandya",
    "mysuru",
    "ramanagara",
    "shivamogga",
    "tumakuru",
    "udupi",
    "uttara kannada",
}
