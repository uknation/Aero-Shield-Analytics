from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import List, Optional
import os
import math

app = FastAPI(title="AeroShield Dust Mitigation API")

# Enable CORS for local React development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1. CORE DATA MODELS
class CalculatorInput(BaseModel):
    coverage: float  # Percentage of fleet equipped (0-100)
    mileage: float   # Average daily travel distance in km (20-300)
    pressure: float  # Spray misting pressure in bar (10-100)
    region: str      # 'corridor', 'central', 'north', 'south'

class CalculationOutput(BaseModel):
    baseline_pm10: float
    mitigated_pm10: float
    percent_reduction: float
    visibility_index: float
    avg_fuel_economy: float
    fuel_saved_liters: float
    co2_saved_tons: float

class TelemetryInput(BaseModel):
    velocity: float      # vehicle speed in km/h (30-110)
    shield_active: bool
    mist_pressure: float # water pressure in bar (10-100)

class TelemetryOutput(BaseModel):
    drag_coefficient: float
    drag_power_kw: float
    drag_power_hp: float
    reynolds_number: float
    misting_flow_rate: float
    trapping_efficiency: float

class RoiInput(BaseModel):
    fleet_size: int       # Number of trucks in fleet
    kit_cost: float       # Cost per unit in INR
    installation_cost: float # Installation cost per unit in INR
    diesel_price: float   # Diesel cost per liter in INR
    daily_mileage: float  # Average km traveled daily per truck

class RoiOutput(BaseModel):
    total_investment: float
    daily_savings_liters: float
    daily_savings_inr: float
    yearly_savings_inr: float
    payback_months: float
    yearly_co2_saved_tons: float

class ForecastInput(BaseModel):
    region: str
    traffic_surge: float  # -50% to +100%
    wind_speed: float     # km/h (0 to 50)
    humidity: float       # % (0 to 100)

class ForecastHour(BaseModel):
    hour: int
    aqi_baseline: int
    aqi_predicted: int

class ForecastOutput(BaseModel):
    forecast: List[ForecastHour]
    average_change_percent: float
    risk_level: str

class ReportInput(BaseModel):
    region: str
    coverage: float
    mileage: float
    pressure: float
    velocity: float
    shield_active: bool

# 2. DATA WAREHOUSE DATABASE
regions_db = {
    "corridor": {
        "id": "corridor",
        "name": "Raipur-Bhilai Corridor",
        "aqi": 245,
        "traffic": 15200,
        "emissions_rate": 2.5,
        "delay": 55,
        "industries": "Steel Mills, Cement Plants, Power, Coal Yards",
        "transit_density": "630 trucks/hour (peak)",
        "silt_load": "14.2 g/m² (high resuspension risk)",
        "pm_ratio": "3.1x (dominated by coarse road crustal dust)",
        "exposed_population": "~2.8 Million (Raipur, Bhilai, Durg cluster)",
        "health_impact": "+34% above state baseline",
        "aqi_trend": [180, 195, 210, 230, 245, 235, 190, 160, 145, 150, 165, 175, 180, 170, 165, 180, 190, 215, 230, 255, 270, 260, 220, 190]
    },
    "central": {
        "id": "central",
        "name": "Central Industrial Zone (Bilaspur-Korba)",
        "aqi": 190,
        "traffic": 8400,
        "emissions_rate": 1.9,
        "delay": 30,
        "industries": "Thermal Power, Coal Mines, Aluminium Smelters",
        "transit_density": "380 trucks/hour (peak)",
        "silt_load": "9.8 g/m² (moderate-high silt load)",
        "pm_ratio": "2.4x (mixed coal flyash and road dust)",
        "exposed_population": "~1.6 Million (Bilaspur, Korba, Raigarh)",
        "health_impact": "+22% above state baseline",
        "aqi_trend": [140, 155, 170, 185, 190, 180, 150, 130, 120, 125, 135, 140, 145, 135, 130, 140, 150, 165, 175, 195, 205, 195, 170, 150]
    },
    "north": {
        "id": "north",
        "name": "North Mining Zone (Surguja Area)",
        "aqi": 120,
        "traffic": 3800,
        "emissions_rate": 1.3,
        "delay": 15,
        "industries": "Open-cast Coal Mining, Bauxite Extraction",
        "transit_density": "160 trucks/hour (peak)",
        "silt_load": "5.4 g/m² (moderate silt load)",
        "pm_ratio": "1.8x (crustal mineral coal dust)",
        "exposed_population": "~0.9 Million (Ambikapur & mining towns)",
        "health_impact": "+12% above state baseline",
        "aqi_trend": [95, 105, 115, 120, 115, 105, 90, 80, 75, 78, 82, 85, 90, 85, 80, 85, 90, 100, 110, 125, 130, 120, 105, 95]
    },
    "south": {
        "id": "south",
        "name": "South Bastar Zone",
        "aqi": 55,
        "traffic": 1200,
        "emissions_rate": 0.5,
        "delay": 5,
        "industries": "Iron Ore Mining (Bailadila), Forestry, Cottage",
        "transit_density": "50 trucks/hour (peak)",
        "silt_load": "2.1 g/m² (low dust resuspension)",
        "pm_ratio": "1.1x (clean background, mineral particulates)",
        "exposed_population": "~1.2 Million (sparsely populated forest areas)",
        "health_impact": "Baseline state rate",
        "aqi_trend": [45, 48, 52, 55, 53, 49, 45, 40, 38, 39, 41, 43, 45, 43, 42, 44, 46, 49, 52, 57, 60, 56, 50, 46]
    }
}

