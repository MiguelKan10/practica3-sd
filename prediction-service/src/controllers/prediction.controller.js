const predictionService = require("../services/prediction.service");

// GET /health: ¿está el servicio en funcionamiento?
function health(req, res) {
  res.status(200).json({
    status: "ok",
    service: "prediction-service"
  });
}

// GET /ready: ¿está el modelo cargado y listo para predecir?
function ready(req, res) {
  const isReady = predictionService.isReady();
  const body = {
    ready: isReady,
    modelVersion: predictionService.getModelVersion()
  };
  if (!isReady) body.message = "Model is not ready";
  res.status(isReady ? 200 : 503).json(body);
}

// GET /features: nombres de las características
function getFeatures(req, res) {
  res.json({
    features: predictionService.getFeatures()
  });
}

// POST /predictions: validar, normalizar, predecir, guardar y responder
async function predict(req, res) {
  const inicio = Date.now();

  try {
    const { features, meta = {} } = req.body || {};

    const prediccion = await predictionService.predict(features);
    const latencyMs = Date.now() - inicio;

    const guardada = await predictionService.savePrediction({
      features,
      prediction: prediccion,
      dataId: meta.dataId,
      source: meta.source,
      correlationId: meta.correlationId,
      latencyMs
    });

    res.status(201).json({
      predictionId: guardada._id,
      prediction: prediccion,
      timestamp: guardada.createdAt,
      latencyMs
    });
  } catch (error) {
    console.error(error);
    const status = error.status || 500;
    res.status(status).json({
      error: status === 500 ? "Error al ejecutar la predicción" : error.message
    });
  }
}

module.exports = {
  health,
  ready,
  getFeatures,
  predict
};
