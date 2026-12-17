const kunnaService = require(
    '../services/kunna.service'
);

const sampleService = require(
    '../services/sample.service'
);

function health(req, res) {

    res.status(200).json({
        status: 'ok',
        service: 'acquisition-service'
    });
}

async function createSample(req, res) {

    try {

        // Adquirir la muestra (datos de KUNNA + features)
        const sampleData = await kunnaService.acquireSample();

        // Almacenar la muestra en MongoDB
        const sample = await sampleService.saveSample(sampleData);

        // Construir la respuesta según el contrato
        res.status(201).json({
            dataId: sample._id,
            features: sample.features,
            featureCount: sample.featureCount,
            createdAt: sample.createdAt
        });

    } catch (error) {

        if (error.code === 'NOT_IMPLEMENTED') {
            return res.status(501).json({
                message: error.message
            });
        }

        console.error(error);

        // Error al hablar con KUNNA (fuente externa) -> 502 Bad Gateway
        if (error.code === 'KUNNA_ERROR' || error.name === 'TypeError') {
            return res.status(502).json({
                message: 'Error obtaining data from KUNNA',
                detail: error.message
            });
        }

        res.status(500).json({
            message: 'Internal server error'
        });
    }
}

module.exports = {
    health,
    createSample
};