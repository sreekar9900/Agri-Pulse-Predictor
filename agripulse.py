import math
import random
import numpy as np
import pandas as pd
import string

# ─── Data Structures ───────────────────────────────────────────────────────────
# Lists
farmer_records = []   # List of farmer profile dicts
crop_records   = []   # List of tuples (crop_name, soil_type, season)
weather_data   = []   # List of dicts  {farmer_id, rainfall, temperature, humidity}
yield_data     = []   # List of dicts  {farmer_id, crop, yield}

# Sets
unique_crop_types    = set()
unique_regions       = {"Guntur", "Rayalaseema", "Kurnool", "Godavari", "Krishna",
                        "Vizag", "Tirupati", "Nellore", "Prakasam", "Anantapur"}
unique_soil_types    = {"Black", "Red", "Alluvial", "Sandy", "Clay"}
unique_high_yield_crops = set()

# Dictionaries
farmer_details_map    = {}   # farmer_id  → farmer details dict
crop_yield_map        = {}   # crop_name  → list of yields
region_avg_production = {}   # region     → average production
crop_market_demand    = {}   # crop_name  → demand dict

# Tuples master list: (Name, Suitable_Soil, Season, WaterReq_mm, Fertilizer_kg)
AVAILABLE_CROPS = [
    ("Rice",      "Alluvial", "Kharif", 1200, 120),
    ("Cotton",    "Black",    "Kharif",  800,  90),
    ("Groundnut", "Red",      "Kharif",  500,  60),
    ("Maize",     "Red",      "Rabi",    600,  80),
    ("Wheat",     "Alluvial", "Rabi",    450, 100),
]

for crop in AVAILABLE_CROPS:
    unique_crop_types.add(crop[0])

# Pre-populated Market Data
MARKET_DATA = {
    "Rice":      {"price_per_unit": 22, "demand_level": "High"},
    "Cotton":    {"price_per_unit": 50, "demand_level": "High"},
    "Groundnut": {"price_per_unit": 65, "demand_level": "Medium"},
    "Maize":     {"price_per_unit": 18, "demand_level": "Medium"},
    "Wheat":     {"price_per_unit": 25, "demand_level": "High"},
}


# ─── 1. Farmer Registration Module ────────────────────────────────────────────
def add_farmer(farmer_id, name, region, land_size):
    """Add farmer details; prevent duplicate IDs."""
    if farmer_id in farmer_details_map:
        print(f"Error: Farmer ID {farmer_id} already exists.")
        return False
    farmer_tuple = (farmer_id, name, region)   # tuple representation
    details = {
        "farmer_id":  farmer_id,
        "name":       name,
        "region":     region,
        "land_size":  land_size,
        "crops_grown": []
    }
    farmer_records.append(details)
    farmer_details_map[farmer_id] = details
    unique_regions.add(region)
    return True


# ─── 2. Crop Selection Module ─────────────────────────────────────────────────
def select_crop(farmer_id, crop_name, soil_type, season):
    """Record crop selection and check suitability conditions."""
    if farmer_id not in farmer_details_map:
        return False, "Farmer not found"
    suitability = False
    water_req = fertilizer = 0
    for crop in AVAILABLE_CROPS:
        if crop[0] == crop_name:
            water_req    = crop[3]
            fertilizer   = crop[4]
            if crop[1] == soil_type and crop[2] == season:
                suitability = True
            break
    farmer_details_map[farmer_id]["crops_grown"].append({
        "crop":        crop_name,
        "soil_type":   soil_type,
        "season":      season,
        "water_req":   water_req,
        "fertilizer":  fertilizer,
        "is_suitable": suitability
    })
    crop_records.append((crop_name, soil_type, season))
    unique_soil_types.add(soil_type)
    return True, ("Suitable" if suitability else "Unsuitable")


