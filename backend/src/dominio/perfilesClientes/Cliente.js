import { Titular } from '../perfiles/Titular.js';

export class Cliente extends Titular {
	#dirección;
	#dominios;
	#fechaNacimiento;
	#nombreCompleto;
	#numeroDocumento;
	#periodicidadDePago;
	#teléfono;
	#tipoDePaquete;
	#tipoDocumento;

	constructor(datos = {}) {
		super(datos);
		this.#dirección = datos.dirección ?? null;
		this.#dominios = datos.dominios ?? [];
		this.#fechaNacimiento = datos.fechaNacimiento ?? null;
		this.#nombreCompleto = datos.nombreCompleto ?? null;
		this.#numeroDocumento = datos.numeroDocumento ?? null;
		this.#periodicidadDePago = datos.periodicidadDePago ?? null;
		this.#teléfono = datos.teléfono ?? null;
		this.#tipoDePaquete = datos.tipoDePaquete ?? null;
		this.#tipoDocumento = datos.tipoDocumento ?? null;
	}

	get dirección() {
		return this.#dirección;
	}

	get dominios() {
		return [...this.#dominios];
	}

	get fechaNacimiento() {
		return this.#fechaNacimiento;
	}

	get nombreCompleto() {
		return this.#nombreCompleto;
	}

	get numeroDocumento() {
		return this.#numeroDocumento;
	}

	get periodicidadDePago() {
		return this.#periodicidadDePago;
	}

	get teléfono() {
		return this.#teléfono;
	}

	get tipoDePaquete() {
		return this.#tipoDePaquete;
	}

	get tipoDocumento() {
		return this.#tipoDocumento;
	}

	/**
	 * @param {Dominio} dominio
	 * @returns {boolean}
	 */
	agregarDominio(dominio) {
		if (this.#dominios.includes(dominio)) return false;
		this.#dominios.push(dominio);
		return true;
	}

	/**
	 * @param {Dominio} dominio
	 * @returns {boolean}
	 */
	quitarDominio(dominio) {
		const posición = this.#dominios.indexOf(dominio);
		if (posición === -1) return false;
		this.#dominios.splice(posición, 1);
		return true;
	}
}
