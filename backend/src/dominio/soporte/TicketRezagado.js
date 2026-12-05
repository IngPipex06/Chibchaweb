import { EstadoTicket } from './EstadoTicket.js';
import { TicketEnProgreso } from './TicketEnProgreso.js';

export class TicketRezagado extends EstadoTicket {
	/**
	 * @param {Ticket} ticket
	 * @param {TécnicoDeSoporte} técnico
	 * @returns {boolean}
	 */
	tomar(ticket, técnico) {
		ticket.técnicoAsignado = técnico;
		ticket.fechaToma = new Date();
		return ticket.cambiarEstado(new TicketEnProgreso());
	}

	/**
	 * @param {Ticket} ticket
	 * @returns {boolean}
	 */
	escalarPorVencimiento(ticket) {
		ticket.nivelActual = ticket.nivelActual.siguiente();
		ticket.técnicoAsignado = null;
		ticket.fechaToma = null;
		ticket.fechaInicioSLA = new Date();
		return true;
	}
}