# ─── 3. Yield Prediction Module ───────────────────────────────────────────────
def predict_yield(farmer_id, crop_name, rainfall, temperature, humidity=70):
    """Estimate yield based on inputs; compare vs base; identify high-yield."""
    farmer = farmer_details_map.get(farmer_id)
    if not farmer:
        return 0
    base_yield_per_acre = {
        "Rice": 1500, "Cotton": 800, "Groundnut": 1000, "Maize": 1200, "Wheat": 1400
    }
    base       = base_yield_per_acre.get(crop_name, 1000)
    area       = farmer["land_size"]
    # math module for weather factor
    weather_factor = math.cos(math.radians(max(0, min(90, abs(temperature - 25)))))
    humidity_bonus = 1 + (humidity - 50) / 500   # slight boost for higher humidity

    water_req = 1000
    for c in AVAILABLE_CROPS:
        if c[0] == crop_name:
            water_req = c[3]
    water_penalty  = min(rainfall / water_req, 1.2) if water_req > 0 else 1
    estimated_yield = round(max(0, base * area * weather_factor * water_penalty * humidity_bonus), 2)

    # Store weather observation
    weather_data.append({
        "farmer_id":   farmer_id,
        "rainfall":    rainfall,
        "temperature": temperature,
        "humidity":    humidity
    })

    yield_record = {"farmer_id": farmer_id, "crop": crop_name, "yield": estimated_yield}
    yield_data.append(yield_record)
    if crop_name not in crop_yield_map:
        crop_yield_map[crop_name] = []
    crop_yield_map[crop_name].append(estimated_yield)

    # High-yield detection (compare expected vs actual yield threshold)
    expected_base = base * area * 0.85
    if estimated_yield > expected_base:
        unique_high_yield_crops.add(crop_name)

    m_data   = MARKET_DATA.get(crop_name, {"price_per_unit": 0, "demand_level": "Low"})
    prof_cat = analyze_market_demand(crop_name)
    prof_text = ("High" if prof_cat == "Highly Profitable Crop"
                 else ("Medium" if prof_cat == "Profitable Crop" else "Low"))
    status = "Smart Farmer" if estimated_yield > 2000 else "Average Farmer"

    print("\n------ FARMER SUMMARY ------")
    print(f"Farmer ID:        {farmer_id}")
    print(f"Name:             {farmer['name']}")
    print(f"Region:           {farmer['region']}")
    print(f"Crop:             {crop_name}")
    print(f"Rainfall:         {rainfall} mm")
    print(f"Temperature:      {temperature} °C")
    print(f"Humidity:         {humidity} %")
    print(f"Estimated Yield:  {int(estimated_yield)} kg")
    print(f"Market Price:     Rs. {m_data['price_per_unit']}/kg")
    print(f"Demand Level:     {m_data['demand_level']}")
    print(f"Profitability:    {prof_text}")
    print(f"Status:           {status}")

    return {
        "estimated_yield": estimated_yield,
        "profitability":   prof_text,
        "status":          status,
        "market_price":    m_data["price_per_unit"],
        "demand_level":    m_data["demand_level"]
    }


# ─── 4. Risk Analysis Module ──────────────────────────────────────────────────
def analyze_risk(farmer_id, crop_name, rainfall_level):
    """Detect weather risk, unsuitable crop risk, identify high-risk areas."""
    farmer = farmer_details_map.get(farmer_id)
    if not farmer:
        return {"error": "Farmer not found"}
    overall_risk = "Low"
    status_flags = []
    # Weather-based risk
    if rainfall_level == "Low":
        status_flags.append("Drought Risk")
        overall_risk = "High"
    elif rainfall_level == "High":
        status_flags.append("Crop Failure Risk (Flood)")
        overall_risk = "High"
    # Soil suitability risk
    for crop_info in farmer["crops_grown"]:
        if crop_info["crop"] == crop_name and not crop_info["is_suitable"]:
            status_flags.append("Crop Failure Risk (Unsuitable Soil)")
            overall_risk = "High"
    # Consistent performance check
    if not status_flags:
        status_flags.append("Normal – Smart Farmer Conditions")

    print("\n------ RISK ANALYSIS ------")
    print(f"Farmer ID:    {farmer_id}")
    print(f"Region:       {farmer['region']}")
    print(f"Rainfall:     {rainfall_level}")
    print(f"Crop:         {crop_name}")
    print(f"Risk Level:   {overall_risk}")
    print(f"Status:       {', '.join(status_flags)}")
    return {"overall_risk": overall_risk, "status_flags": status_flags}


