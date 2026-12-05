import { esCaidaDeBase } from '../../config/baseDeDatos.js';
import { UsuarioGateway } from '../../datos/gateways/controlAcceso/UsuarioGateway.js';
import { MedioDePagoGateway } from '../../datos/gateways/pagos/MedioDePagoGateway.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';
import { cargarCuenta, traducirDuplicado } from '../controlAcceso/ServicioDeCuentas.js';
import { DATOS_PENDIENTES, respaldarEnArchivo } from '../respaldo/ServicioDeContingencia.js';

/** Gestiones que la fachada del Administrador muestra según los permisos de su rol. */
const GESTIONES = Object.freeze({
	GestionarPerfilDeClientes: 'clientes',
	GestionarPerfilDePersonalInterno: 'personal',
	GestionarPerfilDeDistribuidores: 'distribuidores',
});

export function listarGestiones(perfil) {
	return perfil.cuenta.rol.permisos
		.map((permiso) => permiso.nombre)
		.filter((nombre) => Object.hasOwn(GESTIONES, nombre))
		.map((nombre) => GESTIONES[nombre]);
}

export function exigirFicha(ficha) {
	if (!ficha) throw new ErrorDeServicio(404, 'El perfil no existe');
	return ficha;
}

/**
 * Crear y editar perfiles. Con la base caída solo se respaldan los orígenes de OrigenRespaldo;
 * lo que se respalda es lo que recibirá `guardar` al reconciliar.
 */
export async function persistir({ guardar, datos, origen, campos, obtener }) {
	let id;
	try {
		id = await guardar(datos);
	} catch (error) {
		if (!esCaidaDeBase(error)) throw traducirDuplicado(error, campos);
		if (!origen) throw new ErrorDeServicio(503, 'La base de datos no está disponible');
		await respaldarEnArchivo(datos, origen);
		return { pendienteDeReconciliacion: true, mensaje: DATOS_PENDIENTES };
	}
	return obtener(id);
}

/** Inhabilitar o habilitar la cuenta del perfil con las operaciones de Usuario. */
export async function cambiarEstado(usuarioId, operacion) {
	const gateway = new UsuarioGateway();
	const cuenta = await cargarCuenta(await gateway.buscarPorId(usuarioId));
	if (!operacion(cuenta)) return;
	await gateway.actualizar({ id: cuenta.id, estado: cuenta.estado });
}

export async function describirCuenta(usuarioId) {
	const fila = await new UsuarioGateway().buscarPorId(usuarioId);
	return { usuarioId: fila.id, correo: fila.correo, estado: fila.estado };
}

/** Guarda la tarjeta si el titular no la tiene ya activa: el número completo no se conserva. */
export async function guardarTarjetaSiFalta(titularId, tarjeta) {
	const gateway = new MedioDePagoGateway();
	const existentes = await gateway.listarPorTitular(titularId);
	const repetida = existentes.some(
		(medio) =>
			medio.tipoTarjeta === tarjeta.tipoTarjeta &&
			medio.numeroEnmascarado === tarjeta.numeroEnmascarado &&
			medio.fechaExpiración === tarjeta.fechaExpiración,
	);
	if (!repetida) await gateway.insertar({ ...tarjeta, titularId });
}
