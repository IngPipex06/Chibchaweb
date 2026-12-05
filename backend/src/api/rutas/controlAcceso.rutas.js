import { Router } from 'express';
import * as ServicioDeAutenticacion from '../../servicios/controlAcceso/ServicioDeAutenticacion.js';
import { registrarCliente } from '../../servicios/perfilesClientes/ServicioDeClientes.js';
import { exigirSesion } from '../middleware/autenticacion.js';

export const rutasDeControlDeAcceso = Router();

rutasDeControlDeAcceso.post('/registro', async (req, res) => {
	const resultado = await registrarCliente(req.body ?? {}, req.ip);
	res.status(resultado.pendienteDeReconciliacion ? 202 : 201).json(resultado);
});

rutasDeControlDeAcceso.post('/sesion', async (req, res) => {
	res.json(await ServicioDeAutenticacion.iniciarSesion(req.body ?? {}));
});

rutasDeControlDeAcceso.post('/recuperacion/pregunta', async (req, res) => {
	res.json(await ServicioDeAutenticacion.obtenerPreguntaDeSeguridad(req.body ?? {}));
});

rutasDeControlDeAcceso.post('/recuperacion', async (req, res) => {
	await ServicioDeAutenticacion.recuperarContraseña(req.body ?? {});
	res.status(204).end();
});

rutasDeControlDeAcceso.get('/perfil', exigirSesion, (req, res) => {
	res.json(ServicioDeAutenticacion.obtenerPerfil(req.usuario));
});
