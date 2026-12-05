export class Rol {
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#nombre;
	#permisos;

	constructor(datos = {}) {
		this.#id = datos.id ?? null;
		this.#nombre = datos.nombre ?? null;
		this.#permisos = datos.permisos ?? [];
	}

	get id() {
		return this.#id;
	}

	get nombre() {
		return this.#nombre;
	}

	get permisos() {
		return [...this.#permisos];
	}

	/**
	 * @param {Permiso} permiso
	 * @returns {boolean}
	 */
	agregarPermiso(permiso) {
		if (this.#permisos.includes(permiso)) return false;
		this.#permisos.push(permiso);
		return true;
	}

	/**
	 * @param {Permiso} permiso
	 * @returns {boolean}
	 */
	quitarPermiso(permiso) {
		const posición = this.#permisos.indexOf(permiso);
		if (posición === -1) return false;
		this.#permisos.splice(posición, 1);
		return true;
	}

	/**
	 * @param {string} nombrePermiso
	 * @returns {boolean}
	 */
	tienePermiso(nombrePermiso) {
		return this.#permisos.some((permiso) => permiso.nombre === nombrePermiso);
	}
}
