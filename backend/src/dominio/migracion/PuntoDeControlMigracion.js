/**
 * Memento del proceso de migración: solo lo lee el originador (ProcesoDeMigración).
 */
export class PuntoDeControlMigración {
	#duplicadosOmitidos;
	#fecha;
	/**
	 * Huella del archivo de origen, para reanudar solo con el mismo archivo.
	 */
	#huellaArchivo;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#posición;
	#registrosMigrados;

	constructor(datos = {}) {
		this.#duplicadosOmitidos = datos.duplicadosOmitidos ?? 0;
		this.#fecha = datos.fecha ?? null;
		this.#huellaArchivo = datos.huellaArchivo ?? null;
		this.#id = datos.id ?? null;
		this.#posición = datos.posición ?? 0;
		this.#registrosMigrados = datos.registrosMigrados ?? 0;
	}

	get duplicadosOmitidos() {
		return this.#duplicadosOmitidos;
	}

	get fecha() {
		return this.#fecha;
	}

	get huellaArchivo() {
		return this.#huellaArchivo;
	}

	set huellaArchivo(valor) {
		this.#huellaArchivo = valor;
	}

	get id() {
		return this.#id;
	}

	get posición() {
		return this.#posición;
	}

	get registrosMigrados() {
		return this.#registrosMigrados;
	}
}
