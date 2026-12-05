import { enTransaccion } from '../../config/baseDeDatos.js';
import { generarHash } from '../../config/hash.js';
import { UsuarioGateway } from '../../datos/gateways/controlAcceso/UsuarioGateway.js';
import { TitularGateway } from '../../datos/gateways/perfiles/TitularGateway.js';
import { DistribuidorGateway } from '../../datos/gateways/perfilesDistribuidores/DistribuidorGateway.js';
import { Distribuidor } from '../../dominio/perfilesDistribuidores/Distribuidor.js';
import { ROL_POR_TIPO, exigirRol } from '../controlAcceso/ServicioDeCuentas.js';
import { cambiarEstado, describirCuenta, exigirFicha, persistir } from '../perfiles/ServicioDePerfiles.js';
import { exigirContraseñaNueva, exigirCorreo, exigirTexto, textoOpcional } from '../validacion.js';

const CAMPOS_ÚNICOS = ['correo', 'nit'];

function validarDatosDeDistribuidor(datos) {
	return {
		razónSocial: exigirTexto(datos.razónSocial, 'razónSocial'),
		nit: exigirTexto(datos.nit, 'nit', 50),
		datosDeContacto: textoOpcional(datos.datosDeContacto, 'datosDeContacto', 255),
	};
}

/** Registrar distribuidor: nace con la categoría Básico y la comisión del 10 %, que fija Distribuidor. */
function guardarAltaDeDistribuidor({ cuenta, fila }) {
	const nuevo = new Distribuidor(fila);
	return enTransaccion(async () => {
		const rol = await exigirRol(ROL_POR_TIPO.Distribuidor);
		const usuarioId = await new UsuarioGateway().insertar({ ...cuenta, rolId: rol.id });
		const id = await new TitularGateway().insertar({ usuarioId });
		await new DistribuidorGateway().insertar({
			...fila,
			id,
			categoría: nuevo.categoría,
			comisiónAplicable: nuevo.comisiónAplicable,
		});
		return id;
	});
}

/** La categoría y la comisión no se editan aquí: las recalcula el cierre mensual. */
async function guardarEdicionDeDistribuidor({ id, correo, fila }) {
	exigirFicha(await new DistribuidorGateway().buscarPorId(id));
	await enTransaccion(async () => {
		const titular = await new TitularGateway().buscarPorId(id);
		await new UsuarioGateway().actualizar({ id: titular.usuarioId, correo });
		await new DistribuidorGateway().actualizar({ ...fila, id });
	});
	return id;
}

async function obtenerDistribuidor(id) {
	const distribuidor = exigirFicha(await new DistribuidorGateway().buscarPorId(id));
	const titular = await new TitularGateway().buscarPorId(id);
	return { ...distribuidor, ...(await describirCuenta(titular.usuarioId)) };
}

/** Gestionar perfil de distribuidores, desde la fachada del Administrador. */
export const distribuidores = {
	async listar(búsqueda) {
		const filas = await new DistribuidorGateway().listar(búsqueda);
		return Promise.all(filas.map((fila) => obtenerDistribuidor(fila.id)));
	},

	obtener: obtenerDistribuidor,

	async crear(datos) {
		const correo = exigirCorreo(datos.correo);
		const contraseña = exigirContraseñaNueva(datos.contraseña);
		const fila = validarDatosDeDistribuidor(datos);
		return persistir({
			guardar: guardarAltaDeDistribuidor,
			datos: { cuenta: { correo, contraseña: await generarHash(contraseña) }, fila },
			origen: null,
			campos: CAMPOS_ÚNICOS,
			obtener: obtenerDistribuidor,
		});
	},

	async editar(id, datos) {
		return persistir({
			guardar: guardarEdicionDeDistribuidor,
			datos: { id, correo: exigirCorreo(datos.correo), fila: validarDatosDeDistribuidor(datos) },
			origen: null,
			campos: CAMPOS_ÚNICOS,
			obtener: obtenerDistribuidor,
		});
	},

	async inhabilitar(id) {
		const { usuarioId } = await obtenerDistribuidor(id);
		await cambiarEstado(usuarioId, (cuenta) => cuenta.inhabilitar());
	},

	async reactivar(id) {
		const { usuarioId } = await obtenerDistribuidor(id);
		await cambiarEstado(usuarioId, (cuenta) => cuenta.activar());
	},
};
