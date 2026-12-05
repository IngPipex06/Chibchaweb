export class Permiso {
	#descripción;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#nombre;

	constructor(datos = {}) {
		this.#descripción = datos.descripción ?? null;
		this.#id = datos.id ?? null;
		this.#nombre = datos.nombre ?? null;
	}

	get descripción() {
		return this.#descripción;
	}

	get id() {
		return this.#id;
	}

	get nombre() {
		return this.#nombre;
	}
}
