import { Router } from 'express';
import { listarGestiones } from '../../servicios/perfiles/ServicioDePerfiles.js';
import { clientes } from '../../servicios/perfilesClientes/ServicioDeClientes.js';
import { distribuidores } from '../../servicios/perfilesDistribuidores/ServicioDeDistribuidores.js';
import { personal } from '../../servicios/perfilesPersonal/ServicioDePersonal.js';
import { exigirSesion } from '../middleware/autenticacion.js';
import { exigirPermiso } from '../middleware/autorizacion.js';
import { validarId } from '../middleware/validarId.js';

function crearRutasDeGestion(servicio, permiso) {
	const rutas = Router();
	rutas.use(exigirPermiso(permiso));
	rutas.param('id', validarId('El perfil no existe'));

	rutas.get('/', async (req, res) => {
		res.json(await servicio.listar(req.query.buscar));
	});
	rutas.get('/:id', async (req, res) => {
		res.json(await servicio.obtener(req.params.id));
	});
	rutas.post('/', async (req, res) => {
		const resultado = await servicio.crear(req.body ?? {});
		res.status(resultado.pendienteDeReconciliacion ? 202 : 201).json(resultado);
	});
	rutas.put('/:id', async (req, res) => {
		const resultado = await servicio.editar(req.params.id, req.body ?? {}, req.usuario);
		res.status(resultado.pendienteDeReconciliacion ? 202 : 200).json(resultado);
	});
	rutas.post('/:id/inhabilitar', async (req, res) => {
		await servicio.inhabilitar(req.params.id, req.usuario);
		res.status(204).end();
	});
	// "Habilitar" de la Ficha del Usuario en el mapa de navegación: Usuario.activar().
	rutas.post('/:id/reactivar', async (req, res) => {
		await servicio.reactivar(req.params.id);
		res.status(204).end();
	});
	return rutas;
}

export const rutasDePerfiles = Router();
rutasDePerfiles.use(exigirSesion);

rutasDePerfiles.get('/gestiones', (req, res) => {
	res.json(listarGestiones(req.usuario));
});

rutasDePerfiles.use('/clientes', crearRutasDeGestion(clientes, 'GestionarPerfilDeClientes'));
rutasDePerfiles.use('/personal', crearRutasDeGestion(personal, 'GestionarPerfilDePersonalInterno'));
rutasDePerfiles.use('/distribuidores', crearRutasDeGestion(distribuidores, 'GestionarPerfilDeDistribuidores'));
