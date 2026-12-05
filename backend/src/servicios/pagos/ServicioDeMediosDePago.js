import { TarjetaDiners } from '../../dominio/pagos/TarjetaDiners.js';
import { TarjetaMastercard } from '../../dominio/pagos/TarjetaMastercard.js';
import { TarjetaVisa } from '../../dominio/pagos/TarjetaVisa.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';
import { exigirTexto, fechaOpcional } from '../validacion.js';

/** Valores de la columna tipoTarjeta y la subclase de MedioDePago que les corresponde. */
const TARJETAS = Object.freeze({
	Visa: TarjetaVisa,
	Mastercard: TarjetaMastercard,
	Diners: TarjetaDiners,
});

export const TIPOS_DE_TARJETA = Object.freeze(Object.keys(TARJETAS));

/** Reconstruye la tarjeta de una fila; sin el número completo, que no se guarda. */
export function crearTarjeta(fila) {
	return new TARJETAS[fila.tipoTarjeta](fila);
}

export function tipoDeTarjeta(tarjeta) {
	return TIPOS_DE_TARJETA.find((tipo) => tarjeta instanceof TARJETAS[tipo]);
}

function rechazarTarjeta(errores) {
	return new ErrorDeServicio(400, `Tarjeta inválida: ${errores.join(', ')}`, 'tarjeta', { errores });
}

/** Validar tarjeta (la franquicia es el tipo de tarjeta). Devuelve la fila lista para guardar; el número completo y el código de seguridad no salen de aquí. */
export function validarTarjeta(datos) {
	if (datos === null || typeof datos !== 'object') {
		throw new ErrorDeServicio(400, 'El campo es obligatorio', 'tarjeta');
	}
	if (typeof datos.franquicia !== 'string' || !Object.hasOwn(TARJETAS, datos.franquicia)) {
		throw rechazarTarjeta(['franquicia no aceptada']);
	}
	const tarjeta = new TARJETAS[datos.franquicia]({
		numero: exigirTexto(datos.numero, 'tarjeta', 19),
		fechaExpiración: fechaOpcional(exigirTexto(datos.fechaExpiración, 'tarjeta', 10), 'tarjeta'),
		códigoDeSeguridad: exigirTexto(datos.códigoDeSeguridad, 'tarjeta', 4),
	});
	if (!tarjeta.validar()) throw rechazarTarjeta(tarjeta.motivosDeRechazo);
	return {
		tipoTarjeta: datos.franquicia,
		numeroEnmascarado: tarjeta.numeroEnmascarado,
		fechaExpiración: tarjeta.fechaExpiración,
	};
}

export function describirTarjeta(fila) {
	return {
		id: fila.id,
		tipoTarjeta: fila.tipoTarjeta,
		numeroEnmascarado: fila.numeroEnmascarado,
		fechaExpiración: fila.fechaExpiración,
		estado: fila.estado,
	};
}
