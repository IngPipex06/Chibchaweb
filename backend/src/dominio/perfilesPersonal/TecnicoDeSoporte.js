import { Empleado } from './Empleado.js';

export class TécnicoDeSoporte extends Empleado {
	#nivelDeServicio;
	#ticketsAsignados;

	constructor(datos = {}) {
		super(datos);
		this.#nivelDeServicio = datos.nivelDeServicio ?? null;
		this.#ticketsAsignados = datos.ticketsAsignados ?? [];
	}

	get nivelDeServicio() {
		return this.#nivelDeServicio;
	}

	get ticketsAsignados() {
		return [...this.#ticketsAsignados];
	}

	/**
	 * @param {Ticket} ticket
	 * @returns {boolean}
	 */
	agregarTicketAsignado(ticket) {
		if (this.#ticketsAsignados.includes(ticket)) return false;
		this.#ticketsAsignados.push(ticket);
		return true;
	}

	/**
	 * @param {Ticket} ticket
	 * @returns {boolean}
	 */
	quitarTicketAsignado(ticket) {
		const posición = this.#ticketsAsignados.indexOf(ticket);
		if (posición === -1) return false;
		this.#ticketsAsignados.splice(posición, 1);
		return true;
	}
}
