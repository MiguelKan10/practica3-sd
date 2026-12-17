const orchestratorService = require('../services/orchestrator.service');

function health(req, res) {
    res.status(200).json({
        status: 'ok',
        service: 'orchestrator-service'
    });
}

async function createExecution(req, res) {
    try {
        const resultado = await orchestratorService.runExecution();
        res.status(200).json(resultado);
    } catch (error) {
        console.error(error.message);

        // Fallo en acquisition o prediction -> 502 Bad Gateway
        if (error.code === 'UPSTREAM_ERROR') {
            return res.status(502).json({ message: error.message });
        }
        // El flujo tardó demasiado -> 504 Gateway Timeout
        if (error.code === 'TIMEOUT') {
            return res.status(504).json({ message: error.message });
        }
        // Error inesperado en el propio orquestador
        res.status(500).json({ message: 'Internal server error' });
    }
}

module.exports = {
    health,
    createExecution
};
