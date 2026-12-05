/**
 * Manejadora del patrón Memento: guarda los puntos de control del proceso y
 * entrega el último para reanudar.
 */
export class HistorialDeMigración {
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#proceso;
	#puntosDeControl;

	constructor(datos = {}) {
		this.#id = datos.id ?? null;
		this.#proceso = datos.proceso ?? null;
		this.#puntosDeControl = datos.puntosDeControl ?? [];
	}

	get id() {
		return this.#id;
	}

	get proceso() {
		return this.#proceso;
	}

	get puntosDeControl() {
		return [...this.#puntosDeControl];
	}

	/**
	 * @param {PuntoDeControlMigración} punto
	 * @returns {boolean}
	 */
	guardarPunto(punto) {
		if (this.#puntosDeControl.includes(punto)) return false;
		this.#puntosDeControl.push(punto);
		return true;
	}

	/**
	 * @param {PuntoDeControlMigración} punto
	 * @returns {boolean}
	 */
	quitarPunto(punto) {
		const posición = this.#puntosDeControl.indexOf(punto);
		if (posición === -1) return false;
		this.#puntosDeControl.splice(posición, 1);
		return true;
	}

	/**
	 * @returns {PuntoDeControlMigración | null}
	 */
	últimoPunto() {
		return this.#puntosDeControl.at(-1) ?? null;
	}
}
