# Stage 1: Build the React Frontend
FROM node:16-alpine AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Stage 2: Build the FastAPI Backend & Serve Unified Application
FROM python:3.10-slim AS backend-runner
WORKDIR /app

# Install dependencies
RUN pip install --no-cache-dir fastapi uvicorn pydantic

# Copy python backend code
COPY main.py .

# Copy static frontend build from Stage 1
COPY --from=frontend-builder /app/dist ./dist

# Expose single-port service
EXPOSE 8000

# Start server
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
