const express = require('express');
const cors = require('cors');
const orchestratorRoutes = require('./routes/orchestrator.routes');

const app = express();

// Permitir peticiones desde el frontend (otra dirección/puerto)
app.use(cors());

// Middleware para interpretar peticiones JSON
app.use(express.json());

// Registrar rutas
app.use('/', orchestratorRoutes);

module.exports = app;
