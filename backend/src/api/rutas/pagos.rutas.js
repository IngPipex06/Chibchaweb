import { Router } from 'express';
import {
	agregarMedio,
	ejecutarCobros,
	eliminarMedio,
	exportarComprobante,
	listarComprobantes,
	listarMedios,
	listarOpciones,
	modificarMedio,
	obtenerComprobante,
} from '../../servicios/pagos/ServicioDePagos.js';
import { exigirSesion } from '../middleware/autenticacion.js';
import { exigirPermiso } from '../middleware/autorizacion.js';
import { validarId } from '../middleware/validarId.js';

export const rutasDePagos = Router();
rutasDePagos.use(exigirSesion);

rutasDePagos.post('/cobros', exigirPermiso('EjecutarCobros'), async (req, res) => {
	res.status(201).json(await ejecutarCobros());
});

// El área de pagos es del titular de la sesión: Cliente o Distribuidor.
const rutasDelArea = Router();
rutasDelArea.use(exigirPermiso('GestionarAreaDePagos'));
rutasDelArea.param('id', validarId('El registro no existe'));

rutasDelArea.get('/', (req, res) => {
	res.json(listarOpciones());
});

rutasDelArea.get('/medios', async (req, res) => {
	res.json(await listarMedios(req.usuario.id));
});
rutasDelArea.post('/medios', async (req, res) => {
	const resultado = await agregarMedio(req.usuario.id, req.body ?? {});
	res.status(resultado.pendienteDeReconciliacion ? 202 : 201).json(resultado);
});
rutasDelArea.put('/medios/:id', async (req, res) => {
	const resultado = await modificarMedio(req.usuario.id, req.params.id, req.body ?? {});
	res.status(resultado.pendienteDeReconciliacion ? 202 : 200).json(resultado);
});
rutasDelArea.delete('/medios/:id', async (req, res) => {
	await eliminarMedio(req.usuario.id, req.params.id);
	res.status(204).end();
});

rutasDelArea.get('/comprobantes', async (req, res) => {
	res.json(await listarComprobantes(req.usuario.id));
});
rutasDelArea.get('/comprobantes/:id', async (req, res) => {
	res.json(await obtenerComprobante(req.usuario.id, req.params.id));
});
rutasDelArea.get('/comprobantes/:id/recibo', async (req, res) => {
	const { factura, contenido } = await exportarComprobante(req.usuario.id, req.params.id);
	res.type('application/pdf').attachment(`comprobante-${factura}.pdf`).send(contenido);
});

rutasDePagos.use(rutasDelArea);
