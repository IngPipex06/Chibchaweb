import { Router } from 'express';
import {
	abrirTicket,
	anotarAvance,
	escalarTicket,
	listarSitios,
	listarTicketsDelCliente,
	resolverTicket,
	tomarTicket,
	verTablero,
} from '../../servicios/soporte/ServicioDeTickets.js';
import { exigirSesion } from '../middleware/autenticacion.js';
import { exigirPermiso } from '../middleware/autorizacion.js';
import { validarId } from '../middleware/validarId.js';

const deCliente = exigirPermiso('EnviarSolicitudDeSoporte');
const deTécnico = exigirPermiso('GestionarSolicitudesDeSoporte');

export const rutasDeSoporte = Router();
rutasDeSoporte.use(exigirSesion);
rutasDeSoporte.param('id', validarId('El ticket no existe'));

rutasDeSoporte.get('/sitios', deCliente, async (req, res) => {
	res.json(await listarSitios(req.usuario.id));
});
rutasDeSoporte.get('/tickets', deCliente, async (req, res) => {
	res.json(await listarTicketsDelCliente(req.usuario.id));
});
rutasDeSoporte.post('/tickets', deCliente, async (req, res) => {
	res.status(201).json(await abrirTicket(req.usuario.id, req.body ?? {}));
});
rutasDeSoporte.get('/tablero', deTécnico, async (req, res) => {
	res.json(await verTablero(req.usuario, req.query));
});
rutasDeSoporte.post('/tickets/:id/toma', deTécnico, async (req, res) => {
	res.json(await tomarTicket(req.usuario, req.params.id));
});
rutasDeSoporte.post('/tickets/:id/resolucion', deTécnico, async (req, res) => {
	res.json(await resolverTicket(req.usuario, req.params.id, req.body ?? {}));
});
rutasDeSoporte.post('/tickets/:id/escalamiento', deTécnico, async (req, res) => {
	res.json(await escalarTicket(req.usuario, req.params.id, req.body ?? {}));
});
rutasDeSoporte.put('/tickets/:id/nota', deTécnico, async (req, res) => {
	res.json(await anotarAvance(req.usuario, req.params.id, req.body ?? {}));
});
