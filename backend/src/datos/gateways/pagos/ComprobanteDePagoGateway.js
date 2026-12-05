import { consultar } from '../../../config/baseDeDatos.js';

/**
 * Table Data Gateway de la tabla comprobante_de_pago: cada operación es una sentencia SQL y
 * devuelve filas, que el servicio convierte en objetos de ComprobanteDePago.
 */
export class ComprobanteDePagoGateway {
	#tabla = 'comprobante_de_pago';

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
	 * @param {string} facturaId
	 * @returns {Promise<object[]>} Lista de filas
	 */
	async listarPorFactura(facturaId) {
		const { rows } = await consultar(`SELECT * FROM ${this.#tabla} WHERE "facturaId" = $1 ORDER BY "fecha" DESC`, [facturaId]);
		return rows;
	}

	/**
	 * Comprobantes de las facturas que paga el titular, del más reciente al más antiguo.
	 * La fecha no lleva hora: en el mismo día desempata el número de factura, que es consecutivo.
	 * @param {string} titularId
	 * @returns {Promise<object[]>} Lista de filas
	 */
	async listarPorTitular(titularId) {
		const { rows } = await consultar(
			`SELECT c.* FROM ${this.#tabla} c
			JOIN factura f ON f."id" = c."facturaId"
			WHERE f."titularPagadorId" = $1
			ORDER BY c."fecha" DESC, length(f."número") DESC, f."número" DESC`,
			[titularId],
		);
		return rows;
	}
}
