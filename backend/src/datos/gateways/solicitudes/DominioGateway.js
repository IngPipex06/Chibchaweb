import { consultar } from '../../../config/baseDeDatos.js';

/**
 * Table Data Gateway de la tabla dominio: cada operación es una sentencia SQL y
 * devuelve filas, que el servicio convierte en objetos de Dominio.
 */
export class DominioGateway {
	#tabla = 'dominio';

	/**
	 * @param {object} fila columnas de la tabla con su valor
	 * @returns {Promise<string>} Identificador de la fila nueva
	 */
	async insertar(fila) {
		const columnas = Object.keys(fila);
		const { rows } = await consultar(
			`INSERT INTO ${this.#tabla} (${columnas.map((c) => `"${c.replaceAll('"', '""')}"`).join(', ')})
			VALUES (${columnas.map((_, i) => `$${i + 1}`).join(', ')})
			RETURNING "id"`,
			Object.values(fila),
		);
		return rows[0].id;
	}

	/**
	 * @param {object} fila id más las columnas que cambian
	 * @returns {Promise<boolean>}
	 */
	async actualizar(fila) {
		const columnas = Object.keys(fila).filter((c) => c !== 'id');
		if (columnas.length === 0) return false;
		const { rowCount } = await consultar(
			`UPDATE ${this.#tabla} SET ${columnas.map((c, i) => `"${c.replaceAll('"', '""')}" = $${i + 2}`).join(', ')}
			WHERE "id" = $1`,
			[fila.id, ...columnas.map((c) => fila[c])],
		);
		return rowCount === 1;
	}

	/**
	 * @param {string} id
	 * @returns {Promise<object | null>} Fila
	 */
	async buscarPorId(id) {
		const { rows } = await consultar(`SELECT * FROM ${this.#tabla} WHERE "id" = $1`, [id]);
		return rows[0] ?? null;
	}

	/**
	 * @param {string} nombre
	 * @returns {Promise<object | null>} Fila
	 */
	async buscarPorNombre(nombre) {
		const { rows } = await consultar(`SELECT * FROM ${this.#tabla} WHERE "nombre" = $1`, [nombre]);
		return rows[0] ?? null;
	}

	/**
	 * @param {string} clienteId
	 * @returns {Promise<object[]>} Lista de filas
	 */
	async listarPorCliente(clienteId) {
		const { rows } = await consultar(`SELECT * FROM ${this.#tabla} WHERE "clienteId" = $1 ORDER BY "nombre"`, [clienteId]);
		return rows;
	}

	/**
	 * @param {string} distribuidorId
	 * @returns {Promise<object[]>} Lista de filas
	 */
	async listarPorDistribuidor(distribuidorId) {
		const { rows } = await consultar(`SELECT * FROM ${this.#tabla} WHERE "distribuidorId" = $1 ORDER BY "nombre"`, [distribuidorId]);
		return rows;
	}
}
