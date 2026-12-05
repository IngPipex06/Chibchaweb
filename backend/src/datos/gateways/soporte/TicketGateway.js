import { consultar } from '../../../config/baseDeDatos.js';
import { NivelDeServicio } from '../../../dominio/soporte/NivelDeServicio.js';

/**
 * Table Data Gateway de la tabla ticket: cada operación es una sentencia SQL y
 * devuelve filas, que el servicio convierte en objetos de Ticket.
 */
export class TicketGateway {
	#tabla = 'ticket';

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
	 * @param {string} clienteId
	 * @returns {Promise<object[]>} Lista de filas
	 */
	async listarPorSolicitante(clienteId) {
		const { rows } = await consultar(`SELECT * FROM ${this.#tabla} WHERE "solicitanteId" = $1 ORDER BY "fechaCreación" DESC`, [clienteId]);
		return rows;
	}

	/**
	 * @param {string} técnicoId
	 * @returns {Promise<object[]>} Lista de filas
	 */
	async listarPorTécnico(técnicoId) {
		const { rows } = await consultar(`SELECT * FROM ${this.#tabla} WHERE "tecnicoAsignadoId" = $1 ORDER BY "fechaCreación"`, [técnicoId]);
		return rows;
	}

	/**
	 * @param {NivelDeServicio} nivel
	 * @returns {Promise<object[]>} Lista de filas
	 */
	async listarPorNivel(nivel) {
		const { rows } = await consultar(`SELECT * FROM ${this.#tabla} WHERE "nivelActual" = $1 ORDER BY "fechaCreación"`, [
			Object.keys(NivelDeServicio).find((literal) => NivelDeServicio[literal] === nivel),
		]);
		return rows;
	}
}