# 3. CORE ENDPOINTS

@app.get("/api/regions")
def get_regions():
    return regions_db

@app.get("/api/regions/{region_id}")
def get_region_details(region_id: str):
    if region_id not in regions_db:
        raise HTTPException(status_code=404, detail="Region not found")
    return regions_db[region_id]

@app.post("/api/calculate", response_model=CalculationOutput)
def calculate_metrics(payload: CalculatorInput):
    region_id = payload.region
    if region_id not in regions_db:
        raise HTTPException(status_code=404, detail="Invalid region")
        
    region = regions_db[region_id]
    total_trucks = region["traffic"]
    emissions_rate = region["emissions_rate"]
    
    # Calculate trapping efficiency based on water pressure
    if payload.pressure <= 70:
        eff = 0.70 + ((payload.pressure - 10) / 60) * 0.24
    else:
        eff = 0.94 + ((payload.pressure - 70) / 30) * 0.02
        
    # PM10 Calculations (Tons/Day released in the regional network)
    baseline_pm10 = (total_trucks * payload.mileage * emissions_rate) / 100000
    mitigated_pm10 = baseline_pm10 * (1 - (payload.coverage / 100.0) * eff)
    percent_reduction = (payload.coverage / 100.0) * eff * 100
    
    # Visibility calculation
    visibility = 25.0 + (payload.coverage / 100.0) * 160.0 * (eff / 0.94)
    if region_id == "south":
        visibility = 280.0
    
    # Fuel economy calculations (Baseline is 2.8 km/L)
    baseline_fuel_economy = 2.80
    avg_fuel_economy = baseline_fuel_economy * (1 + 0.12 * (payload.coverage / 100.0))
    
    # Fuel saved (Liters/Day)
    equipped_trucks = total_trucks * (payload.coverage / 100.0)
    total_equipped_distance = equipped_trucks * payload.mileage
    fuel_saved_liters = total_equipped_distance * (1.0 / baseline_fuel_economy - 1.0 / avg_fuel_economy)
    
    # CO2 saved
    co2_saved_tons = (fuel_saved_liters * 2.68) / 1000
    
    return CalculationOutput(
        baseline_pm10=round(baseline_pm10, 2),
        mitigated_pm10=round(mitigated_pm10, 2),
        percent_reduction=round(percent_reduction, 1),
        visibility_index=round(visibility),
        avg_fuel_economy=round(avg_fuel_economy, 2),
        fuel_saved_liters=round(fuel_saved_liters, 1),
        co2_saved_tons=round(co2_saved_tons, 1)
    )

