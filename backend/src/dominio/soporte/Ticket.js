import { NivelDeServicio } from './NivelDeServicio.js';
import { Prioridad } from './Prioridad.js';

export class Ticket {
	#descripción;
	#dominio;
	#estado;
	#fechaCreación;
	#fechaInicioSLA;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#nivelActual;
	#prioridad;
	#solicitante;
	#fechaToma;
	#motivoEscalamiento;
	#notaDeAvance;
	#solución;
	#técnicoAsignado;

	constructor(datos = {}) {
		this.#descripción = datos.descripción ?? null;
		this.#dominio = datos.dominio ?? null;
		this.#estado = datos.estado ?? null;
		this.#fechaCreación = datos.fechaCreación ?? null;
		this.#fechaInicioSLA = datos.fechaInicioSLA ?? null;
		this.#id = datos.id ?? null;
		this.#nivelActual = datos.nivelActual ?? NivelDeServicio.Nivel1;
		this.#prioridad = datos.prioridad ?? null;
		this.#solicitante = datos.solicitante ?? null;
		this.#solución = datos.solución ?? null;
		this.#fechaToma = datos.fechaToma ?? null;
		this.#motivoEscalamiento = datos.motivoEscalamiento ?? null;
		this.#notaDeAvance = datos.notaDeAvance ?? null;
		this.#técnicoAsignado = datos.técnicoAsignado ?? null;
	}

	get descripción() {
		return this.#descripción;
	}

	get dominio() {
		return this.#dominio;
	}

	get estado() {
		return this.#estado;
	}

	get fechaCreación() {
		return this.#fechaCreación;
	}

	get fechaInicioSLA() {
		return this.#fechaInicioSLA;
	}

	set fechaInicioSLA(valor) {
		this.#fechaInicioSLA = valor;
	}

	get fechaToma() {
		return this.#fechaToma;
	}

	set fechaToma(valor) {
		this.#fechaToma = valor;
	}

	get id() {
		return this.#id;
	}

	get motivoEscalamiento() {
		return this.#motivoEscalamiento;
	}

	set motivoEscalamiento(valor) {
		this.#motivoEscalamiento = valor;
	}

	get nivelActual() {
		return this.#nivelActual;
	}

	set nivelActual(valor) {
		this.#nivelActual = valor;
	}

	get notaDeAvance() {
		return this.#notaDeAvance;
	}

	set notaDeAvance(valor) {
		this.#notaDeAvance = valor;
	}

	get prioridad() {
		return this.#prioridad;
	}

	get solicitante() {
		return this.#solicitante;
	}

	get solución() {
		return this.#solución;
	}

	set solución(valor) {
		this.#solución = valor;
	}

	get técnicoAsignado() {
		return this.#técnicoAsignado;
	}

	set técnicoAsignado(valor) {
		this.#técnicoAsignado = valor;
	}

	/**
	 * @param {EstadoTicket} nuevo
	 * @returns {boolean}
	 */
	cambiarEstado(nuevo) {
		this.#estado = nuevo;
		return true;
	}

	/**
	 * @param {string} motivo
	 * @returns {boolean}
	 */
	escalarManualmente(motivo) {
		return this.#estado.escalarManualmente(this, motivo);
	}

	/**
	 * @returns {boolean}
	 */
	escalarPorVencimiento() {
		return this.#estado.escalarPorVencimiento(this);
	}

	/**
	 * @returns {boolean}
	 */
	estáVencido() {
		const transcurrido = Date.now() - this.#fechaInicioSLA.getTime();
		const horasDePlazo = { [Prioridad.Alta]: 2, [Prioridad.Media]: 24, [Prioridad.Baja]: 48 }[this.#prioridad];
		return transcurrido >= horasDePlazo * 60 * 60 * 1000;
	}

	/**
	 * @param {string} nota
	 * @returns {boolean}
	 */
	registrarNota(nota) {
		return this.#estado.registrarNota(this, nota);
	}

	/**
	 * @param {string} solución
	 * @returns {boolean}
	 */
	resolver(solución) {
		return this.#estado.resolver(this, solución);
	}

	/**
	 * @param {TécnicoDeSoporte} técnico
	 * @returns {boolean}
	 */
	tomar(técnico) {
		return this.#estado.tomar(this, técnico);
	}
}
