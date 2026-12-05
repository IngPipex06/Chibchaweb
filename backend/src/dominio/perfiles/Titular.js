/**
 * Titular de la cuenta de negocio: Cliente o Distribuidor. Guarda los medios de
 * pago y es quien paga las facturas. La cuenta de acceso es el Usuario.
 */
export class Titular {
	#cuenta;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#mediosDePago;

	constructor(datos = {}) {
		if (new.target === Titular) throw new Error('Titular es abstracta');
		this.#cuenta = datos.cuenta ?? null;
		this.#id = datos.id ?? null;
		this.#mediosDePago = datos.mediosDePago ?? [];
	}

	get cuenta() {
		return this.#cuenta;
	}

	get id() {
		return this.#id;
	}

	get mediosDePago() {
		return [...this.#mediosDePago];
	}

	/**
	 * @param {MedioDePago} medioDePago
	 * @returns {boolean}
	 */
	agregarMedioDePago(medioDePago) {
		if (this.#mediosDePago.includes(medioDePago)) return false;
		this.#mediosDePago.push(medioDePago);
		return true;
	}

	/**
	 * @param {MedioDePago} medioDePago
	 * @returns {boolean}
	 */
	quitarMedioDePago(medioDePago) {
		const posición = this.#mediosDePago.indexOf(medioDePago);
		if (posición === -1) return false;
		this.#mediosDePago.splice(posición, 1);
		return true;
	}
}
