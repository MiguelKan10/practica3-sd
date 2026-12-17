# Práctica 3 SD – Predicción de consumo eléctrico

Aplicación distribuida con microservicios REST en Node.js y MongoDB.

- `prediction-service/model/modelo.onnx`: red MLP (7 → 64 → 32 → 1) entrenada en Kaggle y exportada a ONNX. R² en test: 0,746.
- `prediction-service/model/normalizacion.json`: medias y desviaciones del StandardScaler del entrenamiento.
