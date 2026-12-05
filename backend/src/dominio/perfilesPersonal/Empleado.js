export class Empleado {
	#cargo;
	#cuenta;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#nombreCompleto;
	#numeroDocumento;
	#teléfono;
	#tipoDocumento;

	constructor(datos = {}) {
		if (new.target === Empleado) throw new Error('Empleado es abstracta');
		this.#cargo = datos.cargo ?? null;
		this.#cuenta = datos.cuenta ?? null;
		this.#id = datos.id ?? null;
		this.#nombreCompleto = datos.nombreCompleto ?? null;
		this.#numeroDocumento = datos.numeroDocumento ?? null;
		this.#teléfono = datos.teléfono ?? null;
		this.#tipoDocumento = datos.tipoDocumento ?? null;
	}

	get cargo() {
		return this.#cargo;
	}

	get cuenta() {
		return this.#cuenta;
	}

	get id() {
		return this.#id;
	}

	get nombreCompleto() {
		return this.#nombreCompleto;
	}

	get numeroDocumento() {
		return this.#numeroDocumento;
	}

	get teléfono() {
		return this.#teléfono;
	}

	get tipoDocumento() {
		return this.#tipoDocumento;
	}
}