@app.post("/api/simulation/telemetry", response_model=TelemetryOutput)
def calculate_telemetry(payload: TelemetryInput):
    rho = 1.225  # kg/m3
    frontal_area = 8.5  # m2
    truck_length = 8.2  # m
    kinematic_viscosity = 1.56e-5  # m2/s
    
    v_mps = payload.velocity * (1000.0 / 3600.0)
    cd = 0.67 if payload.shield_active else 0.78
    
    drag_power_kw = (0.5 * rho * cd * frontal_area * (v_mps ** 3)) / 1000.0
    drag_power_hp = drag_power_kw * 1.34102
    reynolds_number = (v_mps * truck_length) / kinematic_viscosity
    
    misting_flow = 0.0
    if payload.shield_active:
        misting_flow = (payload.mist_pressure / 70.0) * 4.8
        
    eff = 0.0
    if payload.shield_active:
        if payload.mist_pressure <= 70:
            eff = 0.70 + ((payload.mist_pressure - 10) / 60) * 0.24
        else:
            eff = 0.94 + ((payload.mist_pressure - 70) / 30) * 0.02
            
    return TelemetryOutput(
        drag_coefficient=cd,
        drag_power_kw=round(drag_power_kw, 2),
        drag_power_hp=round(drag_power_hp, 2),
        reynolds_number=round(reynolds_number, 0),
        misting_flow_rate=round(misting_flow, 2),
        trapping_efficiency=round(eff * 100, 1)
    )

# 4. CAPEX/OPEX ROI ENGINE
@app.post("/api/roi", response_model=RoiOutput)
def calculate_roi(payload: RoiInput):
    if payload.fleet_size <= 0:
        raise HTTPException(status_code=400, detail="Fleet size must be greater than zero")
        
    # CapEx investment
    total_investment = payload.fleet_size * (payload.kit_cost + payload.installation_cost)
    
    # Fuel savings calculations
    baseline_fuel_economy = 2.80
    economy_improvement = 0.12 # 12% improvement with boat-tail
    new_fuel_economy = baseline_fuel_economy * (1 + economy_improvement)
    
    # Daily fuel used under baseline vs mitigated
    total_daily_distance = payload.fleet_size * payload.daily_mileage
    baseline_fuel_liters = total_daily_distance / baseline_fuel_economy
    new_fuel_liters = total_daily_distance / new_fuel_economy
    
    daily_savings_liters = baseline_fuel_liters - new_fuel_liters
    daily_savings_inr = daily_savings_liters * payload.diesel_price
    yearly_savings_inr = daily_savings_inr * 365
    
    # ROI Payback Period in months
    # payback = Investment / (Yearly Savings / 12)
    if yearly_savings_inr > 0:
        payback_months = total_investment / (yearly_savings_inr / 12.0)
    else:
        payback_months = 999.0
        
    yearly_co2_saved_tons = (daily_savings_liters * 365 * 2.68) / 1000
    
    return RoiOutput(
        total_investment=round(total_investment, 2),
        daily_savings_liters=round(daily_savings_liters, 1),
        daily_savings_inr=round(daily_savings_inr, 2),
        yearly_savings_inr=round(yearly_savings_inr, 2),
        payback_months=round(payback_months, 1),
        yearly_co2_saved_tons=round(yearly_co2_saved_tons, 1)
    )

