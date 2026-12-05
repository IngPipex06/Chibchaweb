export class EntradaDeInconsistencia {
	#fecha;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#motivo;
	#númeroDeLínea;
	#registroOriginal;
	#reglasIncumplidas;

	constructor(datos = {}) {
		this.#fecha = datos.fecha ?? null;
		this.#id = datos.id ?? null;
		this.#motivo = datos.motivo ?? null;
		this.#númeroDeLínea = datos.númeroDeLínea ?? null;
		this.#registroOriginal = datos.registroOriginal ?? null;
		this.#reglasIncumplidas = datos.reglasIncumplidas ?? [];
	}

	get fecha() {
		return this.#fecha;
	}

	get id() {
		return this.#id;
	}

	get motivo() {
		return this.#motivo;
	}

	get númeroDeLínea() {
		return this.#númeroDeLínea;
	}

	get registroOriginal() {
		return this.#registroOriginal;
	}

	get reglasIncumplidas() {
		return [...this.#reglasIncumplidas];
	}

	/**
	 * @param {string} regla
	 * @returns {boolean}
	 */
	agregarReglaIncumplida(regla) {
		if (this.#reglasIncumplidas.includes(regla)) return false;
		this.#reglasIncumplidas.push(regla);
		return true;
	}

	/**
	 * @param {string} regla
	 * @returns {boolean}
	 */
	quitarReglaIncumplida(regla) {
		const posición = this.#reglasIncumplidas.indexOf(regla);
		if (posición === -1) return false;
		this.#reglasIncumplidas.splice(posición, 1);
		return true;
	}
}
