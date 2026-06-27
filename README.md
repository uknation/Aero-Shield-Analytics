# AeroShield Heavy Transit Dust Mitigation Dashboard

A modern, high-fidelity analytics and simulation portal built to analyze, model, and mitigate road silt resuspension caused by heavy multi-axle dump trucks along the **Raipur-Bhilai transit corridor (NH-53/NH-30)** in Chhattisgarh, India.

---

## 🚀 Key Features

1. **Chhattisgarh GIS Map Analyzer**: Interactive SVG-based map supporting dynamically toggled heatmap layers (AQI Heatmaps, Heavy Traffic Densities, and Exposed Population Risk Indexes).
2. **CFD Fluid & Particle Wind Tunnel**: Real-time canvas physics simulation showing truck aerodynamics, wake vortex turbulence, mist nozzle spray collisions, and electrostatic precipitation.
3. **Multi-Axle Cargo Silt Custom Physics**: Selection profiles for different cargo silts affecting particle size, weight, and drag inertia (Coal Silt PM10, Iron Ore Dust PM5.0, and Cement Silt PM2.5).
4. **Machine Learning 12h AQI Forecast**: Dashboards providing traffic surge modifiers, wind speed dispersion modeling, and humidity effects to project future regional AQI shifts using regression-based simulations.
5. **Financial ROI Amortization Engine**: Comprehensive calculations determining CapEx equipment investment payback cycles based on 12% aerodynamic drag reduction and fuel mileage savings.
6. **Unified Single-Port Deployment**: Packages both the frontend (React + Tailwind CSS v3) and backend (FastAPI) as a single container running on port 8000.

---

## 🛠️ Technology Stack

- **Frontend**: React SPA, Vite 4, Tailwind CSS v3, HTML5 Canvas API.
- **Backend**: Python 3, FastAPI, Uvicorn, Pydantic validation.
- **Containerization**: Docker, Docker Compose.

---

## 💻 How to Start the Portal

### Option A: Running with Docker (Recommended)
Ensure Docker and Docker Compose are installed, then run:
```bash
docker-compose up --build
```
Navigate to `http://localhost:8000` in your web browser.

### Option B: Running Locally (Without Docker)
1. **Compile React Production Assets**:
   ```bash
   npm run build
   ```
2. **Install Python Packages**:
   ```bash
   pip install fastapi uvicorn pydantic
   ```
3. **Launch the FastAPI Server**:
   ```bash
   python -m uvicorn main:app --port 8000
   ```
4. Navigate to `http://localhost:8000`.