# 5. PREDICTIVE ML AQI FORECAST ENGINE
@app.post("/api/forecast", response_model=ForecastOutput)
def generate_aqi_forecast(payload: ForecastInput):
    region_id = payload.region
    if region_id not in regions_db:
        raise HTTPException(status_code=404, detail="Invalid region")
        
    region = regions_db[region_id]
    current_aqi = region["aqi"]
    
    # Regression simulator coefficients
    # AQI baseline trend for next 12 hours starting at 17:00 (peak hour)
    hours = [17, 18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4]
    
    # Base coefficients mapping traffic fluctuations
    base_modifiers = [1.0, 1.05, 1.12, 1.18, 1.25, 1.22, 1.15, 1.08, 0.98, 0.92, 0.88, 0.82]
    
    forecast_list = []
    total_change = 0.0
    
    for idx, hour in enumerate(hours):
        base_aqi = int(current_aqi * base_modifiers[idx])
        
        # Traffic surge modifier
        traffic_effect = 1.0 + (payload.traffic_surge / 100.0) * 0.40
        
        # Wind speed dispersion modifier (higher wind speed disperses PM dust)
        # Baseline wind speed is 10 km/h. For every km/h above 10, AQI drops 1.2%
        wind_effect = 1.0 - (payload.wind_speed - 10) * 0.012
        wind_effect = max(0.6, min(1.3, wind_effect)) # limit boundaries
        
        # Humidity modifier (high humidity causes heavy particles to settle, lowering AQI)
        # Baseline humidity is 50%. Above 50%, AQI drops slightly
        humidity_effect = 1.0 - (payload.humidity - 50) * 0.003
        humidity_effect = max(0.8, min(1.15, humidity_effect))
        
        predicted_aqi = int(base_aqi * traffic_effect * wind_effect * humidity_effect)
        predicted_aqi = max(20, predicted_aqi) # clean air floor limit
        
        forecast_list.append(ForecastHour(
            hour=hour,
            aqi_baseline=base_aqi,
            aqi_predicted=predicted_aqi
        ))
        
        total_change += (predicted_aqi - base_aqi) / base_aqi
        
    avg_change = (total_change / len(hours)) * 100
    
    # Assess risk level
    final_pred_aqi = forecast_list[4].aqi_predicted # look at 9 PM peak
    if final_pred_aqi >= 200:
        risk = "CRITICAL (Severe respiratory alert)"
    elif final_pred_aqi >= 120:
        risk = "HIGH (Sensitive groups warning)"
    elif final_pred_aqi >= 80:
        risk = "MODERATE (Acceptable silt concentration)"
    else:
        risk = "CLEAN (Safe background level)"
        
    return ForecastOutput(
        forecast=forecast_list,
        average_change_percent=round(avg_change, 1),
        risk_level=risk
    )

