import { enTransaccion } from '../../config/baseDeDatos.js';
import { TitularGateway } from '../../datos/gateways/perfiles/TitularGateway.js';
import { DistribuidorGateway } from '../../datos/gateways/perfilesDistribuidores/DistribuidorGateway.js';
import { DominioGateway } from '../../datos/gateways/solicitudes/DominioGateway.js';
import { SolicitudDeDominioGateway } from '../../datos/gateways/solicitudes/SolicitudDeDominioGateway.js';
import { EstadoUsuario } from '../../dominio/controlAcceso/EstadoUsuario.js';
import { ArchivoXML } from '../../dominio/solicitudes/ArchivoXML.js';
import { EstadoSolicitudDominio } from '../../dominio/solicitudes/EstadoSolicitudDominio.js';
import { SolicitudDeDominio } from '../../dominio/solicitudes/SolicitudDeDominio.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';
import { describirCuenta } from '../perfiles/ServicioDePerfiles.js';
import { FORMATO_UUID, exigirTexto } from '../validacion.js';

const CAMPO_DOMINIO = 'nombreDominioSolicitado';
const FORMATO_DOMINIO = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const DECLARACIÓN_XML = '<?xml version="1.0" encoding="UTF-8"?>\n';
const hoy = () => new Date().toLocaleDateString('sv-SE');

/** Elementos obligatorios del formato de solicitud del equipo; ninguno puede ir vacío. */
const ESTRUCTURA_XML = [
	/<chibchaweb xmlns="urn:chibchaweb:params:xml:ns:solicitud-1\.0" version="1\.0">/,
	/<crear>\s*<dominio>\s*<nombre>[^<]+<\/nombre>/,
	/<titular>\s*<nombre>[^<]+<\/nombre>/,
	/<documento tipo="[^"]+">[^<]+<\/documento>/,
	/<correo>[^<]+<\/correo>/,
	/<fechaSolicitud>[^<]+<\/fechaSolicitud>/,
	/<idTransaccion>[^<]+<\/idTransaccion>/,
];

function exigirDominio(valor) {
	const nombre = exigirTexto(valor, CAMPO_DOMINIO).toLowerCase();
	if (!FORMATO_DOMINIO.test(nombre)) {
		throw new ErrorDeServicio(400, 'El dominio no tiene un formato válido', CAMPO_DOMINIO);
	}
	return nombre;
}

/** Generar XML: si el archivo no cumple la estructura, la solicitud no se guarda. */
function exigirEstructura(archivo) {
	if (!ESTRUCTURA_XML.every((patrón) => patrón.test(archivo.contenido))) {
		throw new ErrorDeServicio(422, 'El XML de la solicitud no cumple la estructura definida');
	}
	return archivo;
}

async function estáActivo(titularId) {
	const titular = await new TitularGateway().buscarPorId(titularId);
	return (await describirCuenta(titular.usuarioId)).estado === EstadoUsuario.Activo;
}

/** Consultar distribuidores activos, para elegir uno (opcional) en la solicitud. */
export async function listarDistribuidoresActivos() {
	const activos = [];
	for (const fila of await new DistribuidorGateway().listar('')) {
		if (await estáActivo(fila.id)) activos.push({ id: fila.id, razónSocial: fila.razónSocial });
	}
	return activos;
}

async function exigirDistribuidor(valor) {
	if (valor === undefined || valor === null || valor === '') return null;
	const fila = typeof valor === 'string' && FORMATO_UUID.test(valor) ? await new DistribuidorGateway().buscarPorId(valor) : null;
	if (!fila || !(await estáActivo(fila.id))) {
		throw new ErrorDeServicio(400, 'El distribuidor no existe o está inhabilitado', 'distribuidorId');
	}
	return fila;
}

export const listarSolicitudes = (clienteId) => new SolicitudDeDominioGateway().listarPorCliente(clienteId);

async function exigirSolicitud(clienteId, id) {
	const fila = await new SolicitudDeDominioGateway().buscarPorId(id);
	if (!fila || fila.clienteId !== clienteId) throw new ErrorDeServicio(404, 'La solicitud no existe');
	return fila;
}

