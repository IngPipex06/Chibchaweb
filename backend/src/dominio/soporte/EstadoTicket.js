/**
 * Estado del ticket (patrón State). Por defecto ninguna operación aplica y
 * devuelve falso; cada estado redefine solo las que admite.
 */
export class EstadoTicket {
	constructor() {
		if (new.target === EstadoTicket) throw new Error('EstadoTicket es abstracta');
	}

	/**
	 * @param {Ticket} ticket
	 * @param {TécnicoDeSoporte} técnico
	 * @returns {boolean}
	 */
	tomar(ticket, técnico) {
		return false;
	}

	/**
	 * @param {Ticket} ticket
	 * @param {string} solución
	 * @returns {boolean}
	 */
	resolver(ticket, solución) {
		return false;
	}

	/**
	 * @param {Ticket} ticket
	 * @param {string} nota
	 * @returns {boolean}
	 */
	registrarNota(ticket, nota) {
		return false;
	}

	/**
	 * @param {Ticket} ticket
	 * @param {string} motivo
	 * @returns {boolean}
	 */
	escalarManualmente(ticket, motivo) {
		return false;
	}

	/**
	 * @param {Ticket} ticket
	 * @returns {boolean}
	 */
	escalarPorVencimiento(ticket) {
		return false;
	}
}
