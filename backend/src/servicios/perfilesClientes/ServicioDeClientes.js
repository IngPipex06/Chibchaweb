import { enTransaccion, esCaidaDeBase } from '../../config/baseDeDatos.js';
import { generarHash } from '../../config/hash.js';
import { UsuarioGateway } from '../../datos/gateways/controlAcceso/UsuarioGateway.js';
import { MedioDePagoGateway } from '../../datos/gateways/pagos/MedioDePagoGateway.js';
import { TitularGateway } from '../../datos/gateways/perfiles/TitularGateway.js';
import { ClienteGateway } from '../../datos/gateways/perfilesClientes/ClienteGateway.js';
import { Dirección } from '../../dominio/perfilesClientes/Direccion.js';
import { PeriodicidadDePago } from '../../dominio/perfilesClientes/PeriodicidadDePago.js';
import { TipoDePaqueteHosting } from '../../dominio/perfilesClientes/TipoDePaqueteHosting.js';
import { OrigenRespaldo } from '../../dominio/respaldo/OrigenRespaldo.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';
import { ControlDeIntentos } from '../controlAcceso/ControlDeIntentos.js';
import { ROL_POR_TIPO, exigirRol } from '../controlAcceso/ServicioDeCuentas.js';
import { describirTarjeta, validarTarjeta } from '../pagos/ServicioDeMediosDePago.js';
import {
	cambiarEstado,
	describirCuenta,
	exigirFicha,
	guardarTarjetaSiFalta,
	persistir,
} from '../perfiles/ServicioDePerfiles.js';
import {
	esTipoDeDocumentoDeLaLista,
	exigirContraseñaNueva,
	exigirCorreo,
	exigirNumeroDocumento,
	exigirOpcion,
	exigirTexto,
	exigirTipoDocumento,
	exigirValorHasheable,
	fechaOpcional,
	PREGUNTAS_DE_SEGURIDAD,
	textoOpcional,
} from '../validacion.js';

const CAMPOS_ÚNICOS = ['correo', 'numeroDocumento'];
const intentosDeRegistro = new ControlDeIntentos();

/** Validar dirección. */
function validarDirección(datos) {
	const dirección = new Dirección(datos ?? {});
	if (!dirección.validarFormato()) {
		throw new ErrorDeServicio(400, 'La dirección no tiene un formato válido', 'dirección', {
			errores: dirección.erroresDeFormato,
		});
	}
	return {
		direccionCalle: datos.calle.trim(),
		direccionCiudad: datos.ciudad.trim(),
		direccionDepartamentoOPais: datos.departamentoOPaís.trim(),
		direccionCodigoPostal: datos.códigoPostal.trim(),
	};
}

function validarDatosDeCliente(datos, { esRegistro, tipoGuardado = null }) {
	const tipoDocumento = exigirTipoDocumento(datos.tipoDocumento, tipoGuardado);
	return {
		nombreCompleto: exigirTexto(datos.nombreCompleto, 'nombreCompleto'),
		tipoDocumento,
		numeroDocumento: exigirNumeroDocumento(datos.numeroDocumento, tipoDocumento),
		teléfono: esRegistro
			? exigirTexto(datos.teléfono, 'teléfono', 30)
			: textoOpcional(datos.teléfono, 'teléfono', 30),
		fechaNacimiento: esRegistro
			? fechaOpcional(exigirTexto(datos.fechaNacimiento, 'fechaNacimiento', 10), 'fechaNacimiento')
			: fechaOpcional(datos.fechaNacimiento, 'fechaNacimiento'),
		tipoDePaquete: exigirOpcion(datos.tipoDePaquete, TipoDePaqueteHosting, 'tipoDePaquete'),
		periodicidadDePago: exigirOpcion(datos.periodicidadDePago, PeriodicidadDePago, 'periodicidadDePago'),
		...validarDirección(datos.dirección),
	};
}

/** Si la base no responde sigue el flujo: la restricción UNIQUE decide al reconciliar. */
async function exigirDocumentoLibre(numeroDocumento) {
	let fila;
	try {
		fila = await new ClienteGateway().buscarPorNumeroDocumento(numeroDocumento);
	} catch (error) {
		if (esCaidaDeBase(error)) return;
		throw error;
	}
	if (fila) throw new ErrorDeServicio(409, 'El valor ya está registrado', 'numeroDocumento');
}

/** Cuenta, Titular, Cliente y su tarjeta en una transacción. Lo usa también la reconciliación del respaldo. */
export function guardarAltaDeCliente({ cuenta, fila, tarjeta }) {
	return enTransaccion(async () => {
		const rol = await exigirRol(ROL_POR_TIPO.Cliente);
		const usuarioId = await new UsuarioGateway().insertar({ ...cuenta, rolId: rol.id });
		const id = await new TitularGateway().insertar({ usuarioId });
		await new ClienteGateway().insertar({ ...fila, id });
		await new MedioDePagoGateway().insertar({ ...tarjeta, titularId: id });
		return id;
	});
}

