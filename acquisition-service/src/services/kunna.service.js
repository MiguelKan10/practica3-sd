// Configuración leída de las variables de entorno (.env)
const KUNNA_URL = process.env.KUNNA_URL;
const KUNNA_ALIAS = process.env.KUNNA_ALIAS;
const TOKEN = process.env.TOKEN;

const DAY_MS = 24 * 60 * 60 * 1000;

// Calcula el rango de fechas que pediremos a KUNNA.
// El modelo se entrenó con las lecturas del contador (una cada ~15 minutos),
// así que pedimos las lecturas de los últimos 2 días hasta ahora y usaremos las 3 más recientes.
function getTimeRange(now = new Date()) {
    const end = now;
    const start = new Date(end.getTime() - 2 * DAY_MS);
    return { start, end, predictionDate: end };
}

// TODO 1: llamar a la API de KUNNA con fetch
async function fetchKunna(timeStart, timeEnd) {
    const body = {
        time_range: {
            start: timeStart.toISOString(),
            end: timeEnd.toISOString()
        },
        filters: [
            { field: 'magnitude', values: ['electricityfacility'] },
            { field: 'device_id', values: [KUNNA_ALIAS] }
        ],
        options: { limit: 4000 }
    };

    const response = await fetch(KUNNA_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-token-open-api': TOKEN
        },
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        const error = new Error(`KUNNA_BAD_STATUS:${response.status}`);
        error.code = 'KUNNA_ERROR';
        throw error;
    }

    return response.json();
}

// TODO 2: quedarnos con la fecha y el consumo de cada lectura,
// ordenadas de la más reciente a la más antigua (igual que en los datos de entrenamiento).
function processMeasurements(data) {
    const records = data?.data?.records;

    if (!Array.isArray(records)) {
        const error = new Error('KUNNA_INVALID_RESULT');
        error.code = 'KUNNA_ERROR';
        throw error;
    }

    const measurements = records
        .map(r => ({ timestamp: new Date(r.timestamp), consumption: Number(r.value) }))
        .filter(m => !isNaN(m.timestamp) && Number.isFinite(m.consumption))
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 3);

    // Validar que tenemos las tres lecturas necesarias
    if (measurements.length < 3) {
        const error = new Error(`KUNNA devolvió ${measurements.length} lecturas; se necesitan 3`);
        error.code = 'KUNNA_ERROR';
        throw error;
    }

    return measurements;
}

// La predicción es para la siguiente lectura: última lectura + intervalo entre lecturas
function getPredictionDate(measurements) {
    const intervalo = measurements[0].timestamp - measurements[1].timestamp;
    return new Date(measurements[0].timestamp.getTime() + intervalo);
}

// Partes de la fecha en hora de España (como en los datos de entrenamiento)
function partesFechaEspaña(fecha) {
    const partes = Object.fromEntries(
        new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Europe/Madrid', hourCycle: 'h23',
            year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', weekday: 'short'
        }).formatToParts(fecha).map(p => [p.type, p.value])
    );
    const dias = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }; // lunes = 0 (como Python)
    return {
        hora: Number(partes.hour),
        diaSemana: dias[partes.weekday],
        mes: Number(partes.month),       // 1 - 12
        diaMes: Number(partes.day)       // 1 - 31
    };
}

// TODO 3: construir el vector de 7 features en el orden del contrato.
// Ojo: en JavaScript domingo = 0 y enero = 0; en Python (entrenamiento) lunes = 0 y enero = 1.
function buildFeatures(measurements, predictionDate) {
    const { hora, diaSemana, mes, diaMes } = partesFechaEspaña(predictionDate);

    return [
        measurements[0].consumption, // consumo_t
        measurements[1].consumption, // consumo_t-1
        measurements[2].consumption, // consumo_t-2
        hora,
        diaSemana,
        mes,
        diaMes
    ];
}

// Adquiere una muestra completa: rango de fechas, datos de KUNNA y features
async function acquireSample() {
    const timeRange = getTimeRange();

    // TODO 1: Obtener los datos desde KUNNA.
    const data = await fetchKunna(timeRange.start, timeRange.end);

    // TODO 2: Procesar los datos recibidos.
    const measurements = processMeasurements(data);

    // TODO 3: Construir el vector de siete features (para la siguiente lectura).
    timeRange.predictionDate = getPredictionDate(measurements);
    const features = buildFeatures(measurements, timeRange.predictionDate);
    console.log('Features generadas:', features);

    // TODO 4: Devolver la muestra (con todo lo que guardaremos en MongoDB).
    return {
        source: 'KUNNA',
        deviceId: KUNNA_ALIAS,
        magnitude: 'electricityfacility',
        metric: 'kWh',
        timeStart: timeRange.start,
        timeEnd: timeRange.end,
        predictionDate: timeRange.predictionDate,
        measurements,
        features,
        featureCount: features.length
    };
}

module.exports = {
    getTimeRange,
    processMeasurements,
    buildFeatures,
    acquireSample
};
