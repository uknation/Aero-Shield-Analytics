import React, { useState, useEffect, useRef } from 'react';

// Static fallbacks for robust local rendering when API server is loading/offline
const regionsStatic = {
  corridor: {
    id: "corridor",
    name: "Raipur-Bhilai Corridor",
    aqi: 245,
    traffic: 15200,
    emissions_rate: 2.5,
    delay: 55,
    industries: "Steel Mills, Cement Plants, Power, Coal Yards",
    transit_density: "630 trucks/hour (peak)",
    silt_load: "14.2 g/m² (high resuspension risk)",
    pm_ratio: "3.1x (dominated by coarse road crustal dust)",
    exposed_population: "~2.8 Million (Raipur, Bhilai, Durg cluster)",
    health_impact: "+34% above state baseline",
    aqi_trend: [180, 195, 210, 230, 245, 235, 190, 160, 145, 150, 165, 175, 180, 170, 165, 180, 190, 215, 230, 255, 270, 260, 220, 190]
  },
  central: {
    id: "central",
    name: "Central Industrial Zone",
    aqi: 190,
    traffic: 8400,
    emissions_rate: 1.9,
    delay: 30,
    industries: "Thermal Power, Coal Mines, Aluminium Smelters",
    transit_density: "380 trucks/hour (peak)",
    silt_load: "9.8 g/m² (moderate-high silt load)",
    pm_ratio: "2.4x (mixed coal flyash and road dust)",
    exposed_population: "~1.6 Million (Bilaspur, Korba, Raigarh)",
    health_impact: "+22% above state baseline",
    aqi_trend: [140, 155, 170, 185, 190, 180, 150, 130, 120, 125, 135, 140, 145, 135, 130, 140, 150, 165, 175, 195, 205, 195, 170, 150]
  },
  north: {
    id: "north",
    name: "North Mining Zone",
    aqi: 120,
    traffic: 3800,
    emissions_rate: 1.3,
    delay: 15,
    industries: "Open-cast Coal Mining, Bauxite Extraction",
    transit_density: "160 trucks/hour (peak)",
    silt_load: "5.4 g/m² (moderate silt load)",
    pm_ratio: "1.8x (crustal mineral coal dust)",
    exposed_population: "~0.9 Million (Ambikapur & mining towns)",
    health_impact: "+12% above state baseline",
    aqi_trend: [95, 105, 115, 120, 115, 105, 90, 80, 75, 78, 82, 85, 90, 85, 80, 85, 90, 100, 110, 125, 130, 120, 105, 95]
  },
  south: {
    id: "south",
    name: "South Bastar Zone",
    aqi: 55,
    traffic: 1200,
    emissions_rate: 0.5,
    delay: 5,
    industries: "Iron Ore Mining (Bailadila), Forestry, Cottage",
    transit_density: "50 trucks/hour (peak)",
    silt_load: "2.1 g/m² (low dust resuspension)",
    pm_ratio: "1.1x (clean background, mineral particulates)",
    exposed_population: "~1.2 Million (sparsely populated forest areas)",
    health_impact: "Baseline state rate",
    aqi_trend: [45, 48, 52, 55, 53, 49, 45, 40, 38, 39, 41, 43, 45, 43, 42, 44, 46, 49, 52, 57, 60, 56, 50, 46]
  }
};

const materialsDb = {
  boattail: {
    name: "CFRP Aerodynamic Boat-Tail",
    tag: "Drag Reduction",
    desc: "Carbon-Fiber Reinforced Polymer structural tail panel mounted at the rear of heavy vehicles. Smooths turbulent boundary layers, preventing vacuum wake formation that sucks road dust into the atmosphere.",
    specs: [
      { lbl: "Material Composition", val: "CFRP (Aerospace grade)" },
      { lbl: "Drag Reduction", val: "12% - 15% Cd drop" },
      { lbl: "Unit Weight", val: "42 kg" },
      { lbl: "Est. Lifetime", val: "10+ Years" }
    ]
  },
  nozzles: {
    name: "70-Bar Ruby Misting Nozzles",
    tag: "Dust Agglomeration",
    desc: "Micro-aperture ruby insert nozzles delivering high-pressure atomized mist. Generates 5-10 micron droplets matching the size of PM2.5/PM10 dust, causing immediate coalescence and precipitation.",
    specs: [
      { lbl: "Nozzle Core", val: "Ruby Insert (0.15mm orifice)" },
      { lbl: "Water Pressure", val: "70 Bar (Operating)" },
      { lbl: "Droplet Diameter", val: "7.5 microns" },
      { lbl: "Flow Rate", val: "0.08 L/min per nozzle" }
    ]
  },
  electro: {
    name: "Electrostatic Precipitation Bar",
    tag: "Particulate Charge",
    desc: "Corona-discharge electrode arrays mounted in the tail assembly. Generates a negative ionization field, charging airborne dust particles and forcing them to ground/precipitate into the hopper system.",
    specs: [
      { lbl: "Supply Voltage", val: "12 - 15 kV DC" },
      { lbl: "Power Consumption", val: "45 Watts" },
      { lbl: "Ion Emission rate", val: "2.8x10¹⁰ ions/sec" },
      { lbl: "PM Catch Boost", val: "+32% efficiency" }
    ]
  },
  cover: {
    name: "Silicon Fiberglass Cover Shield",
    tag: "Structural Seal",
    desc: "Flame-retardant, high-durability siliconized fiberglass textile cover that encloses the cargo bed and seals leakage points. Prevents cargo silt escape at high transit speeds.",
    specs: [
      { lbl: "Material Tensile", val: "3200 N/5cm" },
      { lbl: "Temp Resistance", val: "-50°C to 280°C" },
      { lbl: "Dust Leakage", val: "< 1.2%" },
      { lbl: "Weight Density", val: "280 g/m²" }
    ]
  }
};

const API_BASE = "http://127.0.0.1:8000/api";

