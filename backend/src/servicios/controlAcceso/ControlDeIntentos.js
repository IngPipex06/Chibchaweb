import { ErrorDeServicio } from '../ErrorDeServicio.js';

const LIMITE_DE_INTENTOS = 5;
const ESPERA_MS = 3 * 60 * 1000;
const MAXIMO_EN_SEGUIMIENTO = 10000;

/**
 * Registrar intento fallido; al quinto se bloquea el formulario 3 minutos y luego se desbloquea.
 * Vive en memoria, fuera del dominio y de la base.
 */
export class ControlDeIntentos {
	#intentos = new Map();

	exigirDisponible(clave) {
		const registro = this.#intentos.get(clave);
		if (!registro?.bloqueadoHasta) return;
		if (Date.now() >= registro.bloqueadoHasta) {
			this.#intentos.delete(clave);
			return;
		}
		throw new ErrorDeServicio(429, 'Demasiados intentos fallidos, espere 3 minutos', null, {
			bloqueadoHasta: new Date(registro.bloqueadoHasta).toISOString(),
		});
	}

	/** @returns {boolean} si con este fallo quedó bloqueado */
	registrarFallo(clave) {
		if (this.#intentos.size >= MAXIMO_EN_SEGUIMIENTO) this.#intentos.clear();
		const intentos = (this.#intentos.get(clave)?.intentos ?? 0) + 1;
		const bloqueadoHasta = intentos >= LIMITE_DE_INTENTOS ? Date.now() + ESPERA_MS : null;
		this.#intentos.set(clave, { intentos, bloqueadoHasta });
		return bloqueadoHasta !== null;
	}

	reiniciar(clave) {
		this.#intentos.delete(clave);
	}
}
