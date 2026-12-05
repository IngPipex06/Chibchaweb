import { enTransaccion } from '../../config/baseDeDatos.js';
import { generarHash } from '../../config/hash.js';
import { RolGateway } from '../../datos/gateways/controlAcceso/RolGateway.js';
import { UsuarioGateway } from '../../datos/gateways/controlAcceso/UsuarioGateway.js';
import { AdministradorGateway } from '../../datos/gateways/perfilesPersonal/AdministradorGateway.js';
import { EmpleadoGateway } from '../../datos/gateways/perfilesPersonal/EmpleadoGateway.js';
import { TecnicoDeSoporteGateway } from '../../datos/gateways/perfilesPersonal/TecnicoDeSoporteGateway.js';
import { NivelDeServicio } from '../../dominio/soporte/NivelDeServicio.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';
import { ROL_POR_TIPO, exigirRol } from '../controlAcceso/ServicioDeCuentas.js';
import { cambiarEstado, describirCuenta, exigirFicha, persistir } from '../perfiles/ServicioDePerfiles.js';
import { esTipoDeDocumentoDeLaLista, exigirContraseñaNueva, exigirCorreo, exigirNumeroDocumento, exigirTexto, exigirTipoDocumento, textoOpcional } from '../validacion.js';

const CAMPOS_ÚNICOS = ['correo', 'numeroDocumento'];
const TIPOS = Object.freeze({ Administrador: 'Administrador', TécnicoDeSoporte: 'TécnicoDeSoporte' });

function validarDatosDeEmpleado(datos, tipoGuardado = null) {
	const tipoDocumento = exigirTipoDocumento(datos.tipoDocumento, tipoGuardado);
	return {
		nombreCompleto: exigirTexto(datos.nombreCompleto, 'nombreCompleto'),
		tipoDocumento,
		numeroDocumento: exigirNumeroDocumento(datos.numeroDocumento, tipoDocumento),
		cargo: textoOpcional(datos.cargo, 'cargo', 100),
		teléfono: textoOpcional(datos.teléfono, 'teléfono', 30),
	};
}

function exigirNivel(valor) {
	if (typeof valor !== 'string' || !Object.hasOwn(NivelDeServicio, valor)) {
		throw new ErrorDeServicio(400, 'El valor no es una opción válida', 'nivelDeServicio');
	}
	return valor;
}

/** Solo el Administrador elige rol, y solo entre los de administración; los demás tipos tienen rol fijo. */
async function exigirRolDeAdministrador(nombre) {
	if (Object.values(ROL_POR_TIPO).includes(nombre)) {
		throw new ErrorDeServicio(400, 'El rol no es de administración', 'rol');
	}
	return exigirRol(nombre);
}

async function guardarAltaDePersonal({ cuenta, fila, tipo, rol: nombreDeRol, nivelDeServicio }) {
	return enTransaccion(async () => {
		const rol =
			tipo === TIPOS.Administrador
				? await exigirRolDeAdministrador(nombreDeRol)
				: await exigirRol(ROL_POR_TIPO.TécnicoDeSoporte);
		const usuarioId = await new UsuarioGateway().insertar({ ...cuenta, rolId: rol.id });
		const id = await new EmpleadoGateway().insertar({ ...fila, usuarioId });
		if (tipo === TIPOS.Administrador) await new AdministradorGateway().insertar({ id });
		else await new TecnicoDeSoporteGateway().insertar({ id, nivelDeServicio });
		return id;
	});
}

async function guardarEdicionDePersonal({ id, correo, fila, rol: nombreDeRol, nivelDeServicio, solicitante }) {
	const actual = exigirFicha(await new EmpleadoGateway().buscarPorId(id));
	const esAdministrador = Boolean(await new AdministradorGateway().buscarPorId(id));
	await enTransaccion(async () => {
		const cambios = { id: actual.usuarioId, correo };
		if (esAdministrador) {
			const rol = await exigirRolDeAdministrador(nombreDeRol);
			if (id === solicitante.id && rol.id !== solicitante.cuenta.rol.id) {
				throw new ErrorDeServicio(403, 'No puede cambiar su propio rol', 'rol');
			}
			cambios.rolId = rol.id;
		} else {
			await new TecnicoDeSoporteGateway().actualizar({ id, nivelDeServicio: exigirNivel(nivelDeServicio) });
		}
		await new UsuarioGateway().actualizar(cambios);
		await new EmpleadoGateway().actualizar({ ...fila, id });
	});
	return id;
}

