import express, { Router } from 'express';
import {
	iniciarMigracion,
	obtenerReporte,
	pausarMigracion,
	reanudarMigracion,
} from '../../servicios/migracion/ServicioDeMigracion.js';
import { exigirSesion } from '../middleware/autenticacion.js';
import { exigirPermiso } from '../middleware/autorizacion.js';
import { validarId } from '../middleware/validarId.js';

const leerArchivo = express.raw({ type: 'text/csv', limit: '5mb' });

export const rutasDeMigracion = Router();
rutasDeMigracion.use(exigirSesion, exigirPermiso('MigrarDatosLegados'));

rutasDeMigracion.param('id', validarId('La migración no existe'));

rutasDeMigracion.post('/', leerArchivo, async (req, res) => {
	const resultado = await iniciarMigracion({
		archivo: req.body,
		nombreArchivo: req.query.nombreArchivo,
		administradorId: req.usuario.id,
	});
	res.status(resultado.pendienteDeReconciliacion ? 202 : 201).json(resultado);
});

rutasDeMigracion.post('/:id/pausar', async (req, res) => {
	res.json(await pausarMigracion(req.params.id));
});

rutasDeMigracion.post('/:id/reanudar', leerArchivo, async (req, res) => {
	const resultado = await reanudarMigracion(req.params.id, req.body);
	res.status(resultado.pendienteDeReconciliacion ? 202 : 200).json(resultado);
});

rutasDeMigracion.get('/:id/inconsistencias', async (req, res) => {
	res.json(await obtenerReporte(req.params.id));
});
