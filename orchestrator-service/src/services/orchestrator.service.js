const crypto = require('crypto');

const ACQUISITION_URL = process.env.ACQUISITION_URL || 'http://localhost:3001/samples';
const PREDICTION_URL = process.env.PREDICTION_URL || 'http://localhost:3002/predictions';
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS) || 15000;

// Hace un POST con JSON a otro microservicio y devuelve la respuesta en JSON.
// Aquí el orquestador actúa como CLIENTE HTTP.
async function postJson(url, body, nombre) {
    let response;
    try {
        response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(TIMEOUT_MS)
        });
    } catch (err) {
        const error = new Error(
            err.name === 'TimeoutError'
                ? `${nombre} no responde a tiempo`
                : `No se puede conectar con ${nombre}: ${err.message}`
        );
        error.code = err.name === 'TimeoutError' ? 'TIMEOUT' : 'UPSTREAM_ERROR';
        throw error;
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const error = new Error(`${nombre} respondió ${response.status}: ${JSON.stringify(data)}`);
        error.code = 'UPSTREAM_ERROR';
        throw error;
    }

    return data;
}

// Flujo completo que se lanza cuando el frontend pulsa "Predecir"
async function runExecution() {
    // Identificador para seguir esta ejecución en los logs de todos los servicios
    const correlationId = crypto.randomUUID();

    // Fase 1: pedir una muestra nueva al acquisition-service
    const sample = await postJson(ACQUISITION_URL, {}, 'acquisition-service');
    console.log(`[${correlationId}] Muestra ${sample.dataId}:`, sample.features);

    // Fase 2: pedir la predicción al prediction-service con esas features
    const pred = await postJson(PREDICTION_URL, {
        features: sample.features,
        meta: {
            dataId: sample.dataId,
            source: 'orchestrator',
            correlationId
        }
    }, 'prediction-service');
    console.log(`[${correlationId}] Predicción ${pred.predictionId}: ${pred.prediction}`);

    // Respuesta compacta para el frontend
    return {
        dataId: sample.dataId,
        predictionId: pred.predictionId,
        prediction: pred.prediction,
        timestamp: pred.timestamp
    };
}

module.exports = {
    runExecution
};
