/**
 * Existe solo para guardar la relación de muchos a muchos entre Rol y Permiso
 * (tabla rol_permiso).
 */
export class RolPermiso {
	#rol;
	#permiso;

	constructor(datos = {}) {
		this.#rol = datos.rol ?? null;
		this.#permiso = datos.permiso ?? null;
	}

	get rol() {
		return this.#rol;
	}

	get permiso() {
		return this.#permiso;
	}
}