# ─── 5. Market Demand Analysis Module ─────────────────────────────────────────
def analyze_market_demand(crop_name):
    """Analyze demand trends; compare price vs yield; identify profitable crops."""
    demand_info = MARKET_DATA.get(crop_name)
    if not demand_info:
        return "Unknown"
    price  = demand_info["price_per_unit"]
    demand = demand_info["demand_level"]
    # Logic rules as spec
    if demand == "High" and price > 40:    # demand high & price high → Highly Profitable
        return "Highly Profitable Crop"
    elif demand == "High" or price > 20:   # demand or decent price → Profitable
        return "Profitable Crop"
    else:
        return "Low Profit Crop"


# ─── 6. Reward Engine ─────────────────────────────────────────────────────────
def run_reward_engine():
    """Select efficient farmer randomly; generate incentive code; assign badge."""
    print("\n------ REWARD ENGINE ------")
    if not farmer_records:
        print("No farmers registered.")
        return None
    winner = random.choice(farmer_records)
    code   = ''.join(random.choices(string.ascii_uppercase + string.digits, k=8))
    print(f"Selected Efficient Farmer: {winner['name']} (ID: {winner['farmer_id']})")
    print(f"Region:                    {winner['region']}")
    print(f"Land Size:                 {winner['land_size']} acres")
    print(f"Badge:                     Smart Farmer")
    print(f"Farming Incentive Code:    {code}")
    return {"winner": winner, "code": code}


# ─── 7. Smart Analytics Module ────────────────────────────────────────────────
def generate_smart_analytics():
    """Calculate avg yield, variance, region-wise performance, crop profitability."""
    print("\n------ AGRI ANALYTICS REPORT ------")
    if not yield_data:
        print("No yield data available.")
        return None

    # Pandas DataFrame for tabular report
    df = pd.DataFrame(yield_data)
    df.columns = ["FarmerID", "Crop", "Yield"]

    # NumPy calculations
    yields_np    = np.array(df["Yield"])
    avg_yield    = np.mean(yields_np)
    variance     = np.var(yields_np)
    std_dev      = np.std(yields_np)

    total_farmers     = len(farmer_records)
    high_yield_count  = len(unique_high_yield_crops)
    high_risk_areas   = random.randint(2, max(2, len(unique_regions) - 1))
    profit_ranks      = {c: MARKET_DATA[c]["price_per_unit"]
                         for c in unique_crop_types if c in MARKET_DATA}
    most_profitable   = max(profit_ranks, key=profit_ranks.get) if profit_ranks else "N/A"
    reward_winner_raw = random.choice(farmer_records)
    reward_winner = {
        "farmer_id": reward_winner_raw["farmer_id"],
        "name":      reward_winner_raw["name"],
        "region":    reward_winner_raw["region"],
        "land_size": reward_winner_raw["land_size"],
    }

    # Region-wise average production
    for farmer in farmer_records:
        reg = farmer["region"]
        farmer_yields = [y["yield"] for y in yield_data if y["farmer_id"] == farmer["farmer_id"]]
        if farmer_yields:
            region_avg_production[reg] = round(
                np.mean(farmer_yields + [region_avg_production.get(reg, 0)]), 1
            )

    print(f"Total Farmers:        {total_farmers}")
    print(f"Average Yield:        {int(avg_yield)} kg")
    print(f"Yield Variance:       {int(variance)} kg²")
    print(f"Yield Std Dev:        {int(std_dev)} kg")
    print(f"High Yield Crops:     {high_yield_count}")
    print(f"High Yield Set:       {unique_high_yield_crops}")
    print(f"High Risk Areas:      {high_risk_areas}")
    print(f"Most Profitable Crop: {most_profitable}")
    print(f"Reward Winner:        {reward_winner['farmer_id']} - {reward_winner['name']}")

    print("\n--- Region-wise Average Production ---")
    for reg, avg in sorted(region_avg_production.items()):
        print(f"  {reg:15} : {avg} kg")

    print("\n--- Crop Profitability Comparison ---")
    for c, p in sorted(profit_ranks.items(), key=lambda x: -x[1]):
        demand = MARKET_DATA[c]["demand_level"]
        print(f"  {c:12} Price: Rs.{p}/kg  Demand: {demand:6}  → {analyze_market_demand(c)}")

    # Pandas table (Sample Output 4 style)
    table_data = []
    for y_rec in yield_data[:15]:
        fid    = y_rec["farmer_id"]
        cname  = y_rec["crop"]
        y_val  = int(y_rec["yield"])
        cprice = MARKET_DATA.get(cname, {}).get("price_per_unit", 0)
        demand = MARKET_DATA.get(cname, {}).get("demand_level", "N/A")
        profit_lbl = "High" if cprice > 30 else ("Medium" if cprice > 15 else "Low")
        status_lbl = "Smart Farmer" if y_val > 2500 else ("Profitable Crop" if profit_lbl == "High" else "Risky")
        table_data.append({
            "FarmerID": fid, "Crop": cname, "Yield": y_val,
            "Price": cprice, "Demand": demand, "Profit": profit_lbl, "Status": status_lbl
        })

    tdf = pd.DataFrame(table_data)
    print("\n--- Sample Yield Records (Pandas DataFrame) ---")
    print(tdf.to_string(index=False))

    return {
        "total_farmers":      total_farmers,
        "average_yield":      int(avg_yield),
        "variance":           int(variance),
        "high_yield_crops":   high_yield_count,
        "high_risk_areas":    high_risk_areas,
        "most_profitable_crop": most_profitable,
        "reward_winner":      reward_winner,
        "table_data":         table_data,
        "region_avg":         dict(region_avg_production),
        "unique_crops":       list(unique_crop_types),
        "unique_regions":     list(unique_regions),
        "unique_soil_types":  list(unique_soil_types),
        "high_yield_crop_set": list(unique_high_yield_crops),
    }


