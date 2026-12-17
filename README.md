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