async function obtenerEmpleado(id) {
	const empleado = exigirFicha(await new EmpleadoGateway().buscarPorId(id));
	const cuenta = await describirCuenta(empleado.usuarioId);
	const usuario = await new UsuarioGateway().buscarPorId(empleado.usuarioId);
	const rol = await new RolGateway().buscarPorId(usuario.rolId);
	const técnico = await new TecnicoDeSoporteGateway().buscarPorId(id);
	return {
		...empleado,
		...cuenta,
		tipo: técnico ? TIPOS.TécnicoDeSoporte : TIPOS.Administrador,
		rol: rol.nombre,
		nivelDeServicio: técnico?.nivelDeServicio ?? null,
	};
}

/** Gestionar perfil de personal interno: de aquí salen las cuentas de Administrador y de Técnico de Soporte. */
export const personal = {
	async listar(búsqueda) {
		const filas = await new EmpleadoGateway().listar(búsqueda);
		return Promise.all(filas.map((fila) => obtenerEmpleado(fila.id)));
	},

	obtener: obtenerEmpleado,

	async crear(datos) {
		const correo = exigirCorreo(datos.correo);
		const contraseña = exigirContraseñaNueva(datos.contraseña);
		const fila = validarDatosDeEmpleado(datos);
		if (!Object.hasOwn(TIPOS, datos.tipo ?? '')) {
			throw new ErrorDeServicio(400, 'El valor no es una opción válida', 'tipo');
		}
		const nivelDeServicio = datos.tipo === TIPOS.TécnicoDeSoporte ? exigirNivel(datos.nivelDeServicio) : null;
		return persistir({
			guardar: guardarAltaDePersonal,
			datos: {
				cuenta: { correo, contraseña: await generarHash(contraseña) },
				fila,
				tipo: datos.tipo,
				rol: datos.rol,
				nivelDeServicio,
			},
			origen: null,
			campos: CAMPOS_ÚNICOS,
			obtener: obtenerEmpleado,
		});
	},

	async editar(id, datos, solicitante) {
		const tipoGuardado = esTipoDeDocumentoDeLaLista(datos.tipoDocumento) ? null : (await new EmpleadoGateway().buscarPorId(id))?.tipoDocumento;
		return persistir({
			guardar: guardarEdicionDePersonal,
			datos: {
				id,
				correo: exigirCorreo(datos.correo),
				fila: validarDatosDeEmpleado(datos, tipoGuardado),
				rol: datos.rol,
				nivelDeServicio: datos.nivelDeServicio,
				solicitante,
			},
			origen: null,
			campos: CAMPOS_ÚNICOS,
			obtener: obtenerEmpleado,
		});
	},

	/** Nadie se inhabilita a sí mismo: el sistema podría quedar sin quien dé de alta al personal. */
	async inhabilitar(id, solicitante) {
		const { usuarioId } = await obtenerEmpleado(id);
		if (id === solicitante.id) throw new ErrorDeServicio(409, 'No puede inhabilitar su propia cuenta');
		await cambiarEstado(usuarioId, (cuenta) => cuenta.inhabilitar());
	},

	async reactivar(id) {
		const { usuarioId } = await obtenerEmpleado(id);
		await cambiarEstado(usuarioId, (cuenta) => cuenta.activar());
	},
};

/** El primer administrador no puede salir de la gestión de personal, que ya exige un administrador. */
export function crearAdministrador(datos) {
	return personal.crear({ ...datos, tipo: TIPOS.Administrador });
}
