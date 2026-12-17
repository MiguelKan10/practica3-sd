// Configuración leída de las variables de entorno (.env)
const KUNNA_URL = process.env.KUNNA_URL;
const KUNNA_ALIAS = process.env.KUNNA_ALIAS;
const TOKEN = process.env.TOKEN;

const DAY_MS = 24 * 60 * 60 * 1000;

// Calcula el rango de fechas que pediremos a KUNNA.
// Si son las 23:00 o más, predecimos mañana; si no, predecimos hoy.
// Pedimos los 3 días anteriores a la fecha objetivo: [start, end).
function getTimeRange(now = new Date()) {
    const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const predictionDate = now.getHours() >= 23
        ? new Date(today.getTime() + DAY_MS)
        : today;

    const end = predictionDate;                          // final exclusivo
    const start = new Date(end.getTime() - 3 * DAY_MS);  // 3 días antes

    return { start, end, predictionDate };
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

// TODO 2: quedarnos con fecha y consumo de cada día,
// ordenados del más reciente al más antiguo.
function processMeasurements(data) {
    const records = data?.data?.records;

    if (!Array.isArray(records)) {
        const error = new Error('KUNNA_INVALID_RESULT');
        error.code = 'KUNNA_ERROR';
        throw error;
    }

    // Agrupar por día (si KUNNA ya da un registro por día, queda igual;
    // si da varios registros en un mismo día, se suman)
    const porDia = new Map();
    for (const r of records) {
        const value = Number(r.value);
        if (!r.timestamp || !Number.isFinite(value)) continue;
        const day = new Date(r.timestamp).toISOString().slice(0, 10);
        const actual = porDia.get(day) || { timestamp: r.timestamp, consumption: 0 };
        actual.consumption += value;
        porDia.set(day, actual);
    }

    // Ordenar del más reciente al más antiguo
    const measurements = [...porDia.values()]
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 3)
        .map(m => ({ timestamp: new Date(m.timestamp), consumption: m.consumption }));

    // Validar que tenemos los tres días necesarios
    if (measurements.length < 3) {
        const error = new Error(`KUNNA devolvió ${measurements.length} días; se necesitan 3`);
        error.code = 'KUNNA_ERROR';
        throw error;
    }

    return measurements;
}

// TODO 3: construir el vector de 7 features en el orden del contrato.
// Ojo: en JavaScript domingo = 0 y enero = 0; en Python (entrenamiento) lunes = 0 y enero = 1.
function buildFeatures(measurements, predictionDate) {
    const hora = predictionDate.getUTCHours();
    const diaSemana = (predictionDate.getUTCDay() + 6) % 7; // lunes = 0 ... domingo = 6
    const mes = predictionDate.getUTCMonth() + 1;           // 1 - 12
    const diaMes = predictionDate.getUTCDate();             // 1 - 31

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

    // TODO 3: Construir el vector de siete features.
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