@app.post("/api/report")
def generate_report(payload: ReportInput):
    calc_input = CalculatorInput(
        coverage=payload.coverage,
        mileage=payload.mileage,
        pressure=payload.pressure,
        region=payload.region
    )
    metrics = calculate_metrics(calc_input)
    region_name = regions_db[payload.region]["name"]
    
    html_content = f"""
    <div style="font-family: Arial, sans-serif; color: #333; max-width: 800px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px; box-shadow: 0 0 10px rgba(0,0,0,0.1);">
        <div style="text-align: center; border-bottom: 2px solid #00F0FF; padding-bottom: 10px; margin-bottom: 20px;">
            <h1 style="color: #0B132B; margin: 0;">AeroShield Dust Mitigation Diagnostic Report</h1>
            <p style="color: #666; margin: 5px 0 0 0;">Heavy Fleet Environment Assessment Portal - Raipur-Bhilai Transit Route</p>
        </div>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
            <div>
                <h3 style="color: #1C2541; margin-top: 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Fleet Configurations</h3>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr><td style="padding: 5px 0; color: #666;">Selected Target Region:</td><td style="font-weight: bold; text-align: right;">{region_name}</td></tr>
                    <tr><td style="padding: 5px 0; color: #666;">AeroShield Coverage Rate:</td><td style="font-weight: bold; text-align: right;">{payload.coverage}%</td></tr>
                    <tr><td style="padding: 5px 0; color: #666;">Avg Daily Truck Mileage:</td><td style="font-weight: bold; text-align: right;">{payload.mileage} km</td></tr>
                    <tr><td style="padding: 5px 0; color: #666;">Misting Pump Operating Pressure:</td><td style="font-weight: bold; text-align: right;">{payload.pressure} bar</td></tr>
                </table>
            </div>
            <div>
                <h3 style="color: #1C2541; margin-top: 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Aerodynamic Constants</h3>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr><td style="padding: 5px 0; color: #666;">Simulation Velocity:</td><td style="font-weight: bold; text-align: right;">{payload.velocity} km/h</td></tr>
                    <tr><td style="padding: 5px 0; color: #666;">System Shielding status:</td><td style="font-weight: bold; text-align: right; color: {"#00FF87" if payload.shield_active else "#FF3B30"};">{"ACTIVE" if payload.shield_active else "INACTIVE"}</td></tr>
                    <tr><td style="padding: 5px 0; color: #666;">Baseline drag coefficient:</td><td style="font-weight: bold; text-align: right;">0.78 Cd</td></tr>
                    <tr><td style="padding: 5px 0; color: #666;">AeroShield Drag Coefficient:</td><td style="font-weight: bold; text-align: right;">0.67 Cd (-14.1%)</td></tr>
                </table>
            </div>
        </div>

        <h3 style="color: #1C2541; border-bottom: 1px solid #eee; padding-bottom: 5px; margin-top: 25px;">Environmental & Traffic Impact Calculations</h3>
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
            <thead>
                <tr style="background-color: #f5f5f5;">
                    <th style="padding: 10px; border: 1px solid #ddd; text-align: left;">Evaluated Parameter</th>
                    <th style="padding: 10px; border: 1px solid #ddd; text-align: center;">Original Baseline</th>
                    <th style="padding: 10px; border: 1px solid #ddd; text-align: center;">Post Mitigation</th>
                    <th style="padding: 10px; border: 1px solid #ddd; text-align: center;">Net Delta Change</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">Aggregate PM10 Released</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #d32f2f;">{metrics.baseline_pm10} Tons/Day</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c; font-weight: bold;">{metrics.mitigated_pm10} Tons/Day</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c; font-weight: bold;">-{metrics.percent_reduction}% dust load</td>
                </tr>
                <tr>
                    <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">Transit Corridor Visibility</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center;">25 meters</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c; font-weight: bold;">{metrics.visibility_index} meters</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c;">+{int(metrics.visibility_index - 25)}m improvement</td>
                </tr>
                <tr>
                    <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">Fleet Avg Fuel Economy</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center;">2.80 km/L</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c; font-weight: bold;">{metrics.avg_fuel_economy} km/L</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c;">+{round(((metrics.avg_fuel_economy - 2.8)/2.8)*100, 1)}% economy lift</td>
                </tr>
                <tr>
                    <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">Daily Fuel Saved</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center;">0.0 Liters</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c; font-weight: bold;">{metrics.fuel_saved_liters:,.1f} Liters</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c;">{metrics.fuel_saved_liters:,.1f} L/day savings</td>
                </tr>
                <tr style="background-color: #e8f5e9;">
                    <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold; color: #2e7d32;">Total Daily CO₂ Abatement</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #2e7d32;">0.0 Tons</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; font-weight: bold; color: #2e7d32;">{metrics.co2_saved_tons} Tons</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; font-weight: bold; color: #2e7d32;">-{metrics.co2_saved_tons} Tons CO₂/day</td>
                </tr>
            </tbody>
        </table>
        
        <div style="margin-top: 25px; font-size: 11px; color: #777; border-top: 1px solid #eee; padding-top: 10px; text-align: center;">
            Report compiled by AeroShield Analytics Engine. Powered by FastAPI.
            <br><em>Valid for verification under the Chhattisgarh Pollution Control Board highway directives.</em>
        </div>
    </div>
    """
    return {"html": html_content}

# 6. DYNAMIC STATIC FILES MOUNT & ROOT (Place at the bottom to avoid route collisions)
if os.path.exists("./dist"):
    # Mount build assets
    app.mount("/assets", StaticFiles(directory="./dist/assets"), name="assets")
    
    @app.get("/")
    def serve_frontend_root():
        return FileResponse("./dist/index.html")

    # SPA routing catch-all: redirects any unknown route to index.html so React Router works
    @app.get("/{full_path:path}")
    def serve_frontend_catch_all(full_path: str):
        # Ignore API route requests to prevent returning index.html for dead API requests
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        return FileResponse("./dist/index.html")