/** El número de la tarjeta no se guarda: editar exige reingresarla y solo se agrega si es otra. */
export async function guardarEdicionDeCliente({ id, correo, fila, tarjeta }) {
	const actual = exigirFicha(await new ClienteGateway().buscarPorId(id));
	await enTransaccion(async () => {
		const titular = await new TitularGateway().buscarPorId(actual.id);
		await new UsuarioGateway().actualizar({ id: titular.usuarioId, correo });
		await new ClienteGateway().actualizar({ ...fila, id });
		await guardarTarjetaSiFalta(id, tarjeta);
	});
	return id;
}

async function obtenerCliente(id) {
	const cliente = exigirFicha(await new ClienteGateway().buscarPorId(id));
	const titular = await new TitularGateway().buscarPorId(id);
	const medios = await new MedioDePagoGateway().listarPorTitular(id);
	return { ...cliente, ...(await describirCuenta(titular.usuarioId)), mediosDePago: medios.map(describirTarjeta) };
}

/**
 * Registrarse: el único autorregistro del sistema; siempre crea un Cliente con su dirección y su tarjeta.
 * Cada intento rechazado cuenta; al quinto, el formulario se bloquea 3 minutos.
 * Con la base caída, el registro se respalda.
 */
export async function registrarCliente(datos, clave) {
	intentosDeRegistro.exigirDisponible(clave);
	try {
		const resultado = await registrar(datos);
		intentosDeRegistro.reiniciar(clave);
		return resultado;
	} catch (error) {
		if (error instanceof ErrorDeServicio && (error.estado === 400 || error.estado === 409)) {
			const bloqueado = intentosDeRegistro.registrarFallo(clave);
			error.extras = { ...error.extras, limiteDeIntentosAlcanzado: bloqueado };
		}
		throw error;
	}
}

async function registrar(datos) {
	const correo = exigirCorreo(datos.correo);
	const contraseña = exigirContraseñaNueva(datos.contraseña);
	const pregunta = exigirOpcion(datos.preguntaSeguridad, PREGUNTAS_DE_SEGURIDAD, 'preguntaSeguridad');
	const respuesta = exigirValorHasheable(datos.respuestaSeguridad, 'respuestaSeguridad');
	const fila = validarDatosDeCliente(datos, { esRegistro: true });
	const tarjeta = validarTarjeta(datos.tarjeta ?? null);
	await exigirDocumentoLibre(fila.numeroDocumento);
	return persistir({
		guardar: guardarAltaDeCliente,
		datos: {
			cuenta: {
				correo,
				contraseña: await generarHash(contraseña),
				preguntaSeguridad: pregunta,
				respuestaSeguridad: await generarHash(respuesta),
			},
			fila,
			tarjeta,
		},
		origen: OrigenRespaldo.PerfilCliente,
		campos: CAMPOS_ÚNICOS,
		obtener: obtenerCliente,
	});
}

/** Gestionar perfil de clientes, desde la fachada del Administrador. */
export const clientes = {
	async listar(búsqueda) {
		const filas = await new ClienteGateway().listar(búsqueda);
		return Promise.all(filas.map((fila) => obtenerCliente(fila.id)));
	},

	obtener: obtenerCliente,

	async crear(datos) {
		const correo = exigirCorreo(datos.correo);
		const contraseña = exigirContraseñaNueva(datos.contraseña);
		const fila = validarDatosDeCliente(datos, { esRegistro: false });
		const tarjeta = validarTarjeta(datos.tarjeta ?? null);
		await exigirDocumentoLibre(fila.numeroDocumento);
		return persistir({
			guardar: guardarAltaDeCliente,
			datos: { cuenta: { correo, contraseña: await generarHash(contraseña) }, fila, tarjeta },
			origen: OrigenRespaldo.PerfilCliente,
			campos: CAMPOS_ÚNICOS,
			obtener: obtenerCliente,
		});
	},

	async editar(id, datos) {
		const correo = exigirCorreo(datos.correo);
		// Solo se lee la ficha si el tipo no es de la lista, para no depender de la base en la edición normal.
		const tipoGuardado = esTipoDeDocumentoDeLaLista(datos.tipoDocumento) ? null : (await new ClienteGateway().buscarPorId(id))?.tipoDocumento;
		const fila = validarDatosDeCliente(datos, { esRegistro: false, tipoGuardado });
		const tarjeta = validarTarjeta(datos.tarjeta ?? null);
		return persistir({
			guardar: guardarEdicionDeCliente,
			datos: { id, correo, fila, tarjeta },
			origen: OrigenRespaldo.PerfilCliente,
			campos: CAMPOS_ÚNICOS,
			obtener: obtenerCliente,
		});
	},

	async inhabilitar(id) {
		const { usuarioId } = await obtenerCliente(id);
		await cambiarEstado(usuarioId, (cuenta) => cuenta.inhabilitar());
	},

	async reactivar(id) {
		const { usuarioId } = await obtenerCliente(id);
		await cambiarEstado(usuarioId, (cuenta) => cuenta.activar());
	},
};

/** La reconciliación distingue alta (sin id) de edición. */
export const aplicadorDeRespaldoDeClientes = (datos) =>
	datos.id ? guardarEdicionDeCliente(datos) : guardarAltaDeCliente(datos);
