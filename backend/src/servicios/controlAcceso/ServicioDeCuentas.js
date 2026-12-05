import { PermisoGateway } from '../../datos/gateways/controlAcceso/PermisoGateway.js';
import { RolGateway } from '../../datos/gateways/controlAcceso/RolGateway.js';
import { UsuarioGateway } from '../../datos/gateways/controlAcceso/UsuarioGateway.js';
import { TitularGateway } from '../../datos/gateways/perfiles/TitularGateway.js';
import { ClienteGateway } from '../../datos/gateways/perfilesClientes/ClienteGateway.js';
import { DistribuidorGateway } from '../../datos/gateways/perfilesDistribuidores/DistribuidorGateway.js';
import { AdministradorGateway } from '../../datos/gateways/perfilesPersonal/AdministradorGateway.js';
import { EmpleadoGateway } from '../../datos/gateways/perfilesPersonal/EmpleadoGateway.js';
import { TecnicoDeSoporteGateway } from '../../datos/gateways/perfilesPersonal/TecnicoDeSoporteGateway.js';
import { Permiso } from '../../dominio/controlAcceso/Permiso.js';
import { PreguntaDeSeguridad } from '../../dominio/controlAcceso/PreguntaDeSeguridad.js';
import { Rol } from '../../dominio/controlAcceso/Rol.js';
import { Usuario } from '../../dominio/controlAcceso/Usuario.js';
import { Dirección } from '../../dominio/perfilesClientes/Direccion.js';
import { Cliente } from '../../dominio/perfilesClientes/Cliente.js';
import { Distribuidor } from '../../dominio/perfilesDistribuidores/Distribuidor.js';
import { Administrador } from '../../dominio/perfilesPersonal/Administrador.js';
import { TécnicoDeSoporte } from '../../dominio/perfilesPersonal/TecnicoDeSoporte.js';
import { NivelDeServicio } from '../../dominio/soporte/NivelDeServicio.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';

const VIOLACION_UNIQUE = '23505';

/** Rol fijo de cada tipo de cuenta; solo el Administrador elige el suyo. */
export const ROL_POR_TIPO = Object.freeze({
	Cliente: 'Cliente',
	Distribuidor: 'Distribuidor',
	TécnicoDeSoporte: 'Técnico de Soporte',
});

export const NOMBRE_DE_NIVEL = new Map(Object.entries(NivelDeServicio).map(([nombre, nivel]) => [nivel, nombre]));

export async function cargarRol(rolId) {
	const fila = await new RolGateway().buscarPorId(rolId);
	const permisos = await new PermisoGateway().listarPorRol(rolId);
	const rol = new Rol({ id: fila.id, nombre: fila.nombre });
	for (const permiso of permisos) {
		rol.agregarPermiso(new Permiso({ id: permiso.id, nombre: permiso.nombre, descripción: permiso.descripcion }));
	}
	return rol;
}

/** Busca el rol por nombre; dentro de la transacción, para que con la base caída el alta se pueda respaldar antes. */
export async function exigirRol(nombre) {
	const rol = await new RolGateway().buscarPorNombre(nombre ?? '');
	if (!rol) throw new ErrorDeServicio(400, 'El rol no existe', 'rol');
	return rol;
}

export async function cargarCuenta(fila) {
	return new Usuario({
		id: fila.id,
		correo: fila.correo,
		contraseña: fila.contraseña,
		estado: fila.estado,
		preguntaDeSeguridad: fila.preguntaSeguridad
			? new PreguntaDeSeguridad({ pregunta: fila.preguntaSeguridad, respuesta: fila.respuestaSeguridad })
			: null,
		rol: await cargarRol(fila.rolId),
	});
}

export function cargarDirección(fila) {
	if (!fila.direccionCalle) return null;
	return new Dirección({
		calle: fila.direccionCalle,
		ciudad: fila.direccionCiudad,
		departamentoOPaís: fila.direccionDepartamentoOPais,
		códigoPostal: fila.direccionCodigoPostal,
	});
}

export function crearCliente(fila, cuenta) {
	return new Cliente({ ...fila, cuenta, dirección: cargarDirección(fila) });
}

export function crearDistribuidor(fila, cuenta) {
	return new Distribuidor({ ...fila, cuenta });
}

/**
 * Arma el perfil dueño de la cuenta: Titular (Cliente o Distribuidor) o Empleado
 * (Administrador o TécnicoDeSoporte). Cada perfil tiene su cuenta de Usuario.
 */
export async function cargarPerfilDeCuenta(filaUsuario) {
	const cuenta = await cargarCuenta(filaUsuario);
	const titular = await new TitularGateway().buscarPorCuenta(filaUsuario.id);
	if (titular) {
		const cliente = await new ClienteGateway().buscarPorId(titular.id);
		if (cliente) return crearCliente(cliente, cuenta);
		const distribuidor = await new DistribuidorGateway().buscarPorId(titular.id);
		if (distribuidor) return crearDistribuidor(distribuidor, cuenta);
	}
	const empleado = await new EmpleadoGateway().buscarPorCuenta(filaUsuario.id);
	if (empleado) {
		if (await new AdministradorGateway().buscarPorId(empleado.id)) return new Administrador({ ...empleado, cuenta });
		const técnico = await new TecnicoDeSoporteGateway().buscarPorId(empleado.id);
		if (técnico) {
			return new TécnicoDeSoporte({ ...empleado, cuenta, nivelDeServicio: NivelDeServicio[técnico.nivelDeServicio] });
		}
	}
	throw new Error(`La cuenta ${filaUsuario.id} no tiene un perfil concreto`);
}

export async function cargarPerfilPorUsuarioId(usuarioId) {
	return cargarPerfilDeCuenta(await new UsuarioGateway().buscarPorId(usuarioId));
}

export function describirPerfil(perfil) {
	const descripción = {
		id: perfil.id,
		usuarioId: perfil.cuenta.id,
		correo: perfil.cuenta.correo,
		estado: perfil.cuenta.estado,
		tipo: perfil.constructor.name,
		rol: perfil.cuenta.rol.nombre,
		permisos: perfil.cuenta.rol.permisos.map((permiso) => permiso.nombre),
		nombre: perfil instanceof Distribuidor ? perfil.razónSocial : perfil.nombreCompleto,
	};
	if (perfil instanceof TécnicoDeSoporte) descripción.nivelDeServicio = NOMBRE_DE_NIVEL.get(perfil.nivelDeServicio);
	return descripción;
}

export function traducirDuplicado(error, campos) {
	if (error.code !== VIOLACION_UNIQUE) return error;
	const campo = campos.find((nombre) => error.constraint?.includes(nombre));
	return new ErrorDeServicio(409, 'El valor ya está registrado', campo);
}
