import { ErrorDeServicio } from './ErrorDeServicio.js';

const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// bcrypt solo usa los primeros 72 bytes; una clave más larga se recorta sin avisar.
const MAXIMO_BYTES_HASH = 72;
const MINIMO_CONTRASEÑA = 8;

export const FORMATO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function exigirTexto(valor, campo, maximo = 255) {
	if (typeof valor !== 'string' || valor.trim() === '') {
		throw new ErrorDeServicio(400, 'El campo es obligatorio', campo);
	}
	if (valor.length > maximo) {
		throw new ErrorDeServicio(400, `El campo admite máximo ${maximo} caracteres`, campo);
	}
	return valor.trim();
}

const TIPOS_DE_DOCUMENTO = Object.freeze(['CC', 'CE', 'Pasaporte']);

export const esTipoDeDocumentoDeLaLista = (valor) => TIPOS_DE_DOCUMENTO.includes(String(valor ?? '').trim());

/** Uno de la lista; al editar también se conserva el valor ya guardado (por ejemplo, 'Legado' de la migración). */
export function exigirTipoDocumento(valor, guardado = null) {
	const tipo = exigirTexto(valor, 'tipoDocumento', 50);
	if (!TIPOS_DE_DOCUMENTO.includes(tipo) && tipo !== guardado) {
		throw new ErrorDeServicio(400, 'El valor no es una opción válida', 'tipoDocumento');
	}
	return tipo;
}

// Regla por tipo: CC y CE solo números (6 a 10); Pasaporte letras y números (6 a 9).
// Un tipo fuera de la lista (Legado, de la migración) conserva su número sin regla de formato.
const FORMATO_DE_DOCUMENTO = Object.freeze({
	CC: { patrón: /^\d{6,10}$/, mensaje: 'La cédula lleva solo números, entre 6 y 10 dígitos' },
	CE: { patrón: /^\d{6,10}$/, mensaje: 'La cédula de extranjería lleva solo números, entre 6 y 10 dígitos' },
	Pasaporte: { patrón: /^[A-Za-z0-9]{6,9}$/, mensaje: 'El pasaporte lleva letras y números, entre 6 y 9 caracteres' },
});

export function exigirNumeroDocumento(valor, tipo) {
	const número = exigirTexto(valor, 'numeroDocumento', 50);
	const formato = FORMATO_DE_DOCUMENTO[tipo];
	if (formato && !formato.patrón.test(número)) throw new ErrorDeServicio(400, formato.mensaje, 'numeroDocumento');
	return formato && tipo === 'Pasaporte' ? número.toUpperCase() : número;
}

export const PREGUNTAS_DE_SEGURIDAD = Object.freeze([
	'¿Cuál es el nombre de su primera mascota?',
	'¿En qué ciudad nació su madre?',
	'¿Cómo se llamaba su colegio de primaria?',
	'¿Cuál es el nombre de su mejor amigo de la infancia?',
	'¿Cuál fue su primer trabajo?',
]);

export function exigirCorreo(valor) {
	const correo = exigirTexto(valor, 'correo').toLowerCase();
	if (!FORMATO_CORREO.test(correo)) {
		throw new ErrorDeServicio(400, 'El correo no tiene un formato válido', 'correo');
	}
	return correo;
}

export function exigirValorHasheable(valor, campo) {
	if (typeof valor !== 'string' || valor === '') {
		throw new ErrorDeServicio(400, 'El campo es obligatorio', campo);
	}
	if (Buffer.byteLength(valor) > MAXIMO_BYTES_HASH) {
		throw new ErrorDeServicio(400, `El campo admite máximo ${MAXIMO_BYTES_HASH} bytes`, campo);
	}
	return valor;
}

export function exigirContraseñaNueva(valor, campo = 'contraseña') {
	const contraseña = exigirValorHasheable(valor, campo);
	if (contraseña.length < MINIMO_CONTRASEÑA) {
		throw new ErrorDeServicio(400, `La contraseña debe tener al menos ${MINIMO_CONTRASEÑA} caracteres`, campo);
	}
	return contraseña;
}

export function exigirOpcion(valor, opciones, campo) {
	if (!Object.values(opciones).includes(valor)) {
		throw new ErrorDeServicio(400, 'El valor no es una opción válida', campo);
	}
	return valor;
}

export function textoOpcional(valor, campo, maximo) {
	return valor === undefined || valor === null || valor === '' ? null : exigirTexto(valor, campo, maximo);
}

export function fechaOpcional(valor, campo) {
	if (valor === undefined || valor === null || valor === '') return null;
	const fecha = typeof valor === 'string' ? new Date(valor) : null;
	if (!fecha || Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== valor) {
		throw new ErrorDeServicio(400, 'La fecha debe tener el formato AAAA-MM-DD', campo);
	}
	return valor;
}
