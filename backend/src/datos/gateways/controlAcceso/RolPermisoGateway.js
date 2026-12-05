import { consultar } from '../../../config/baseDeDatos.js';

/**
 * Table Data Gateway de la tabla rol_permiso: cada operación es una sentencia SQL y
 * devuelve filas, que el servicio convierte en objetos de RolPermiso.
 */
export class RolPermisoGateway {
	#tabla = 'rol_permiso';

	/**
	 * @param {object} fila rolId y permisoId del par
	 * @returns {Promise<boolean>}
	 */
	async insertar(fila) {
		const columnas = Object.keys(fila);
		const { rowCount } = await consultar(
			`INSERT INTO ${this.#tabla} (${columnas.map((c) => `"${c.replaceAll('"', '""')}"`).join(', ')})
			VALUES (${columnas.map((_, i) => `$${i + 1}`).join(', ')})
			ON CONFLICT DO NOTHING`,
			Object.values(fila),
		);
		return rowCount === 1;
	}

	/**
	 * @param {string} rolId
	 * @returns {Promise<object[]>} Lista de filas
	 */
	async listarPorRol(rolId) {
		const { rows } = await consultar(`SELECT * FROM ${this.#tabla} WHERE "rolId" = $1 ORDER BY "permisoId"`, [rolId]);
		return rows;
	}

	/**
	 * Quita un permiso de un rol.
	 * @param {string} rolId
	 * @param {string} permisoId
	 * @returns {Promise<boolean>}
	 */
	async eliminar(rolId, permisoId) {
		const { rowCount } = await consultar(`DELETE FROM ${this.#tabla} WHERE "rolId" = $1 AND "permisoId" = $2`, [
			rolId,
			permisoId,
		]);
		return rowCount === 1;
	}
}
