import { Router } from 'express';
import {
	enviarSolicitud,
	exportarXML,
	listarDistribuidoresActivos,
	listarSolicitudes,
	obtenerSolicitud,
	solicitarDominio,
} from '../../servicios/solicitudes/ServicioDeSolicitudes.js';
import { exigirSesion } from '../middleware/autenticacion.js';
import { exigirPermiso } from '../middleware/autorizacion.js';
import { validarId } from '../middleware/validarId.js';

export const rutasDeSolicitudes = Router();
rutasDeSolicitudes.use(exigirSesion, exigirPermiso('SolicitarDominio'));
rutasDeSolicitudes.param('id', validarId('La solicitud no existe'));

rutasDeSolicitudes.get('/distribuidores', async (req, res) => {
	res.json(await listarDistribuidoresActivos());
});
rutasDeSolicitudes.get('/', async (req, res) => {
	res.json(await listarSolicitudes(req.usuario.id));
});
rutasDeSolicitudes.post('/', async (req, res) => {
	res.status(201).json(await solicitarDominio(req.usuario, req.body ?? {}));
});
rutasDeSolicitudes.get('/:id', async (req, res) => {
	res.json(await obtenerSolicitud(req.usuario.id, req.params.id));
});
rutasDeSolicitudes.get('/:id/xml', async (req, res) => {
	const { nombre, contenido } = await exportarXML(req.usuario.id, req.params.id);
	res.type('application/xml').attachment(`solicitud-${nombre}.xml`).send(contenido);
});
rutasDeSolicitudes.post('/:id/envio', async (req, res) => {
	res.json(await enviarSolicitud(req.usuario.id, req.params.id));
});