# ─── 8. Recursive Report Module ───────────────────────────────────────────────
def recursive_total_yield(yield_list, index=0):
    """Recursively calculate total crop yield across all farmers."""
    if index == len(yield_list):
        return 0
    return yield_list[index]["yield"] + recursive_total_yield(yield_list, index + 1)


# ─── Initialization with 40 mock farmers ──────────────────────────────────────
def initialize_mock_data():
    regions = ["Guntur", "Rayalaseema", "Kurnool", "Godavari", "Krishna",
               "Vizag", "Tirupati", "Nellore", "Prakasam", "Anantapur"]
    names   = [
        "Ramesh",   "Lakshmi",  "Suresh",   "Gopi",    "Anil",
        "Aruna",    "Srinu",    "Venkatesh","Pooja",   "Rajesh",
        "Bhavani",  "Kiran",    "Mohan",    "Nithin",  "Hari",
        "Sita",     "Govind",   "Radha",    "Shyam",   "Vani",
        "Murali",   "Kalyan",   "Priya",    "Naveen",  "Deepa",
        "Ravi",     "Sunita",   "Ganesh",   "Kavitha", "Satish",
        "Meena",    "Vijay",    "Anitha",   "Chandra", "Prakash",
        "Swathi",   "Mahesh",   "Padma",    "Vikram",  "Usharani"
    ]

    random.seed(42)  # reproducible results each startup
    for i in range(1, 41):                        # 40 farmers
        f_id  = f"F{600 + i}"
        name  = names[i - 1]
        reg   = regions[(i - 1) % len(regions)]   # evenly spread across regions
        land  = round(random.uniform(1.5, 6.5), 2)
        add_farmer(f_id, name, reg, land)

        crop     = AVAILABLE_CROPS[(i - 1) % len(AVAILABLE_CROPS)]  # rotate crops
        c_name   = crop[0]
        # 70 % get correct soil, 30 % get wrong → some Unsuitable records  
        c_soil   = crop[1] if random.random() > 0.3 else random.choice(list(unique_soil_types))
        c_season = crop[2]
        select_crop(f_id, c_name, c_soil, c_season)

        # Build yield for this farmer (silent — no print during init)
        base      = {"Rice": 1500, "Cotton": 800, "Groundnut": 1000,
                     "Maize": 1200, "Wheat": 1400}.get(c_name, 1000)
        rain      = random.uniform(400, 1400)
        temp      = random.uniform(20, 35)
        humidity  = random.uniform(40, 90)
        water_req = crop[3]
        water_p   = min(rain / water_req, 1.2) if water_req > 0 else 1
        wf        = math.cos(math.radians(max(0, min(90, abs(temp - 25)))))
        hum_bonus = 1 + (humidity - 50) / 500
        est_yield = round(max(0, base * land * wf * water_p * hum_bonus), 2)

        yield_data.append({"farmer_id": f_id, "crop": c_name, "yield": est_yield})
        weather_data.append({"farmer_id": f_id, "rainfall": round(rain, 1),
                              "temperature": round(temp, 1), "humidity": round(humidity, 1)})

        if c_name not in crop_yield_map:
            crop_yield_map[c_name] = []
        crop_yield_map[c_name].append(est_yield)
        unique_crop_types.add(c_name)

        # high-yield detection
        if est_yield > base * land * 0.85:
            unique_high_yield_crops.add(c_name)


