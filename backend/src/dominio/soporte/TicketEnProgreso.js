import { EstadoTicket } from './EstadoTicket.js';
import { NivelDeServicio } from './NivelDeServicio.js';
import { TicketAbierto } from './TicketAbierto.js';
import { TicketResuelto } from './TicketResuelto.js';
import { TicketRezagado } from './TicketRezagado.js';

export class TicketEnProgreso extends EstadoTicket {
	/**
	 * @param {Ticket} ticket
	 * @param {string} solución
	 * @returns {boolean}
	 */
	resolver(ticket, solución) {
		ticket.solución = solución;
		return ticket.cambiarEstado(new TicketResuelto());
	}

	/**
	 * @param {Ticket} ticket
	 * @param {string} nota
	 * @returns {boolean}
	 */
	registrarNota(ticket, nota) {
		ticket.notaDeAvance = nota;
		return true;
	}

	/**
	 * @param {Ticket} ticket
	 * @param {string} motivo
	 * @returns {boolean} falso si ya está en Nivel 3
	 */
	escalarManualmente(ticket, motivo) {
		if (ticket.nivelActual === NivelDeServicio.Nivel3) return false;
		ticket.motivoEscalamiento = motivo;
		ticket.nivelActual = ticket.nivelActual.siguiente();
		ticket.técnicoAsignado = null;
		ticket.fechaToma = null;
		ticket.fechaInicioSLA = new Date();
		return ticket.cambiarEstado(new TicketAbierto());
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
		return ticket.cambiarEstado(new TicketRezagado());
	}
}
