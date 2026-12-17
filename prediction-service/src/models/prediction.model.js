const mongoose = require("mongoose");

// Esquema de una predicción guardada en MongoDB
const predictionSchema = new mongoose.Schema({
  // Muestra de entrada (referencia al documento de prepared_samples)
  dataId: { type: String },
  source: { type: String },
  correlationId: { type: String },

  // Entradas sin normalizar y resultado del modelo
  features: {
    type: [Number],
    required: true,
    validate: {
      validator: values => values.length === 7 && values.every(Number.isFinite),
      message: "Expected seven finite numeric features"
    }
  },
  prediction: { type: Number, required: true },

  // Metadatos del modelo y de la ejecución
  modelVersion: { type: String, required: true },
  latencyMs: { type: Number, required: true }
}, {
  timestamps: true,
  collection: "predictions"
});

module.exports = mongoose.model("Prediction", predictionSchema);
