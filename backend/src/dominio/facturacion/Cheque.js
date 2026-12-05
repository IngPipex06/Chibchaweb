import PDFDocument from 'pdfkit';
import { BancoSimulado } from './BancoSimulado.js';

export class Cheque {
	/**
	 * Extremo de la asociación Comisión a Cheque; la tabla guarda `comisionId`.
	 */
	#fechaGeneración;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#monto;
	#número;

	constructor(datos = {}) {
		this.#fechaGeneración = datos.fechaGeneración ?? null;
		this.#id = datos.id ?? null;
		this.#monto = datos.monto ?? null;
		this.#número = datos.número ?? null;
	}

	get fechaGeneración() {
		return this.#fechaGeneración;
	}

	get id() {
		return this.#id;
	}

	get monto() {
		return this.#monto;
	}

	get número() {
		return this.#número;
	}

	/**
	 * El cheque en PDF.
	 * @returns {PDFDocument} el archivo PDF
	 */
	exportarPDF() {
		const documento = new PDFDocument();
		documento.fontSize(18).text('ChibchaWeb: cheque de comisión');
		documento.moveDown().fontSize(12);
		documento.text(`Número: ${this.#número}`);
		documento.text(`Monto: ${this.#monto}`);
		documento.text(`Fecha de generación: ${this.#fechaGeneración}`);
		documento.end();
		return documento;
	}

	/**
	 * @param {Comisión} comisión
	 * @returns {boolean}
	 */
	generar(comisión) {
		this.#monto = comisión.monto;
		this.#número = new BancoSimulado().emitirCheque(comisión.monto);
		this.#fechaGeneración = new Date().toLocaleDateString('sv-SE');
		comisión.cheque = this;
		return true;
	}
}