function App() {
  const [activeTab, setActiveTab] = useState('pain-points');
  const [regions, setRegions] = useState(regionsStatic);
  const [selectedRegion, setSelectedRegion] = useState('corridor');
  const [mapLayer, setMapLayer] = useState('heatmap'); // 'heatmap', 'traffic', 'population'
  const [selectedMaterial, setSelectedMaterial] = useState('boattail');
  const [tooltip, setTooltip] = useState({ show: false, x: 0, y: 0, content: "" });
  
  // Tab within the calculator panel
  const [calculatorTab, setCalculatorTab] = useState('environmental'); // 'environmental', 'financial'

  // Sliders for environmental calculator
  const [coverage, setCoverage] = useState(60);
  const [mileage, setMileage] = useState(120);
  const [pressure, setPressure] = useState(70);
  
  // Sliders for financial ROI calculator
  const [fleetSize, setFleetSize] = useState(50);
  const [kitCost, setKitCost] = useState(180000);
  const [installCost, setInstallCost] = useState(20000);
  const [dieselPrice, setDieselPrice] = useState(95);

  // Sliders for ML forecasting
  const [forecastTrafficSurge, setForecastTrafficSurge] = useState(0);
  const [forecastWindSpeed, setForecastWindSpeed] = useState(10);
  const [forecastHumidity, setForecastHumidity] = useState(50);

  // Environmental Outputs
  const [calculatedMetrics, setCalculatedMetrics] = useState({
    baseline_pm10: 45.60,
    mitigated_pm10: 19.88,
    percent_reduction: 56.4,
    visibility_index: 127.0,
    avg_fuel_economy: 3.00,
    fuel_saved_liters: 41915.0,
    co2_saved_tons: 112.3
  });

  // Financial ROI Outputs
  const [roiMetrics, setRoiMetrics] = useState({
    total_investment: 10000000,
    daily_savings_liters: 1378.1,
    daily_savings_inr: 130920.0,
    yearly_savings_inr: 47785800.0,
    payback_months: 2.5,
    yearly_co2_saved_tons: 1348.1
  });

  // ML Forecast Outputs
  const [forecastData, setForecastData] = useState([]);
  const [forecastRisk, setForecastRisk] = useState("HIGH (Sensitive groups warning)");
  const [forecastAvgChange, setForecastAvgChange] = useState(0.0);

  // Telemetry and Simulator parameters
  const [velocity, setVelocity] = useState(70);
  const [shieldActive, setShieldActive] = useState(false);
  const [cargoMaterial, setCargoMaterial] = useState('coal'); // 'coal', 'iron', 'cement'
  
  const [telemetry, setTelemetry] = useState({
    drag_coefficient: 0.78,
    drag_power_kw: 135.24,
    drag_power_hp: 181.36,
    reynolds_number: 10400000,
    misting_flow_rate: 0.0,
    trapping_efficiency: 0.0
  });

  // Report Modal
  const [showReport, setShowReport] = useState(false);
  const [reportHtml, setReportHtml] = useState("");

  // Refs for drawing canvases
  const chartCanvasRef = useRef(null);
  const simCanvasRef = useRef(null);
  const sparklineCanvasRef = useRef(null);

  // Sparkline rolling data (last 50 ticks)
  const sparklineDataRef = useRef([]);

  // FETCH REGIONAL DATA ON INITIAL LOAD
  useEffect(() => {
    fetch(`${API_BASE}/regions`)
      .then(res => res.json())
      .then(data => setRegions(data))
      .catch(err => console.log("Using static local region profiles database. FastAPI server offline."));
  }, []);

  // CALCULATE IMPACT METRICS ON SLIDER CHANGE
  useEffect(() => {
    const payload = { coverage, mileage, pressure, region: selectedRegion };
    fetch(`${API_BASE}/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => setCalculatedMetrics(data))
      .catch(err => {
        // Fallback calculations in React
        const total_trucks = regions[selectedRegion].traffic;
        const emissions_rate = regions[selectedRegion].emissions_rate;
        const eff = pressure <= 70 ? (0.70 + ((pressure - 10) / 60) * 0.24) : (0.94 + ((pressure - 70) / 30) * 0.02);
        const baseline = (total_trucks * mileage * emissions_rate) / 100000;
        const mitigated = baseline * (1 - (coverage / 100.0) * eff);
        const reduction = (coverage / 100.0) * eff * 100;
        const visibility = selectedRegion === "south" ? 280.0 : (25.0 + (coverage / 100.0) * 160.0 * (eff / 0.94));
        const baseline_fuel = 2.80;
        const economy = baseline_fuel * (1 + 0.12 * (coverage / 100.0));
        const saved_l = (total_trucks * (coverage / 100.0)) * mileage * (1.0 / baseline_fuel - 1.0 / economy);
        const saved_co2 = (saved_l * 2.68) / 1000;
        
        setCalculatedMetrics({
          baseline_pm10: baseline,
          mitigated_pm10: mitigated,
          percent_reduction: reduction,
          visibility_index: visibility,
          avg_fuel_economy: economy,
          fuel_saved_liters: saved_l,
          co2_saved_tons: saved_co2
        });
      });
  }, [coverage, mileage, pressure, selectedRegion, regions]);

  // CALCULATE FINANCIAL ROI
  useEffect(() => {
    const payload = {
      fleet_size: fleetSize,
      kit_cost: kitCost,
      installation_cost: installCost,
      diesel_price: dieselPrice,
      daily_mileage: mileage
    };
    
    fetch(`${API_BASE}/roi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => setRoiMetrics(data))
      .catch(err => {
        // Fallback ROI calculations in React
        const total_inv = fleetSize * (kitCost + installCost);
        const baseline_economy = 2.80;
        const economy_mitigated = baseline_economy * 1.12;
        const total_daily_d = fleetSize * mileage;
        const saved_l = total_daily_d * (1.0 / baseline_economy - 1.0 / economy_mitigated);
        const saved_inr = saved_l * dieselPrice;
        const yearly_inr = saved_inr * 365;
        const payback = yearly_inr > 0 ? (total_inv / (yearly_inr / 12.0)) : 99.0;
        const saved_co2 = (saved_l * 365 * 2.68) / 1000;
        
        setRoiMetrics({
          total_investment: total_inv,
          daily_savings_liters: saved_l,
          daily_savings_inr: saved_inr,
          yearly_savings_inr: yearly_inr,
          payback_months: payback,
          yearly_co2_saved_tons: saved_co2
        });
      });
  }, [fleetSize, kitCost, installCost, dieselPrice, mileage]);

  // CALCULATE ML FORECAST
  useEffect(() => {
    const payload = {
      region: selectedRegion,
      traffic_surge: forecastTrafficSurge,
      wind_speed: forecastWindSpeed,
      humidity: forecastHumidity
    };
    
    fetch(`${API_BASE}/forecast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        setForecastData(data.forecast);
        setForecastRisk(data.risk_level);
        setForecastAvgChange(data.average_change_percent);
      })
      .catch(err => {
        // Fallback forecast simulator locally in React
        const current_aqi = regions[selectedRegion].aqi;
        const hours = [17, 18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4];
        const base_modifiers = [1.0, 1.05, 1.12, 1.18, 1.25, 1.22, 1.15, 1.08, 0.98, 0.92, 0.88, 0.82];
        let total_change = 0;
        
        const fList = hours.map((hour, idx) => {
          const base_aqi = Math.round(current_aqi * base_modifiers[idx]);
          const traffic_effect = 1.0 + (forecastTrafficSurge / 100.0) * 0.40;
          const wind_effect = Math.max(0.6, Math.min(1.3, 1.0 - (forecastWindSpeed - 10) * 0.012));
          const humidity_effect = Math.max(0.8, Math.min(1.15, 1.0 - (forecastHumidity - 50) * 0.003));
          
          const pred = Math.max(20, Math.round(base_aqi * traffic_effect * wind_effect * humidity_effect));
          total_change += (pred - base_aqi) / base_aqi;
          
          return { hour, aqi_baseline: base_aqi, aqi_predicted: pred };
        });
        
        const avg = (total_change / hours.length) * 100;
        const peekVal = fList[4].aqi_predicted;
        const risk = peekVal >= 200 ? "CRITICAL (Severe respiratory alert)" : peekVal >= 120 ? "HIGH (Sensitive groups warning)" : peekVal >= 80 ? "MODERATE (Acceptable silt concentration)" : "CLEAN (Safe background level)";
        
        setForecastData(fList);
        setForecastRisk(risk);
        setForecastAvgChange(avg);
      });
  }, [selectedRegion, forecastTrafficSurge, forecastWindSpeed, forecastHumidity, regions]);

  // CALCULATE CFD TELEMETRY
  useEffect(() => {
    const payload = { velocity, shield_active: shieldActive, mist_pressure: pressure };
    fetch(`${API_BASE}/simulation/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => setTelemetry(data))
      .catch(err => {
        // Fallback calculations in React
        const rho = 1.225;
        const area = 8.5;
        const len = 8.2;
        const vis = 1.56e-5;
        const v_mps = velocity * (1000.0 / 3600.0);
        const cd = shieldActive ? 0.67 : 0.78;
        const kw = (0.5 * rho * cd * area * (v_mps ** 3)) / 1000.0;
        const hp = kw * 1.34102;
        const re = (v_mps * len) / vis;
        const flow = shieldActive ? ((pressure / 70.0) * 4.8) : 0;
        const eff = shieldActive ? (pressure <= 70 ? (0.70 + ((pressure - 10) / 60) * 0.24) : (0.94 + ((pressure - 70) / 30) * 0.02)) : 0;
        
        setTelemetry({
          drag_coefficient: cd,
          drag_power_kw: kw,
          drag_power_hp: hp,
          reynolds_number: re,
          misting_flow_rate: flow,
          trapping_efficiency: eff * 100
        });
      });
  }, [velocity, shieldActive, pressure]);

  // DRAW AQI CHART WITH MACHINE LEARNING PREDICTIVE OVERLAY (Canvas)
  useEffect(() => {
    if (activeTab !== 'pain-points') return;
    
    const canvas = chartCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    
    const w = rect.width;
    const h = rect.height;
    const padL = 35, padR = 15, padT = 25, padB = 25;
    const chartW = w - padL - padR;
    const chartH = h - padT - padB;
    const maxVal = 400; // expanded scale for surged values

    ctx.clearRect(0, 0, w, h);
    
    // Grid & Labels
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#8892B0";
    ctx.font = "9px 'Orbitron', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    
    [0, 100, 200, 300, 400].forEach(tick => {
      const y = padT + chartH * (1 - tick / maxVal);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillText(tick, padL - 8, y);
    });
    
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    
    // X Labels are hours for forecast (starts at 17:00 through 04:00)
    const hourLabels = ["17:00", "19:00", "21:00", "23:00", "01:00", "03:00", "05:00"];
    hourLabels.forEach((lbl, idx) => {
      const x = padL + (chartW * idx) / 6;
      ctx.fillText(lbl, x, h - padB + 8);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      ctx.beginPath();
      ctx.moveTo(x, h - padB);
      ctx.lineTo(x, h - padB + 4);
      ctx.stroke();
    });

    if (forecastData.length === 0) return;
    
    // Draw Area under Baseline Curve
    const pointsBase = forecastData.map((d, idx) => ({
      x: padL + (chartW * idx) / 11,
      y: padT + chartH * (1 - d.aqi_baseline / maxVal)
    }));

    const pointsPred = forecastData.map((d, idx) => ({
      x: padL + (chartW * idx) / 11,
      y: padT + chartH * (1 - d.aqi_predicted / maxVal)
    }));
    
    const areaGrad = ctx.createLinearGradient(0, padT, 0, h - padB);
    areaGrad.addColorStop(0, "rgba(0, 240, 255, 0.12)");
    areaGrad.addColorStop(1, "rgba(0, 240, 255, 0.0)");
    ctx.fillStyle = areaGrad;
    ctx.beginPath();
    ctx.moveTo(pointsBase[0].x, h - padB);
    for (let i = 0; i < pointsBase.length - 1; i++) {
      const xc = (pointsBase[i].x + pointsBase[i+1].x) / 2;
      const yc = (pointsBase[i].y + pointsBase[i+1].y) / 2;
      ctx.quadraticCurveTo(pointsBase[i].x, pointsBase[i].y, xc, yc);
    }
    ctx.lineTo(pointsBase[pointsBase.length-1].x, pointsBase[pointsBase.length-1].y);
    ctx.lineTo(pointsBase[pointsBase.length-1].x, h - padB);
    ctx.closePath();
    ctx.fill();
    
    // 1. Draw Baseline Stroke Line (Cyan)
    ctx.strokeStyle = "rgba(0, 240, 255, 0.8)";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(pointsBase[0].x, pointsBase[0].y);
    for (let i = 0; i < pointsBase.length - 1; i++) {
      const xc = (pointsBase[i].x + pointsBase[i+1].x) / 2;
      const yc = (pointsBase[i].y + pointsBase[i+1].y) / 2;
      ctx.quadraticCurveTo(pointsBase[i].x, pointsBase[i].y, xc, yc);
    }
    ctx.lineTo(pointsBase[pointsBase.length-1].x, pointsBase[pointsBase.length-1].y);
    ctx.stroke();

    // 2. Draw ML Predicted Stroke Line (Dashed Red or Green)
    const isImproved = forecastAvgChange < 0;
    ctx.strokeStyle = isImproved ? "rgba(0, 255, 135, 0.8)" : "rgba(255, 59, 48, 0.85)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([4, 4]); // dashed line for prediction
    ctx.beginPath();
    ctx.moveTo(pointsPred[0].x, pointsPred[0].y);
    for (let i = 0; i < pointsPred.length - 1; i++) {
      const xc = (pointsPred[i].x + pointsPred[i+1].x) / 2;
      const yc = (pointsPred[i].y + pointsPred[i+1].y) / 2;
      ctx.quadraticCurveTo(pointsPred[i].x, pointsPred[i].y, xc, yc);
    }
    ctx.lineTo(pointsPred[pointsPred.length-1].x, pointsPred[pointsPred.length-1].y);
    ctx.stroke();
    ctx.setLineDash([]); // reset

    // Chart Legends
    ctx.font = "8px 'Orbitron', monospace";
    ctx.textAlign = "left";
    
    // Legend 1: Baseline
    ctx.fillStyle = "rgba(0, 240, 255, 0.8)";
    ctx.fillRect(w - 140, 8, 8, 4);
    ctx.fillStyle = "#8892B0";
    ctx.fillText("Base Silt Profile", w - 128, 12);
    
    // Legend 2: Predicted
    ctx.fillStyle = isImproved ? "#00FF87" : "#FF3B30";
    ctx.fillRect(w - 65, 8, 8, 4);
    ctx.fillStyle = "#8892B0";
    ctx.fillText("ML Forecast", w - 53, 12);
    
  }, [activeTab, selectedRegion, regions, forecastData, forecastAvgChange]);

  // CFD PARTICLE & AIRFLOW SIMULATOR LOOP (Canvas)
  useEffect(() => {
    if (activeTab !== 'solution') return;
    
    const canvas = simCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    
    // Set 16:9 Canvas Dimensions
    const resizeCanvas = () => {
      const rect = canvas.parentNode.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.width * (9 / 16);
    };
    resizeCanvas();
    
    let localParticles = [];
    let streamlines = [];
    const lineCount = 18;
    for (let i = 0; i < lineCount; i++) {
      streamlines.push({
        yPercent: (i + 0.5) / lineCount,
        phase: Math.random() * Math.PI * 2,
        speed: 3 + Math.random() * 2
      });
    }

    let roadOffset = 0;
    let animFrame = null;
    
    class SimParticle {
      constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type; // 'wheel-dust', 'bed-dust', 'misting-droplet'
        this.life = 1.0;
        this.isCharged = false;
        this.isAgglomerated = false;
        
        // Define silt configurations
        if (type === 'wheel-dust' || type === 'bed-dust') {
          if (cargoMaterial === 'iron') {
            this.size = Math.random() * 3.5 + 2.0; // Iron ore is heavier/larger
            this.vx = -(2 + Math.random() * 2);
            this.vy = -(0.5 + Math.random() * 1.5) + 0.5; // Heavy gravity pull
            this.color = "rgba(239, 68, 68, "; // reddish iron ore
            this.weight = 0.2;
          } else if (cargoMaterial === 'cement') {
            this.size = Math.random() * 1.5 + 0.4; // fine dust
            this.vx = -(5 + Math.random() * 5);
            this.vy = -(1.5 + Math.random() * 2.5);
            this.color = "rgba(226, 232, 240, "; // white-grey
            this.weight = -0.01; // floaty
          } else {
            // Coal silt (default)
            this.size = Math.random() * 2.5 + 0.8;
            this.vx = -(4 + Math.random() * 4);
            this.vy = -(1.0 + Math.random() * 2.0);
            this.color = "rgba(180, 160, 140, "; // brown
            this.weight = 0.04;
          }
        } else if (type === 'misting-droplet') {
          this.vx = -(1 + Math.random() * 2);
          this.vy = 3 + Math.random() * 2;
          this.color = "rgba(0, 240, 255, ";
          this.size = Math.random() * 1.5 + 0.5;
          this.weight = 0.1;
        }
      }

      update(w, h, velRatio) {
        // Adjust speed vectors relative to velocity slider ratio
        this.x += this.vx * velRatio;
        this.y += (this.vy + this.weight) * velRatio;
        
        const txStart = w * 0.25;
        const txEnd = w * 0.72;
        const tMidY = h * 0.56;
        
        if (this.x < txStart) {
          if (shieldActive) {
            // Attract to electrostatic bar
            if (this.type !== 'misting-droplet') {
              if (this.x > w * 0.15 && this.y > h * 0.6) {
                this.isCharged = true;
                const chargeAttraction = cargoMaterial === 'cement' ? 0.08 : 0.04; // fine cement is highly electrostatic
                this.vx += (w * 0.23 - this.x) * chargeAttraction * velRatio;
                this.vy += (h * 0.76 - this.y) * chargeAttraction * velRatio;
                this.size += 0.08;
              } else {
                this.vx -= 0.1 * velRatio;
                this.vy *= 0.95;
              }
            }
          } else {
            // Wake Vortex recirculations
            const vortexCenterX = w * 0.18;
            const vortexCenterY = h * 0.58;
            const dx = this.x - vortexCenterX;
            const dy = this.y - vortexCenterY;
            const dist = Math.sqrt(dx*dx + dy*dy);
            
            if (dist < w * 0.15) {
              const swirlSpeed = 0.8 * velRatio;
              this.vx += (dy / dist) * swirlSpeed;
              this.vy -= (dx / dist) * swirlSpeed;
              this.vy -= 0.03 * velRatio;
            } else {
              this.vx -= 0.08 * velRatio;
              this.vy += (Math.random() - 0.5) * 0.3 * velRatio;
            }
          }
        } else {
          this.vx -= 0.05 * velRatio;
        }
        
        // Misting collisions
        if (shieldActive && this.type !== 'misting-droplet' && !this.isAgglomerated) {
          localParticles.forEach(p => {
            if (p.type === 'misting-droplet' && Math.abs(this.x - p.x) < 8 && Math.abs(this.y - p.y) < 8) {
              this.isAgglomerated = true;
              this.color = "rgba(0, 255, 135, "; // turn green (trapped)
              this.vy += 1.5;
              p.life = 0;
            }
          });
        }
        
        // Hopper collection boundary
        if (shieldActive && this.x > w * 0.20 && this.x < w * 0.28 && this.y > h * 0.72) {
          this.life = 0;
        }
        
        this.life -= 0.006 * velRatio;
        if (this.y > h * 0.83) {
          this.life *= 0.8;
          this.vy = 0;
          this.vx *= 0.9;
        }
      }

      draw(c) {
        if (this.life <= 0) return;
        c.fillStyle = this.color + (this.life * 0.85) + ")";
        c.beginPath();
        c.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        c.fill();
        
        if (this.isCharged) {
          c.strokeStyle = "rgba(0, 240, 255, 0.4)";
          c.lineWidth = 1;
          c.stroke();
        }
      }
    }

    const simLoop = () => {
      const w = canvas.width;
      const h = canvas.height;
      if (w === 0 || h === 0) return;

      const velRatio = velocity / 70.0;
      
      // Clear
      ctx.fillStyle = "#040814";
      ctx.fillRect(0, 0, w, h);
      
      // Draw Grid
      ctx.strokeStyle = "rgba(0, 240, 255, 0.02)";
      ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = 0; x < w; x += gridSize) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += gridSize) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      
      // Road
      ctx.fillStyle = "#0c1328";
      ctx.fillRect(0, h * 0.82, w, h * 0.18);
      ctx.strokeStyle = "rgba(0, 240, 255, 0.2)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, h * 0.82); ctx.lineTo(w, h * 0.82); ctx.stroke();
      
      roadOffset -= 5 * velRatio;
      if (roadOffset < -gridSize * 2) roadOffset = 0;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
      ctx.lineWidth = 3;
      ctx.setLineDash([30, 20]);
      ctx.beginPath(); ctx.moveTo(roadOffset, h * 0.9); ctx.lineTo(w, h * 0.9); ctx.stroke();
      ctx.setLineDash([]);
      
      // 1. Particle creation scaled by velocity
      const generationRate = 0.8 * velRatio;
      if (Math.random() < generationRate) {
        localParticles.push(new SimParticle(w * 0.38, h * 0.78, 'wheel-dust'));
        localParticles.push(new SimParticle(w * 0.58, h * 0.78, 'wheel-dust'));
      }
      if (Math.random() < 0.6 * velRatio) {
        localParticles.push(new SimParticle(w * 0.28, h * 0.40, 'bed-dust'));
      }
      if (shieldActive && Math.random() < 0.9) {
        localParticles.push(new SimParticle(w * 0.24, h * 0.46, 'misting-droplet'));
        localParticles.push(new SimParticle(w * 0.25, h * 0.58, 'misting-droplet'));
        localParticles.push(new SimParticle(w * 0.26, h * 0.68, 'misting-droplet'));
      }
      
      // Update/Draw particles
      localParticles = localParticles.filter(p => p.life > 0 && p.x > 0);
      localParticles.forEach(p => {
        p.update(w, h, velRatio);
        p.draw(ctx);
      });
      
      // 2. Air streamlines
      ctx.lineWidth = 1.5;
      streamlines.forEach(line => {
        line.phase += 0.05 * velRatio;
        ctx.strokeStyle = shieldActive ? "rgba(0, 240, 255, 0.08)" : "rgba(255, 255, 255, 0.04)";
        ctx.beginPath();
        let pathStarted = false;
        
        for (let x = w; x >= 0; x -= 10) {
          let y = line.yPercent * h;
          const tStart = w * 0.25, tEnd = w * 0.72, tMidY = h * 0.56;
          
          if (x > tStart && x < tEnd + w * 0.05) {
            const approachScale = Math.max(0, 1 - (x - tStart) / (tEnd - tStart + w * 0.05));
            if ((line.yPercent * h) < tMidY) {
              y += (h * 0.33 - (line.yPercent * h)) * approachScale;
            } else {
              y += (h * 0.80 - (line.yPercent * h)) * approachScale;
            }
          } else if (x <= tStart) {
            if (shieldActive) {
              const recovery = Math.max(0, x / tStart);
              y -= ((line.yPercent * h) - tMidY) * (1 - recovery) * 0.45;
            } else {
              const vortexAmp = 25 * (1 - x / tStart);
              y += Math.sin(line.phase + x * 0.04) * vortexAmp;
            }
          }
          
          y += Math.sin(line.phase + x * 0.015) * 2;
          
          if (!pathStarted) {
            ctx.moveTo(x, y);
            pathStarted = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      });
      
      // 3. Draw Truck
      const tx = w * 0.28, ty = h * 0.35, tw = w * 0.44, th = h * 0.43;
      const bedLeft = tx, bedRight = tx + tw * 0.75, bedTop = ty, bedBottom = ty + th * 0.75;
      const cabLeft = bedRight, cabRight = tx + tw, cabTop = ty + th * 0.25, cabBottom = ty + th * 0.80;
      
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "rgba(0, 240, 255, 0.2)";
      ctx.lineWidth = 2;
      
      // Cargo Bed
      ctx.beginPath();
      ctx.moveTo(bedLeft, bedTop + 10);
      ctx.lineTo(bedRight, bedTop + 5);
      ctx.lineTo(bedRight, bedBottom);
      ctx.lineTo(bedLeft, bedBottom);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      
      // Cabin
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.moveTo(cabLeft, cabTop);
      ctx.lineTo(cabRight - 15, cabTop + 15);
      ctx.lineTo(cabRight, cabTop + 40);
      ctx.lineTo(cabRight, cabBottom);
      ctx.lineTo(cabLeft, cabBottom);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      
      // Cockpit Window
      ctx.fillStyle = "rgba(0, 240, 255, 0.15)";
      ctx.strokeStyle = "#00F0FF";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cabLeft + 15, cabTop + 8);
      ctx.lineTo(cabRight - 18, cabTop + 22);
      ctx.lineTo(cabRight - 8, cabTop + 40);
      ctx.lineTo(cabLeft + 15, cabTop + 40);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      
      // Front headlight glow
      ctx.fillStyle = shieldActive ? "#00FF87" : "#f8fafc";
      ctx.beginPath(); ctx.arc(cabRight - 2, cabBottom - 20, 4, 0, Math.PI * 2); ctx.fill();
      
      if (shieldActive) {
        ctx.shadowColor = "#00FF87";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "rgba(0, 255, 135, 0.08)";
        ctx.beginPath();
        ctx.moveTo(cabRight, cabBottom - 25);
        ctx.lineTo(w, cabBottom - 45);
        ctx.lineTo(w, cabBottom + 5);
        ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
      }
      
      // Wheels
      ctx.fillStyle = "#020617";
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(w * 0.65, h * 0.78, h * 0.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#475569";
      ctx.beginPath(); ctx.arc(w * 0.65, h * 0.78, h * 0.02, 0, Math.PI * 2); ctx.fill();
      
      ctx.fillStyle = "#020617";
      ctx.beginPath();
      ctx.arc(w * 0.38, h * 0.78, h * 0.05, 0, Math.PI * 2);
      ctx.arc(w * 0.44, h * 0.78, h * 0.05, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.arc(w * 0.38, h * 0.78, h * 0.02, 0, Math.PI * 2);
      ctx.moveTo(w * 0.44, h * 0.78);
      ctx.arc(w * 0.44, h * 0.78, h * 0.02, 0, Math.PI * 2);
      ctx.fill();
      
      // 4. AeroShield Overlay
      if (shieldActive) {
        ctx.strokeStyle = "#00F0FF";
        ctx.fillStyle = "rgba(0, 240, 255, 0.25)";
        ctx.lineWidth = 2.5;
        ctx.shadowColor = "rgba(0, 240, 255, 0.4)";
        ctx.shadowBlur = 10;
        
        ctx.beginPath();
        ctx.moveTo(bedLeft, bedTop);
        ctx.quadraticCurveTo(bedLeft - tw * 0.1, bedTop + th * 0.1, bedLeft - tw * 0.08, bedBottom - th * 0.25);
        ctx.lineTo(bedLeft, bedBottom - th * 0.25);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        
        // Electrostatic Bar
        ctx.strokeStyle = "#a855f7";
        ctx.shadowColor = "#a855f7";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bedLeft - tw * 0.06, bedTop + 20);
        ctx.lineTo(bedLeft - tw * 0.06, bedBottom - 30);
        ctx.stroke();
        
        if (Math.random() < 0.4) {
          ctx.strokeStyle = "#e9d5ff";
          ctx.lineWidth = 1;
          ctx.beginPath();
          const sparkY = bedTop + 20 + Math.random() * (th * 0.5);
          ctx.moveTo(bedLeft - tw * 0.06, sparkY);
          ctx.lineTo(bedLeft - tw * 0.06 - (10 + Math.random() * 8), sparkY + (Math.random() - 0.5) * 10);
          ctx.stroke();
        }
        
        // Hopper
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#00F0FF";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bedLeft, bedBottom - th * 0.25);
        ctx.lineTo(bedLeft - tw * 0.08, bedBottom - th * 0.25);
        ctx.lineTo(bedLeft - tw * 0.05, bedBottom);
        ctx.lineTo(bedLeft, bedBottom);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        
        ctx.shadowBlur = 0;
      }
      
      // Calculate live capturing stats to update the rolling sparkline
      const totalGenerated = localParticles.filter(p => p.type !== 'misting-droplet').length;
      const totalTrapped = localParticles.filter(p => p.isAgglomerated || p.isCharged).length;
      const currentEff = totalGenerated > 0 ? (totalTrapped / totalGenerated) * 100 : (shieldActive ? telemetry.trapping_efficiency : 0);
      
      // Update sparkline data reference
      sparklineDataRef.current.push(currentEff);
      if (sparklineDataRef.current.length > 50) {
        sparklineDataRef.current.shift();
      }
      
      drawSparkline();
      
      animFrame = requestAnimationFrame(simLoop);
    };

    animFrame = requestAnimationFrame(simLoop);
    
    return () => {
      if (animFrame) cancelAnimationFrame(animFrame);
    };
  }, [activeTab, velocity, shieldActive, cargoMaterial, telemetry, pressure]);

  // ROLLING SPARKLINE GRAPH (Canvas)
  const drawSparkline = () => {
    const canvas = sparklineCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const data = sparklineDataRef.current;
    if (data.length === 0) return;
    
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    
    // Draw background
    ctx.fillStyle = "rgba(10, 17, 40, 0.4)";
    ctx.fillRect(0, 0, w, h);
    
    // Draw grid lines
    ctx.strokeStyle = "rgba(0, 240, 255, 0.04)";
    ctx.lineWidth = 0.5;
    for (let i = 0; i < h; i += 15) {
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    
    ctx.strokeStyle = shieldActive ? "#00FF87" : "#FF3B30";
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    data.forEach((val, idx) => {
      const x = (w / 49) * idx;
      // Map 0-100% to canvas height (inverse Y)
      const y = h - (val / 100) * (h - 6) - 3;
      if (idx === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
  };

  // REPORT MODAL GENERATOR
  const generateReport = () => {
    const payload = {
      region: selectedRegion,
      coverage: parseFloat(coverage),
      mileage: parseFloat(mileage),
      pressure: parseFloat(pressure),
      velocity: parseFloat(velocity),
      shield_active: shieldActive
    };
    
    fetch(`${API_BASE}/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        setReportHtml(data.html);
        setShowReport(true);
      })
      .catch(err => {
        // Build fallback HTML locally if Python is offline
        const regionName = regions[selectedRegion].name;
        const html = `
          <div style="font-family: Arial, sans-serif; color: #333; max-width: 800px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px; box-shadow: 0 0 10px rgba(0,0,0,0.1);">
            <div style="text-align: center; border-bottom: 2px solid #00F0FF; padding-bottom: 10px; margin-bottom: 20px;">
              <h1 style="color: #0B132B; margin: 0;">AeroShield Dust Mitigation Diagnostic Report (Offline Mode)</h1>
              <p style="color: #666; margin: 5px 0 0 0;">Heavy Fleet Environment Assessment Portal - Raipur-Bhilai Transit Route</p>
            </div>
            
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
              <div>
                <h3 style="color: #1C2541; margin-top: 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Fleet Configurations</h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr><td style="padding: 5px 0; color: #666;">Selected Target Region:</td><td style="font-weight: bold; text-align: right;">${regionName}</td></tr>
                  <tr><td style="padding: 5px 0; color: #666;">AeroShield Coverage Rate:</td><td style="font-weight: bold; text-align: right;">${coverage}%</td></tr>
                  <tr><td style="padding: 5px 0; color: #666;">Avg Daily Truck Mileage:</td><td style="font-weight: bold; text-align: right;">${mileage} km</td></tr>
                  <tr><td style="padding: 5px 0; color: #666;">Misting Pump Operating Pressure:</td><td style="font-weight: bold; text-align: right;">${pressure} bar</td></tr>
                </table>
              </div>
              <div>
                <h3 style="color: #1C2541; margin-top: 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Aerodynamic Constants</h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr><td style="padding: 5px 0; color: #666;">Simulation Velocity:</td><td style="font-weight: bold; text-align: right;">${velocity} km/h</td></tr>
                  <tr><td style="padding: 5px 0; color: #666;">System Shielding status:</td><td style="font-weight: bold; text-align: right; color: ${shieldActive ? "#2e7d32" : "#d32f2f"};">${shieldActive ? "ACTIVE" : "INACTIVE"}</td></tr>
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
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #d32f2f;">${calculatedMetrics.baseline_pm10.toFixed(2)} Tons/Day</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c; font-weight: bold;">${calculatedMetrics.mitigated_pm10.toFixed(2)} Tons/Day</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c; font-weight: bold;">-${calculatedMetrics.percent_reduction.toFixed(1)}% dust load</td>
                </tr>
                <tr>
                  <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">Transit Corridor Visibility</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center;">25 meters</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c; font-weight: bold;">${Math.round(calculatedMetrics.visibility_index)} meters</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c;">+${Math.round(calculatedMetrics.visibility_index - 25)}m improvement</td>
                </tr>
                <tr>
                  <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">Fleet Avg Fuel Economy</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center;">2.80 km/L</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c; font-weight: bold;">${calculatedMetrics.avg_fuel_economy.toFixed(2)} km/L</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #388e3c;">+${(((calculatedMetrics.avg_fuel_economy - 2.8)/2.8)*100).toFixed(1)}% economy lift</td>
                </tr>
                <tr style="background-color: #e8f5e9;">
                  <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold; color: #2e7d32;">Total Daily CO₂ Abatement</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #2e7d32;">0.0 Tons</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; font-weight: bold; color: #2e7d32;">${calculatedMetrics.co2_saved_tons.toFixed(1)} Tons</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; font-weight: bold; color: #2e7d32;">-${calculatedMetrics.co2_saved_tons.toFixed(1)} Tons CO₂/day</td>
                </tr>
              </tbody>
            </table>
            
            <div style="margin-top: 25px; font-size: 11px; color: #777; border-top: 1px solid #eee; padding-top: 10px; text-align: center;">
              Report compiled locally by Dashboard Client.
            </div>
          </div>
        `;
        setReportHtml(html);
        setShowReport(true);
      });
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>AeroShield Compliance Report</title>
        </head>
        <body onload="window.print(); window.close();">
          ${reportHtml}
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="min-h-screen flex flex-col bg-navy-900 text-white">
      {/* HEADER NAVBAR */}
      <header className="flex flex-col md:flex-row justify-between items-center px-8 py-4 bg-navy-950/85 backdrop-blur-md border-b border-cyan/15 sticky top-0 z-50 shadow-lg">
        <div className="logo-section mb-4 md:mb-0">
          <h1 className="font-orbitron text-2xl font-extrabold tracking-wider bg-gradient-to-r from-white to-cyan bg-clip-text text-transparent">
            AEROSHIELD ANALYTICS
          </h1>
          <p className="text-[10px] text-text-secondary uppercase tracking-[2px] mt-1 font-orbitron">
            Raipur-Bhilai Heavy Transit Dust Mitigation Portal
          </p>
        </div>
        
        {/* Navigation Tabs */}
        <div className="flex gap-2 bg-navy-800/80 p-1 rounded-lg border border-cyan/15">
          <button 
            className={`px-4 py-2 font-orbitron text-xs font-semibold rounded-md transition-all duration-300 ${
              activeTab === 'pain-points' ? 'bg-cyan text-navy-900 shadow-glow-cyan' : 'text-text-secondary hover:text-white'
            }`}
            onClick={() => switchTab('pain-points')}
          >
            Demographics & Pain Areas
          </button>
          <button 
            className={`px-4 py-2 font-orbitron text-xs font-semibold rounded-md transition-all duration-300 ${
              activeTab === 'solution' ? 'bg-cyan text-navy-900 shadow-glow-cyan' : 'text-text-secondary hover:text-white'
            }`}
            onClick={() => switchTab('solution')}
          >
            AeroShield Solution & Simulation
          </button>
        </div>
      </header>

      {/* Tooltip component */}
      {tooltip.show && (
        <div 
          className="map-tooltip"
          style={{ left: tooltip.x, top: tooltip.y }}
          dangerouslySetInnerHTML={{ __html: tooltip.content }}
        />
      )}

      <main className="flex-1 max-w-7xl mx-auto w-full p-8 space-y-6">
        
        {/* TAB 1: PAIN POINTS & DEMOGRAPHICS */}
        {activeTab === 'pain-points' && (
          <div className="space-y-6 animate-[fadeIn_0.4s_ease-out]">
            
            {/* Top Stat Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              
              {/* Card 1: AQI */}
              <div className={`glass-panel relative overflow-hidden before:content-[''] before:absolute before:left-0 before:top-0 before:h-full before:w-1 ${
                regions[selectedRegion].aqi >= 200 ? 'before:bg-neonRed' : regions[selectedRegion].aqi >= 100 ? 'before:bg-neonYellow' : 'before:bg-mint'
              }`}>
                <div className="text-[10px] text-text-secondary uppercase tracking-[1px]">Corridor Avg AQI</div>
                <div className="font-orbitron text-3xl font-bold my-1 text-white">
                  {regions[selectedRegion].aqi}
                </div>
                <div className="text-xs text-text-secondary">PM2.5 / PM10 concentration</div>
                <div className={`text-[10px] mt-2 font-bold flex items-center gap-1 ${
                  regions[selectedRegion].aqi >= 200 ? 'text-neonRed' : regions[selectedRegion].aqi >= 100 ? 'text-neonYellow' : 'text-mint'
                }`}>
                  {regions[selectedRegion].aqi >= 200 ? '▲ Critical Level' : regions[selectedRegion].aqi >= 100 ? '▲ Moderate Risk' : '▼ Clean/Safe Baseline'}
                </div>
              </div>

              {/* Card 2: Volume */}
              <div className="glass-panel relative overflow-hidden before:content-[''] before:absolute before:left-0 before:top-0 before:h-full before:w-1 before:bg-cyan">
                <div className="text-[10px] text-text-secondary uppercase tracking-[1px]">Daily Truck Volume</div>
                <div className="font-orbitron text-3xl font-bold my-1 text-white">
                  {regions[selectedRegion].traffic.toLocaleString()}
                </div>
                <div className="text-xs text-text-secondary">Heavy multi-axle dumpers</div>
                <div className="text-[10px] mt-2 font-bold text-neonRed flex items-center gap-1">
                  ▲ Transit Peak Hour
                </div>
              </div>

              {/* Card 3: Emissions */}
              <div className="glass-panel relative overflow-hidden before:content-[''] before:absolute before:left-0 before:top-0 before:h-full before:w-1 before:bg-neonYellow">
                <div className="text-[10px] text-text-secondary uppercase tracking-[1px]">Dust Emission Rate</div>
                <div className="font-orbitron text-3xl font-bold my-1 text-white">
                  {regions[selectedRegion].emissions_rate.toFixed(1)}
                </div>
                <div className="text-xs text-text-secondary">kg of PM dust / km per truck</div>
                <div className="text-[10px] mt-2 font-bold text-neonRed flex items-center gap-1">
                  ▲ Road resuspension active
                </div>
              </div>

              {/* Card 4: Delay */}
              <div className="glass-panel relative overflow-hidden before:content-[''] before:absolute before:left-0 before:top-0 before:h-full before:w-1 before:bg-neonYellow">
                <div className="text-[10px] text-text-secondary uppercase tracking-[1px]">Highway Travel Delay</div>
                <div className="font-orbitron text-3xl font-bold my-1 text-white">
                  {regions[selectedRegion].delay}
                </div>
                <div className="text-xs text-text-secondary">minutes (due to dust storms)</div>
                <div className="text-[10px] mt-2 font-bold text-neonRed flex items-center gap-1">
                  ▲ Visibility &lt; 25 meters
                </div>
              </div>

            </div>

            {/* Main Interactive Map & Details Panel Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Left SVG GIS Map (7cols) */}
              <div className="lg:col-span-7 glass-panel flex flex-col">
                <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-3">
                  <div>
                    <h2 className="font-orbitron text-base font-bold text-cyan">Chhattisgarh GIS Map Analyzer</h2>
                    <p className="text-xs text-text-secondary">Click regions or city nodes to inspect localized silt & traffic densities</p>
                  </div>
                  
                  {/* GIS Map Layer Selectors */}
                  <div className="flex gap-1 bg-navy-900/60 p-1 rounded-md border border-cyan/10">
                    <button 
                      onClick={() => setMapLayer('heatmap')}
                      className={`px-2 py-1 text-[9px] font-orbitron font-semibold rounded transition-colors ${
                        mapLayer === 'heatmap' ? 'bg-cyan text-navy-900' : 'text-text-secondary hover:text-white'
                      }`}
                    >
                      AQI Heatmap
                    </button>
                    <button 
                      onClick={() => setMapLayer('traffic')}
                      className={`px-2 py-1 text-[9px] font-orbitron font-semibold rounded transition-colors ${
                        mapLayer === 'traffic' ? 'bg-cyan text-navy-900' : 'text-text-secondary hover:text-white'
                      }`}
                    >
                      Traffic Volume
                    </button>
                    <button 
                      onClick={() => setMapLayer('population')}
                      className={`px-2 py-1 text-[9px] font-orbitron font-semibold rounded transition-colors ${
                        mapLayer === 'population' ? 'bg-cyan text-navy-900' : 'text-text-secondary hover:text-white'
                      }`}
                    >
                      Population Risk
                    </button>
                  </div>
                </div>

                {/* SVG Container */}
                <div className="relative flex-1 min-h-[480px] flex items-center justify-center bg-navy-950/40 rounded-lg border border-cyan/5 overflow-hidden">
                  <svg className="w-full h-full max-h-[460px]" viewBox="0 0 350 550" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <radialGradient id="mapGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.1" />
                        <stop offset="100%" stopColor="#00f0ff" stopOpacity="0" />
                      </radialGradient>
                      
                      {/* AQI Heatmap glows */}
                      <radialGradient id="corridorAqi" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#FF3B30" stopOpacity="0.5" />
                        <stop offset="40%" stopColor="#FF3B30" stopOpacity="0.2" />
                        <stop offset="100%" stopColor="#FF3B30" stopOpacity="0" />
                      </radialGradient>
                      <radialGradient id="centralAqi" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#FFD200" stopOpacity="0.4" />
                        <stop offset="50%" stopColor="#FFD200" stopOpacity="0.15" />
                        <stop offset="100%" stopColor="#FFD200" stopOpacity="0" />
                      </radialGradient>
                      <radialGradient id="northAqi" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#FFD200" stopOpacity="0.3" />
                        <stop offset="50%" stopColor="#FFD200" stopOpacity="0.08" />
                        <stop offset="100%" stopColor="#FFD200" stopOpacity="0" />
                      </radialGradient>
                      <radialGradient id="southAqi" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#00FF87" stopOpacity="0.3" />
                        <stop offset="50%" stopColor="#00FF87" stopOpacity="0.05" />
                        <stop offset="100%" stopColor="#00FF87" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    
                    <rect x="0" y="0" width="350" height="550" fill="url(#mapGlow)" rx="10" pointerEvents="none" />
                    
                    {/* Dynamic Map Layers Background */}
                    {mapLayer === 'heatmap' && (
                      <g pointerEvents="none">
                        <circle cx="108" cy="286" r="60" fill="url(#corridorAqi)" className="animate-[pulse_3s_infinite]" />
                        <circle cx="210" cy="170" r="45" fill="url(#centralAqi)" className="animate-[pulse_4s_infinite]" />
                        <circle cx="205" cy="75" r="30" fill="url(#northAqi)" className="animate-[pulse_5s_infinite]" />
                        <circle cx="135" cy="460" r="25" fill="url(#southAqi)" className="animate-[pulse_6s_infinite]" />
                      </g>
                    )}

                    {/* District Paths */}
                    {/* North Zone */}
                    <path 
                      id="region-north" 
                      className={`map-district ${selectedRegion === 'north' ? 'active' : ''} ${
                        mapLayer === 'population' ? 'fill-orange-400/20' : ''
                      }`} 
                      d="M 120 40 L 210 30 L 270 30 L 310 80 L 270 140 L 150 160 L 100 110 Z" 
                      onClick={() => setSelectedRegion('north')}
                      onMouseMove={(e) => handleMapMouseMove(e, 'north')}
                      onMouseOut={handleMapMouseOut}
                    />
                    
                    {/* Central Zone */}
                    <path 
                      id="region-central" 
                      className={`map-district ${selectedRegion === 'central' ? 'active' : ''} ${
                        mapLayer === 'population' ? 'fill-orange-500/40' : ''
                      }`} 
                      d="M 100 110 L 150 160 L 270 140 L 330 180 L 310 270 L 180 260 L 120 220 L 70 190 Z" 
                      onClick={() => setSelectedRegion('central')}
                      onMouseMove={(e) => handleMapMouseMove(e, 'central')}
                      onMouseOut={handleMapMouseOut}
                    />
                    
                    {/* Corridor Zone */}
                    <path 
                      id="region-corridor" 
                      className={`map-district pain-zone ${selectedRegion === 'corridor' ? 'active' : ''} ${
                        mapLayer === 'population' ? 'fill-orange-600/70' : ''
                      }`} 
                      d="M 70 190 L 120 220 L 180 260 L 310 270 L 270 370 L 190 390 L 150 360 L 85 315 Z" 
                      onClick={() => setSelectedRegion('corridor')}
                      onMouseMove={(e) => handleMapMouseMove(e, 'corridor')}
                      onMouseOut={handleMapMouseOut}
                    />
                    
                    {/* South Zone */}
                    <path 
                      id="region-south" 
                      className={`map-district ${selectedRegion === 'south' ? 'active' : ''} ${
                        mapLayer === 'population' ? 'fill-orange-300/10' : ''
                      }`} 
                      d="M 85 315 L 150 360 L 190 390 L 170 480 L 140 540 L 100 520 L 95 440 L 60 380 Z" 
                      onClick={() => setSelectedRegion('south')}
                      onMouseMove={(e) => handleMapMouseMove(e, 'south')}
                      onMouseOut={handleMapMouseOut}
                    />

                    {/* NH-53 heavy highway lines */}
                    <path 
                      id="nh53-route" 
                      className={`corridor-line ${mapLayer === 'traffic' ? 'stroke-[5px]' : ''}`} 
                      d="M 75 288 L 105 286 L 138 280 L 180 290 L 240 285" 
                      fill="none" 
                    />
                    <path 
                      id="nh30-route" 
                      className={`stroke-cyan/35 stroke-[2px] stroke-dasharray-[4_4] fill-none`} 
                      d="M 138 60 L 155 185 L 138 280 L 142 360 L 135 460" 
                    />

                    {/* Dynamic Moving Fleet Nodes (traffic layer) */}
                    {mapLayer === 'traffic' && (
                      <g fill="var(--neonYellow)" pointerEvents="none">
                        <circle r="4">
                          <animateMotion path="M 75 288 L 105 286 L 138 280 L 180 290 L 240 285" dur="3s" repeatCount="indefinite" />
                        </circle>
                        <circle r="3">
                          <animateMotion path="M 138 60 L 155 185 L 138 280 L 142 360 L 135 460" dur="6s" repeatCount="indefinite" />
                        </circle>
                      </g>
                    )}

                    {/* City Nodes */}
                    <circle className="city-node" cx="80" cy="288" r="5" onClick={() => setSelectedRegion('corridor')}></circle>
                    <circle className="city-node pain" cx="108" cy="286" r="6.5" onClick={() => setSelectedRegion('corridor')}></circle>
                    <text className="city-label" x="90" y="274">Bhilai</text>
                    
                    <circle className="city-node pain" cx="138" cy="280" r="6.5" onClick={() => setSelectedRegion('corridor')}></circle>
                    <text className="city-label" x="135" y="268">Raipur</text>
                    
                    <circle className="city-node" cx="210" cy="170" r="4.5" onClick={() => setSelectedRegion('central')}></circle>
                    <text className="city-label" x="215" y="174">Korba</text>
                    
                    <circle className="city-node" cx="155" cy="185" r="4.5" onClick={() => setSelectedRegion('central')}></circle>
                    <text className="city-label" x="120" y="198">Bilaspur</text>
                    
                    <circle className="city-node" cx="280" cy="205" r="4.5" onClick={() => setSelectedRegion('central')}></circle>
                    <text className="city-label" x="275" y="220">Raigarh</text>
                    
                    <circle className="city-node" cx="135" cy="460" r="4" onClick={() => setSelectedRegion('south')}></circle>
                    <text className="city-label" x="142" y="464">Jagdalpur</text>
                    
                    <circle className="city-node" cx="205" cy="75" r="4" onClick={() => setSelectedRegion('north')}></circle>
                    <text className="city-label" x="180" y="90">Ambikapur</text>
                  </svg>
                  
                  {/* Legend Overlay */}
                  <div className="absolute bottom-3 left-3 bg-navy-950/90 border border-cyan/15 p-3 rounded-lg text-[10px] flex flex-col gap-1.5 shadow-md">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded bg-neonRed/60 border border-neonRed"></span>
                      <span>Critical Corridor (AQI 200+)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded bg-cyan/40 border border-cyan"></span>
                      <span>Moderate Industrial (AQI 100-200)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded bg-navy-800 border border-cyan/10"></span>
                      <span>Low Background (AQI &lt; 100)</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="border-b-2 border-dashed border-neonYellow w-4 inline-block"></span>
                      <span>NH-53 Heavy Transit Highway</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Demographics & 24h Trend Panel with ML Predictor (5cols) */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                
                {/* Regional Profile Card */}
                <div className="glass-panel">
                  <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-2">
                    <h2 className="font-orbitron text-sm font-bold text-cyan">
                      {regions[selectedRegion].name} Profile
                    </h2>
                    <span className="flex items-center gap-2 text-[10px] text-text-secondary bg-navy-900 px-2 py-0.5 rounded border border-cyan/10">
                      <span className={`pulse-light ${regions[selectedRegion].aqi < 100 ? 'green bg-mint' : ''}`}></span>
                      Active Inspection
                    </span>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="flex justify-between border-b border-white/5 pb-1">
                      <span className="text-text-secondary">Predominant Industries</span>
                      <span className="font-semibold text-right max-w-[200px]">{regions[selectedRegion].industries}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 pb-1">
                      <span className="text-text-secondary">Heavy Vehicle Transit/Hr</span>
                      <span className="font-semibold">{regions[selectedRegion].transit_density}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 pb-1">
                      <span className="text-text-secondary">Road Dust Silt Load</span>
                      <span className="font-semibold">{regions[selectedRegion].silt_load}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 pb-1">
                      <span className="text-text-secondary">Population Exposed</span>
                      <span className="font-semibold">{regions[selectedRegion].exposed_population}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 pb-1">
                      <span className="text-text-secondary">Admittance Health Risk</span>
                      <span className="font-semibold text-neonRed">{regions[selectedRegion].health_impact}</span>
                    </div>
                    
                    {/* ML Predictive Risk Telemetry */}
                    <div className="bg-cyan/5 border border-cyan/15 p-2 rounded text-[10px] mt-2 space-y-1">
                      <div className="font-orbitron font-bold text-cyan">ML SIMULATOR RISK LEVEL:</div>
                      <div className="font-semibold text-white">{forecastRisk}</div>
                      <div className="text-text-secondary">
                        Average shift vs baseline: <span className={`font-bold ${forecastAvgChange < 0 ? 'text-mint' : 'text-neonRed'}`}>{forecastAvgChange.toFixed(1)}%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 24-Hour Trend Card with ML Overlay */}
                <div className="glass-panel flex-1 flex flex-col">
                  <div className="mb-2">
                    <h2 className="font-orbitron text-sm font-bold text-cyan">Predictive 12h AQI Forecast</h2>
                    <p className="text-[10px] text-text-secondary mt-0.5">Linear regression forecast based on weather & traffic shifts</p>
                  </div>
                  
                  {/* ML Forecast Controls */}
                  <div className="grid grid-cols-3 gap-2 bg-navy-950/60 p-2 rounded border border-cyan/10 text-[9px] mb-2">
                    <div className="flex flex-col">
                      <span className="text-text-muted font-bold">TRAFFIC SURGE</span>
                      <input 
                        type="range" min="-50" max="100" value={forecastTrafficSurge}
                        onChange={(e) => setForecastTrafficSurge(parseInt(e.target.value))}
                        className="w-full accent-cyan h-1 my-1" 
                      />
                      <span className="text-cyan font-bold text-right">{forecastTrafficSurge >= 0 ? '+' : ''}{forecastTrafficSurge}%</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-text-muted font-bold">WIND DISPERSION</span>
                      <input 
                        type="range" min="0" max="50" value={forecastWindSpeed}
                        onChange={(e) => setForecastWindSpeed(parseInt(e.target.value))}
                        className="w-full accent-cyan h-1 my-1" 
                      />
                      <span className="text-cyan font-bold text-right">{forecastWindSpeed} km/h</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-text-muted font-bold">HUMIDITY SETTLE</span>
                      <input 
                        type="range" min="0" max="100" value={forecastHumidity}
                        onChange={(e) => setForecastHumidity(parseInt(e.target.value))}
                        className="w-full accent-cyan h-1 my-1" 
                      />
                      <span className="text-cyan font-bold text-right">{forecastHumidity}%</span>
                    </div>
                  </div>
                  
                  <div className="relative flex-1 min-h-[170px]">
                    <canvas ref={chartCanvasRef} className="w-full h-full absolute inset-0"></canvas>
                  </div>
                </div>

              </div>

            </div>

          </div>
        )}

        {/* TAB 2: AEROSHIELD SOLUTION & CFD SIMULATION */}
        {activeTab === 'solution' && (
          <div className="space-y-6 animate-[fadeIn_0.4s_ease-out]">
            
            {/* Split Simulator Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Left Column: Canvas Simulator (8cols) */}
              <div className="lg:col-span-8 glass-panel relative flex flex-col">
                <div className="flex justify-between items-center mb-3">
                  <div>
                    <h2 className="font-orbitron text-base font-bold text-cyan">CFD Aerodynamic Fluid & Particle Simulator</h2>
                    <p className="text-xs text-text-secondary">Real-time drag profiles and particulate trapping physics</p>
                  </div>
                  
                  {/* Silt Material selector dropdown */}
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] uppercase font-bold text-text-secondary">Silt Type:</label>
                    <select 
                      value={cargoMaterial}
                      onChange={(e) => setCargoMaterial(e.target.value)}
                      className="bg-navy-900 border border-cyan/20 rounded px-2 py-0.5 text-xs text-white outline-none cursor-pointer focus:border-cyan"
                    >
                      <option value="coal">Coal Silt (PM10)</option>
                      <option value="iron">Iron Ore Dust (PM5.0)</option>
                      <option value="cement">Cement Silt (PM2.5)</option>
                    </select>
                  </div>
                </div>

                {/* Wind Tunnel Canvas Frame */}
                <div className="relative w-full overflow-hidden bg-black rounded-lg border border-cyan/15 aspect-[16/9]">
                  <canvas ref={simCanvasRef} className="w-full h-full block"></canvas>
                  
                  {/* Canvas HUD overlays */}
                  <div className="absolute top-4 left-4 font-mono text-[10px] text-cyan/70 space-y-1 bg-navy-950/70 p-2.5 rounded border border-cyan/10">
                    <div className="font-bold border-b border-cyan/20 pb-0.5 text-cyan">FLUID HUD TELEMETRY</div>
                    <div>Reynolds No: <span className="text-white">{telemetry.reynolds_number.toLocaleString()}</span></div>
                    <div>Drag Coeff (Cd): <span className="text-white">{telemetry.drag_coefficient.toFixed(2)}</span></div>
                    <div>Power Loss: <span className="text-white">{telemetry.drag_power_kw} kW ({telemetry.drag_power_hp} hp)</span></div>
                    <div>Nozzle Flow: <span className="text-white">{telemetry.misting_flow_rate} L/min</span></div>
                    <div className="flex items-center gap-1.5 mt-1 border-t border-cyan/10 pt-1">
                      <span>Trap efficiency:</span>
                      <span className={`font-bold ${shieldActive ? 'text-mint' : 'text-neonRed'}`}>{telemetry.trapping_efficiency}%</span>
                    </div>
                  </div>

                  {/* Simulator Control Widgets */}
                  <div className="absolute top-4 right-4 flex gap-3 z-20">
                    {/* Toggle Switch */}
                    <div className="flex items-center gap-3 bg-navy-950/80 px-3 py-1.5 rounded-full border border-cyan/20">
                      <span className={`font-orbitron text-[9px] font-bold tracking-wider ${shieldActive ? 'text-mint' : 'text-neonRed'}`}>
                        AEROSHIELD: {shieldActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                      <label className="relative inline-block w-11 h-[22px]">
                        <input 
                          type="checkbox" 
                          checked={shieldActive} 
                          onChange={(e) => setShieldActive(e.target.checked)}
                          className="opacity-0 w-0 h-0" 
                        />
                        <span className="switch-slider"></span>
                      </label>
                    </div>

                    <button 
                      onClick={resetSimulator}
                      className="bg-navy-950/80 border border-cyan/20 text-white hover:bg-cyan hover:text-navy-900 px-3 py-1.5 rounded-md text-[10px] font-orbitron transition-all"
                    >
                      RESET
                    </button>
                  </div>

                  {/* CFD Velocity Controller Overlay */}
                  <div className="absolute bottom-4 left-4 right-4 flex items-center gap-4 bg-navy-950/80 px-4 py-2.5 rounded-lg border border-cyan/20">
                    <span className="text-[10px] uppercase font-bold text-text-secondary font-orbitron min-w-[100px]">Vehicle Speed</span>
                    <input 
                      type="range" 
                      min="30" 
                      max="110" 
                      value={velocity}
                      onChange={(e) => setVelocity(parseInt(e.target.value))}
                      className="calc-slider flex-1" 
                    />
                    <span className="font-orbitron font-bold text-xs text-cyan min-w-[60px] text-right">{velocity} km/h</span>
                  </div>
                </div>

                {/* CFD Metrics Card Panel */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4">
                  <div className="bg-navy-950/40 border border-white/5 rounded p-2 text-center">
                    <div className="text-[8px] uppercase text-text-secondary">Drag Coefficient</div>
                    <div className="font-orbitron font-bold text-sm text-white">{telemetry.drag_coefficient.toFixed(2)}</div>
                  </div>
                  <div className="bg-navy-950/40 border border-white/5 rounded p-2 text-center">
                    <div className="text-[8px] uppercase text-text-secondary">Power Absorbed (Aerodynamic)</div>
                    <div className="font-orbitron font-bold text-sm text-white">{telemetry.drag_power_kw} kW</div>
                  </div>
                  <div className="bg-navy-950/40 border border-white/5 rounded p-2 text-center">
                    <div className="text-[8px] uppercase text-text-secondary">Total Nozzle Spray Rate</div>
                    <div className="font-orbitron font-bold text-sm text-white">{telemetry.misting_flow_rate} L/min</div>
                  </div>
                  {/* Rolling capture sparkline */}
                  <div className="bg-navy-950/40 border border-white/5 rounded p-2 flex flex-col justify-between">
                    <div className="flex justify-between items-center text-[8px] uppercase text-text-secondary">
                      <span>Trap Performance</span>
                      <span className={shieldActive ? 'text-mint' : 'text-neonRed'}>{Math.round(telemetry.trapping_efficiency)}%</span>
                    </div>
                    <div className="w-full h-5 mt-1 rounded overflow-hidden">
                      <canvas ref={sparklineCanvasRef} className="w-full h-full block" width="100" height="20"></canvas>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Right Column: Existing vs New Metrics (4cols) */}
              <div className="lg:col-span-4 glass-panel flex flex-col">
                <div className="mb-4">
                  <h2 className="font-orbitron text-base font-bold text-cyan">Before vs. After System Numbers</h2>
                  <p className="text-xs text-text-secondary">Mitigation delta based on {regions[selectedRegion].name} transit values</p>
                </div>

                <div className="flex-1 flex flex-col justify-between gap-4">
                  {/* AQI Comparison */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="border border-neonRed/35 bg-neonRed/5 rounded-lg p-3 text-center">
                      <div className="text-[8px] uppercase text-text-secondary">Existing AQI</div>
                      <div className="font-orbitron font-extrabold text-2xl text-white/80 line-through decoration-neonRed decoration-[1.5px]">{regions[selectedRegion].aqi}</div>
                      <div className="text-[8px] text-text-secondary mt-1">Severe particulate corridor</div>
                    </div>
                    <div className="border border-mint/45 bg-mint/5 rounded-lg p-3 text-center shadow-glow-mint">
                      <div className="text-[8px] uppercase text-mint">New Corridor AQI</div>
                      <div className="font-orbitron font-extrabold text-2xl text-mint">{Math.round(calculatedMetrics.visibility_index > 200 ? 55 : regions[selectedRegion].aqi * (1 - (coverage/100)*0.74))}</div>
                      <div className="text-[8px] text-mint mt-1">Acceptable/Healthy profile</div>
                    </div>
                  </div>

                  {/* Silt Outflow Rate */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="border border-neonRed/35 bg-neonRed/5 rounded-lg p-3 text-center">
                      <div className="text-[8px] uppercase text-text-secondary">Silt Outflow</div>
                      <div className="font-orbitron font-extrabold text-2xl text-white/80 line-through decoration-neonRed decoration-[1.5px]">{regions[selectedRegion].emissions_rate.toFixed(1)} kg</div>
                      <div className="text-[8px] text-text-secondary mt-1">per km traveled</div>
                    </div>
                    <div className="border border-mint/45 bg-mint/5 rounded-lg p-3 text-center shadow-glow-mint">
                      <div className="text-[8px] uppercase text-mint">New Outflow Rate</div>
                      <div className="font-orbitron font-extrabold text-2xl text-mint">{(regions[selectedRegion].emissions_rate * 0.06).toFixed(2)} kg</div>
                      <div className="text-[8px] text-mint mt-1">-94.0% reduction</div>
                    </div>
                  </div>

                  {/* Travel time delay */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="border border-neonRed/35 bg-neonRed/5 rounded-lg p-3 text-center">
                      <div className="text-[8px] uppercase text-text-secondary">Time Delay</div>
                      <div className="font-orbitron font-extrabold text-2xl text-white/80 line-through decoration-neonRed decoration-[1.5px]">{regions[selectedRegion].delay} min</div>
                      <div className="text-[8px] text-text-secondary mt-1">highway visibility hold</div>
                    </div>
                    <div className="border border-mint/45 bg-mint/5 rounded-lg p-3 text-center shadow-glow-mint">
                      <div className="text-[8px] uppercase text-mint">New delay time</div>
                      <div className="font-orbitron font-extrabold text-2xl text-mint">{Math.max(5, Math.round(regions[selectedRegion].delay * 0.15))} min</div>
                      <div className="text-[8px] text-mint mt-1">Normal visibility return</div>
                    </div>
                  </div>

                  <div className="bg-mint/5 border border-mint/15 rounded-lg p-3 text-xs">
                    <span className="font-bold text-mint">AeroShield Integration:</span> Guided tail panel CFRP stabilizes vortices. Ionized corona grid bar binds dust particles to atomized ruby-nozzle mist, settling silt into a waste collection hopper preventing resuspension.
                  </div>
                </div>
              </div>

            </div>

            {/* Interactive Tabbed Calculator / ROI Panel & Specs Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Toggled Calculators Panel */}
              <div className="glass-panel flex flex-col">
                <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-2">
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setCalculatorTab('environmental')}
                      className={`font-orbitron text-sm font-bold pb-1 transition-all ${
                        calculatorTab === 'environmental' ? 'text-cyan border-b-2 border-cyan' : 'text-text-secondary hover:text-white'
                      }`}
                    >
                      Environmental Impact
                    </button>
                    <button 
                      onClick={() => setCalculatorTab('financial')}
                      className={`font-orbitron text-sm font-bold pb-1 transition-all ${
                        calculatorTab === 'financial' ? 'text-cyan border-b-2 border-cyan' : 'text-text-secondary hover:text-white'
                      }`}
                    >
                      Financial ROI
                    </button>
                  </div>
                  
                  {calculatorTab === 'environmental' && (
                    <button 
                      onClick={generateReport}
                      className="bg-cyan/10 border border-cyan text-cyan hover:bg-cyan hover:text-navy-900 px-3 py-1 rounded text-[10px] font-orbitron font-bold tracking-wide transition-all shadow-glow-cyan"
                    >
                      GENERATE REPORT
                    </button>
                  )}
                </div>

                {/* ENVIRONMENTAL TAB */}
                {calculatorTab === 'environmental' && (
                  <div className="space-y-4 animate-[fadeIn_0.2s_ease-out]">
                    {/* Slider 1: Fleet Coverage */}
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-text-secondary">Fleet Equipment Coverage</span>
                        <span className="font-orbitron font-bold text-cyan">{coverage}%</span>
                      </div>
                      <input 
                        type="range" min="0" max="100" value={coverage}
                        onChange={(e) => setCoverage(parseInt(e.target.value))}
                        className="calc-slider" 
                      />
                    </div>

                    {/* Slider 2: Mileage */}
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-text-secondary">Average Daily Mileage per Truck</span>
                        <span className="font-orbitron font-bold text-cyan">{mileage} km</span>
                      </div>
                      <input 
                        type="range" min="20" max="300" value={mileage}
                        onChange={(e) => setMileage(parseInt(e.target.value))}
                        className="calc-slider" 
                      />
                    </div>

                    {/* Slider 3: Water Pressure */}
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-text-secondary">Misting Water Pump Operating Pressure</span>
                        <span className="font-orbitron font-bold text-cyan">{pressure} bar</span>
                      </div>
                      <input 
                        type="range" min="10" max="100" value={pressure}
                        onChange={(e) => setPressure(parseInt(e.target.value))}
                        className="calc-slider" 
                      />
                    </div>

                    {/* Output Table */}
                    <div className="border-t border-white/5 pt-3">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="text-text-secondary border-b border-white/5 uppercase text-[9px] tracking-wider">
                            <th className="py-2">Environmental Parameter</th>
                            <th className="py-2 text-center">Baseline</th>
                            <th className="py-2 text-right">With AeroShield</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b border-white/5">
                            <td className="py-2 text-text-secondary">Aggregate PM10 Released (Tons/Day)</td>
                            <td className="py-2 text-center text-white/50 line-through">{calculatedMetrics.baseline_pm10.toFixed(2)} T</td>
                            <td className="py-2 text-right font-bold text-mint">{calculatedMetrics.mitigated_pm10.toFixed(2)} T</td>
                          </tr>
                          <tr className="border-b border-white/5">
                            <td className="py-2 text-text-secondary">Transit Corridor Visibility (Meters)</td>
                            <td className="py-2 text-center">25m</td>
                            <td className="py-2 text-right font-bold text-mint">{calculatedMetrics.visibility_index.toFixed(0)}m</td>
                          </tr>
                          <tr className="border-b border-white/5">
                            <td className="py-2 text-text-secondary">Average Fleet Fuel Economy (km/L)</td>
                            <td className="py-2 text-center text-white/50 line-through">2.80 km/L</td>
                            <td className="py-2 text-right font-bold text-mint">{calculatedMetrics.avg_fuel_economy.toFixed(2)} km/L</td>
                          </tr>
                          <tr className="bg-mint/5">
                            <td className="py-2 px-2 text-mint font-semibold">Total Daily CO₂ Abatement</td>
                            <td className="py-2 text-center text-mint font-bold">-</td>
                            <td className="py-2 px-2 text-right text-mint font-bold">{calculatedMetrics.co2_saved_tons.toFixed(1)} Tons</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* FINANCIAL ROI TAB */}
                {calculatorTab === 'financial' && (
                  <div className="space-y-4 animate-[fadeIn_0.2s_ease-out]">
                    <div className="grid grid-cols-2 gap-4">
                      {/* Slider 1: Fleet Size */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-text-secondary">Fleet Size (Vehicles)</span>
                          <span className="font-orbitron font-bold text-cyan">{fleetSize}</span>
                        </div>
                        <input 
                          type="range" min="10" max="300" value={fleetSize}
                          onChange={(e) => setFleetSize(parseInt(e.target.value))}
                          className="calc-slider" 
                        />
                      </div>
                      {/* Slider 2: Diesel Cost */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-text-secondary">Diesel Cost (INR/L)</span>
                          <span className="font-orbitron font-bold text-cyan">₹{dieselPrice}</span>
                        </div>
                        <input 
                          type="range" min="80" max="120" value={dieselPrice}
                          onChange={(e) => setDieselPrice(parseInt(e.target.value))}
                          className="calc-slider" 
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      {/* Slider 3: Kit Cost */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-text-secondary">System Kit Cost (per truck)</span>
                          <span className="font-orbitron font-bold text-cyan">₹{(kitCost/1000).toFixed(0)}k</span>
                        </div>
                        <input 
                          type="range" min="50000" max="300000" step="10000" value={kitCost}
                          onChange={(e) => setKitCost(parseInt(e.target.value))}
                          className="calc-slider" 
                        />
                      </div>
                      {/* Slider 4: Install Cost */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-text-secondary">Installation Cost</span>
                          <span className="font-orbitron font-bold text-cyan">₹{(installCost/1000).toFixed(0)}k</span>
                        </div>
                        <input 
                          type="range" min="5000" max="50000" step="2500" value={installCost}
                          onChange={(e) => setInstallCost(parseInt(e.target.value))}
                          className="calc-slider" 
                        />
                      </div>
                    </div>

                    {/* ROI outputs */}
                    <div className="border-t border-white/5 pt-3 grid grid-cols-2 gap-3 text-xs">
                      <div className="bg-navy-950/40 p-2.5 rounded border border-white/5">
                        <span className="text-[9px] uppercase text-text-secondary block">Total CapEx Investment</span>
                        <span className="font-orbitron font-bold text-white text-base">₹{(roiMetrics.total_investment / 100000).toFixed(2)} Lakhs</span>
                      </div>
                      <div className="bg-mint/5 p-2.5 rounded border border-mint/20 shadow-glow-mint">
                        <span className="text-[9px] uppercase text-mint block">Amortization Payback Period</span>
                        <span className="font-orbitron font-bold text-mint text-base">{roiMetrics.payback_months} Months</span>
                      </div>
                      <div className="bg-navy-950/40 p-2.5 rounded border border-white/5">
                        <span className="text-[9px] uppercase text-text-secondary block">Daily Diesel Savings</span>
                        <span className="font-orbitron font-bold text-white text-base">{roiMetrics.daily_savings_liters.toFixed(0)} Liters/day</span>
                      </div>
                      <div className="bg-navy-950/40 p-2.5 rounded border border-white/5">
                        <span className="text-[9px] uppercase text-text-secondary block">Yearly Savings (Operating)</span>
                        <span className="font-orbitron font-bold text-white text-base">₹{(roiMetrics.yearly_savings_inr / 100000).toFixed(2)} Lakhs</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Material specifications explorer */}
              <div className="glass-panel flex flex-col">
                <div className="mb-4">
                  <h2 className="font-orbitron text-base font-bold text-cyan">Technology Materials Specifications</h2>
                  <p className="text-xs text-text-secondary">Click modules below to inspect engineering and material attributes</p>
                </div>

                <div className="space-y-3">
                  {Object.keys(materialsDb).map((key) => {
                    const mat = materialsDb[key];
                    const isActive = selectedMaterial === key;
                    return (
                      <div 
                        key={key} 
                        onClick={() => setSelectedMaterial(key)}
                        className={`border rounded-lg p-3 cursor-pointer transition-all duration-300 ${
                          isActive ? 'border-cyan bg-navy-800/80' : 'border-white/5 bg-navy-950/20 hover:bg-navy-800/20'
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-orbitron font-bold text-xs">{mat.name}</span>
                          <span className="text-[9px] bg-cyan/15 text-cyan border border-cyan/25 font-bold px-2 py-0.5 rounded uppercase">
                            {mat.tag}
                          </span>
                        </div>
                        {isActive && (
                          <div className="mt-3 space-y-3 border-t border-white/5 pt-3 animate-[fadeIn_0.2s_ease-out]">
                            <p className="text-xs text-text-secondary leading-relaxed">{mat.desc}</p>
                            
                            <div className="grid grid-cols-2 gap-4">
                              <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[10px]">
                                {mat.specs.map((sp, idx) => (
                                  <div key={idx} className="flex flex-col">
                                    <span className="text-text-muted">{sp.lbl}</span>
                                    <span className="font-bold">{sp.val}</span>
                                  </div>
                                ))}
                              </div>

                              {/* Technical Vector curve drawing */}
                              <div className="bg-navy-950 border border-cyan/10 rounded p-2 flex flex-col justify-between">
                                <div className="text-[8px] text-cyan/70 font-mono">SPECIFICATION COEFFICIENT CURVE</div>
                                <div className="w-full h-10 mt-1 flex items-end">
                                  <svg className="w-full h-full" viewBox="0 0 100 40">
                                    <path 
                                      d={key === 'boattail' ? 'M 10 35 Q 40 30 50 15 T 90 5' : key === 'nozzles' ? 'M 10 35 L 30 25 L 50 20 L 70 8 L 90 5' : key === 'electro' ? 'M 10 35 Q 25 35 40 25 T 90 10' : 'M 10 35 L 90 15'} 
                                      fill="none" stroke="#00FF87" strokeWidth="1.5" 
                                    />
                                    <line x1="10" y1="5" x2="10" y2="35" stroke="rgba(255,255,255,0.1)" strokeWidth="0.5" />
                                    <line x1="10" y1="35" x2="90" y2="35" stroke="rgba(255,255,255,0.1)" strokeWidth="0.5" />
                                  </svg>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>

          </div>
        )}

      </main>

      {/* COMPLIANCE REPORT MODAL DIALOG */}
      {showReport && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-center items-center p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-xl shadow-2xl overflow-hidden max-w-3xl w-full flex flex-col max-h-[90vh]">
            <div className="bg-navy-950 px-6 py-4 flex justify-between items-center border-b border-cyan/20">
              <h2 className="font-orbitron font-bold text-white text-sm">Diagnostic Environmental Report</h2>
              <button 
                onClick={() => setShowReport(false)}
                className="text-white/60 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>
            
            {/* HTML report scrollable area */}
            <div className="p-6 overflow-y-auto flex-1 bg-gray-50">
              <div dangerouslySetInnerHTML={{ __html: reportHtml }}></div>
            </div>
            
            {/* Modal actions */}
            <div className="bg-gray-100 px-6 py-3 flex justify-end gap-3 border-t border-gray-200">
              <button 
                onClick={() => setShowReport(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 rounded text-xs font-semibold"
              >
                Close
              </button>
              <button 
                onClick={handlePrint}
                className="px-4 py-2 bg-cyan text-navy-900 font-bold hover:shadow-glow-cyan rounded text-xs font-orbitron"
              >
                Print Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // Tab switching wrapper that triggers custom graph updates
  function switchTab(tabId) {
    setActiveTab(tabId);
    if (tabId === 'pain-points') {
      setTimeout(() => {
        chartCanvasRef.current && drawAqiChart();
      }, 100);
    }
  }

  // Handle map tooltip move
  function handleMapMouseMove(e, regionId) {
    const data = regions[regionId];
    setTooltip({
      show: true,
      x: e.pageX + 15,
      y: e.pageY - 15,
      content: `
        <strong style="color:#00F0FF;">${data.name}</strong><br/>
        AQI: <span style="font-weight:bold; color:${data.aqi >= 200 ? '#FF3B30' : data.aqi >= 100 ? '#FFD200' : '#00FF87'}">${data.aqi}</span><br/>
        Silt Load: ${data.silt_load}
      `
    });
  }

  function handleMapMouseOut() {
    setTooltip(prev => ({ ...prev, show: false }));
  }

  function resetSimulator() {
    setShieldActive(false);
    setVelocity(70);
    sparklineDataRef.current = [];
  }
}

export default App;
