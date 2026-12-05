export class Dominio {
	#fechaAsignación;
	#fechaRegistro;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#nombre;

	constructor(datos = {}) {
		this.#fechaAsignación = datos.fechaAsignación ?? null;
		this.#fechaRegistro = datos.fechaRegistro ?? null;
		this.#id = datos.id ?? null;
		this.#nombre = datos.nombre ?? null;
	}

	get fechaAsignación() {
		return this.#fechaAsignación;
	}

	get fechaRegistro() {
		return this.#fechaRegistro;
	}

	get id() {
		return this.#id;
	}

	get nombre() {
		return this.#nombre;
	}
}
