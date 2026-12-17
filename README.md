# Práctica 3 SD – Predicción de consumo eléctrico

Aplicación distribuida con microservicios REST en Node.js y MongoDB.

- `prediction-service/model/modelo.onnx`: red MLP (7 → 64 → 32 → 1) entrenada en Kaggle y exportada a ONNX. R² en test: 0,746.
- `prediction-service/model/normalizacion.json`: medias y desviaciones del StandardScaler del entrenamiento.

## prediction-service (puerto 3002)

```
cd prediction-service
npm install
node server.js
```

- `GET  /features` → nombres de las 7 features, en orden.
- `POST /predictions` con `{"features": [consumo_t, consumo_t-1, consumo_t-2, hora, dia_semana, mes, dia_mes]}` → `{"prediction": ...}`.
  Ejemplo: `{"features": [0.031, 7.191, 67.65, 13, 0, 1, 8]}` → unos 54 (real: 58,66).
- Si no se envían 7 números → `400 Bad Request`.

## acquisition-service (puerto 3001)

Basado en el boilerplate https://github.com/irenfonseca/acquisition-service.

```
cd acquisition-service
copy .env.example .env      # y poner el TOKEN de KUNNA
npm install
npm start                   # = node --use-system-ca server.js
```

Necesita MongoDB en marcha (por ejemplo: `docker run -d --name mongodb -p 27017:27017 mongo:7`).

- `GET  /health` → `{"status":"ok","service":"acquisition-service"}`
- `POST /samples` (body `{}`) → pide 3 días a KUNNA, genera las 7 features, guarda la muestra en `prepared_samples` y responde `201` con `{dataId, features, featureCount, createdAt}`.

Docker:
```
docker build -t acquisition-service:1.0 .
docker run --name acquisition-service -p 3001:3001 --env-file .env.docker acquisition-service:1.0
```
(`.env.docker` = `.env` con `MONGO_URI=mongodb://host.docker.internal:27017/prediction`)

## orchestrator-service (puerto 8080)

- `GET  /health`
- `POST /executions` (body `{}`) → llama a `POST /samples` (acquisition) y a `POST /predictions` (prediction) y devuelve `{dataId, predictionId, prediction, timestamp}`. Errores: 502 si falla un servicio, 504 si tardan demasiado.

## Todo junto con Docker Compose

Requisito: `acquisition-service/.env` con el TOKEN de KUNNA.

```
docker compose up --build -d
docker compose ps
docker compose logs orchestrator-service
docker compose down
```

MongoDB del Compose queda accesible desde Compass en `mongodb://localhost:27018`.

## frontend (puerto 80)

Página estática (HTML + Bootstrap 5 + JavaScript) servida con Apache (`httpd:2.4`). El botón hace `POST http://localhost:8080/executions` al orquestador (CORS habilitado en el orquestador).

Abrir: http://localhost
Actualizar solo el frontend: `docker compose up -d --build frontend`
