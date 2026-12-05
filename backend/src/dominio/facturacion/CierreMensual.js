import { Cheque } from './Cheque.js';

export class CierreMensual {
	#comisiones;
	#fechaEjecución;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#período;

	constructor(datos = {}) {
		this.#comisiones = datos.comisiones ?? [];
		this.#fechaEjecución = datos.fechaEjecución ?? null;
		this.#id = datos.id ?? null;
		this.#período = datos.período ?? null;
	}

	get comisiones() {
		return [...this.#comisiones];
	}

	get fechaEjecución() {
		return this.#fechaEjecución;
	}

	get id() {
		return this.#id;
	}

	get período() {
		return this.#período;
	}

	/**
	 * Ejecutar cierre mensual: con las categorías y comisiones ya calculadas, genera el cheque
	 * solo cuando la comisión es mayor que cero y registra el cierre.
	 * @returns {boolean}
	 */
	ejecutar() {
		for (const comisión of this.#comisiones) {
			if (comisión.monto > 0) new Cheque().generar(comisión);
		}
		this.#fechaEjecución = new Date().toLocaleDateString('sv-SE');
		return true;
	}

	/**
	 * @param {Comisión} comisión
	 * @returns {boolean}
	 */
	agregarComisión(comisión) {
		if (this.#comisiones.includes(comisión)) return false;
		this.#comisiones.push(comisión);
		return true;
	}

	/**
	 * @param {Comisión} comisión
	 * @returns {boolean}
	 */
	quitarComisión(comisión) {
		const posición = this.#comisiones.indexOf(comisión);
		if (posición === -1) return false;
		this.#comisiones.splice(posición, 1);
		return true;
	}
}
