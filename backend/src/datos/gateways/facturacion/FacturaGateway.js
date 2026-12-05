import { consultar } from '../../../config/baseDeDatos.js';

/**
 * Table Data Gateway de la tabla factura: cada operación es una sentencia SQL y
 * devuelve filas, que el servicio convierte en objetos de Factura.
 */
export class FacturaGateway {
	#tabla = 'factura';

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
	 * @returns {Promise<string>} número consecutivo de la próxima factura, FAC-000001
	 */
	async siguienteNúmero() {
		const { rows } = await consultar(
			`SELECT COALESCE(MAX(substring("número" FROM 5)::int), 0) + 1 AS "siguiente" FROM ${this.#tabla}`,
		);
		return `FAC-${String(rows[0].siguiente).padStart(6, '0')}`;
	}

	/**
	 * Facturas pendientes o vencidas.
	 * @returns {Promise<object[]>} Lista de filas
	 */
	async listarPorCobrar() {
		const { rows } = await consultar(
			`SELECT * FROM ${this.#tabla} WHERE "estado" IN ('Pendiente', 'Vencida') ORDER BY "fechaEmisión", "número"`,
		);
		return rows;
	}

	/**
	 * @param {string} titularId
	 * @returns {Promise<object[]>} Lista de filas
	 */
	async listarPorTitular(titularId) {
		const { rows } = await consultar(`SELECT * FROM ${this.#tabla} WHERE "titularPagadorId" = $1 ORDER BY "fechaEmisión" DESC, "número" DESC`, [titularId]);
		return rows;
	}
}