export const obtenerSolicitud = exigirSolicitud;

/**
 * Solicitar dominio, con la generación del XML incluida: el XML lleva el id, así que se genera
 * sobre la solicitud ya guardada y, si no cumple la estructura, la transacción se deshace.
 * La extensión es lo que sigue a la primera etiqueta del nombre (ejemplo.com.co tiene .com.co).
 */
export async function solicitarDominio(cliente, datos) {
	const nombreDominioSolicitado = exigirDominio(datos.nombreDominioSolicitado);
	const distribuidor = await exigirDistribuidor(datos.distribuidorId);
	if (await new DominioGateway().buscarPorNombre(nombreDominioSolicitado)) {
		throw new ErrorDeServicio(409, 'El dominio no está disponible', CAMPO_DOMINIO);
	}
	const fila = {
		clienteId: cliente.id,
		nombreDominioSolicitado,
		extension: nombreDominioSolicitado.slice(nombreDominioSolicitado.indexOf('.')),
		distribuidorId: distribuidor?.id ?? null,
		fechaSolicitud: hoy(),
	};
	const id = await enTransaccion(async () => {
		const id = await new SolicitudDeDominioGateway().insertar(fila);
		const solicitud = new SolicitudDeDominio({ ...fila, id, cliente, extensión: fila.extension });
		const archivo = exigirEstructura(solicitud.generarXML());
		await new SolicitudDeDominioGateway().actualizar({
			id,
			contenidoXml: archivo.contenido,
			formatoVersionXml: archivo.formatoVersión,
		});
		return id;
	});
	return exigirSolicitud(cliente.id, id);
}

/** PostgreSQL no conserva la declaración al guardar en una columna XML. */
export async function exportarXML(clienteId, id) {
	const { nombreDominioSolicitado, contenidoXml } = await exigirSolicitud(clienteId, id);
	return {
		nombre: nombreDominioSolicitado,
		contenido: contenidoXml.startsWith('<?xml') ? contenidoXml : DECLARACIÓN_XML + contenidoXml,
	};
}

/**
 * Enviar solicitud: al confirmar el registrador nace el Dominio, a nombre del cliente y con el distribuidor de la solicitud.
 * SERIALIZABLE: dos envíos de la misma solicitud no crean dos dominios.
 */
function registrarEnvío(clienteId, id) {
	return enTransaccion(async () => {
		const fila = await exigirSolicitud(clienteId, id);
		if (fila.estado !== EstadoSolicitudDominio.Generada) {
			throw new ErrorDeServicio(409, 'La solicitud ya fue enviada');
		}
		const solicitud = new SolicitudDeDominio({
			estado: fila.estado,
			archivoXML: new ArchivoXML({ contenido: fila.contenidoXml, formatoVersión: fila.formatoVersionXml }),
		});
		if (!solicitud.simularEnvío()) throw new ErrorDeServicio(502, 'El registrador no confirmó la solicitud');
		const fecha = hoy();
		const dominioId = await new DominioGateway().insertar({
			nombre: fila.nombreDominioSolicitado,
			clienteId,
			distribuidorId: fila.distribuidorId,
			fechaRegistro: fecha,
			fechaAsignación: fila.distribuidorId ? fecha : null,
		});
		await new SolicitudDeDominioGateway().actualizar({ id, estado: solicitud.estado, dominioId });
	}, 'SERIALIZABLE');
}

export async function enviarSolicitud(clienteId, id) {
	try {
		await registrarEnvío(clienteId, id);
	} catch (error) {
		if (error.code === '40001') throw new ErrorDeServicio(409, 'La solicitud ya se está enviando');
		if (error.code === '23505') throw new ErrorDeServicio(409, 'El dominio no está disponible', CAMPO_DOMINIO);
		throw error;
	}
	return { ...(await exigirSolicitud(clienteId, id)), mensaje: 'Registrador simulado: solicitud recibida' };
}