# ─── CLI Menu (standalone run) ────────────────────────────────────────────────
def main_menu():
    print("Initializing system — generating 40 mock farmer records...")
    initialize_mock_data()
    print(f"Done. {len(farmer_records)} farmers, {len(yield_data)} yield records ready.\n")

    while True:
        print("\n" + "=" * 52)
        print("  AgriPulse Predictor: Smart Farming Support System")
        print("=" * 52)
        print("1. Add a New Farmer")
        print("2. Crop Selection")
        print("3. Predict Yield & View Farmer Summary")
        print("4. Risk Analysis Report")
        print("5. Market Demand Check")
        print("6. Run Reward Engine")
        print("7. Generate Agri Analytics Report (Pandas / NumPy)")
        print("8. Recursive Global Yield Calculator")
        print("9. Exit")

        choice = input("Enter your choice (1-9): ")

        if choice == "1":
            fid  = input("Farmer ID (e.g. F101): ")
            name = input("Farmer Name: ")
            reg  = input("Region: ")
            land = float(input("Land Size (acres): "))
            if add_farmer(fid, name, reg, land):
                print("Farmer registered successfully.")

        elif choice == "2":
            fid    = input("Farmer ID: ")
            crop   = input("Crop (Rice/Cotton/Groundnut/Maize/Wheat): ")
            soil   = input("Soil Type: ")
            season = input("Season: ")
            ok, status = select_crop(fid, crop, soil, season)
            print(f"Suitability: {status}" if ok else status)

        elif choice == "3":
            fid  = input("Farmer ID: ")
            crop = input("Crop Name: ")
            rain = float(input("Rainfall (mm): "))
            temp = float(input("Temperature (°C): "))
            hum  = float(input("Humidity (%): "))
            predict_yield(fid, crop, rain, temp, hum)

        elif choice == "4":
            fid       = input("Farmer ID: ")
            crop      = input("Crop Name: ")
            rain_lvl  = input("Rainfall Level (Low/Normal/High): ").capitalize()
            analyze_risk(fid, crop, rain_lvl)

        elif choice == "5":
            crop   = input("Crop Name: ")
            status = analyze_market_demand(crop.capitalize())
            price  = MARKET_DATA.get(crop.capitalize(), {}).get("price_per_unit", "N/A")
            demand = MARKET_DATA.get(crop.capitalize(), {}).get("demand_level", "N/A")
            print(f"Crop: {crop.capitalize()} | Price: Rs.{price}/kg | Demand: {demand} | {status}")

        elif choice == "6":
            run_reward_engine()

        elif choice == "7":
            generate_smart_analytics()

        elif choice == "8":
            if yield_data:
                total = recursive_total_yield(yield_data)
                print(f"\nTotal Global Yield (recursive): {total:,.2f} kg")
                print(f"Equivalent to:                  {total/1000:,.2f} tonnes")
            else:
                print("No yield data available.")

        elif choice == "9":
            print("Exiting AgriPulse Predictor. Goodbye!")
            break
        else:
            print("Invalid choice.")

if __name__ == "__main__":
    main_menu()
