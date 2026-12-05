import PDFDocument from 'pdfkit';
import { EstadoComprobante } from './EstadoComprobante.js';
import { PasarelaDePagoSimulada } from './PasarelaDePagoSimulada.js';

export class ComprobanteDePago {
	#estado;
	#factura;
	#fecha;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#medioDePago;
	#monto;

	constructor(datos = {}) {
		this.#estado = datos.estado ?? null;
		this.#factura = datos.factura ?? null;
		this.#fecha = datos.fecha ?? null;
		this.#id = datos.id ?? null;
		this.#medioDePago = datos.medioDePago ?? null;
		this.#monto = datos.monto ?? null;
	}

	get estado() {
		return this.#estado;
	}

	get factura() {
		return this.#factura;
	}

	get fecha() {
		return this.#fecha;
	}

	get id() {
		return this.#id;
	}

	get medioDePago() {
		return this.#medioDePago;
	}

	get monto() {
		return this.#monto;
	}

	/**
	 * @param {Factura} factura
	 * @param {MedioDePago} medioDePago
	 * @returns {ComprobanteDePago}
	 */
	procesarCobro(factura, medioDePago) {
		const aprobado = new PasarelaDePagoSimulada().cobrar(medioDePago, factura.monto);
		this.#factura = factura;
		this.#medioDePago = medioDePago;
		this.#monto = factura.monto;
		this.#fecha = new Date().toLocaleDateString('sv-SE');
		this.#estado = aprobado ? EstadoComprobante.Exitoso : EstadoComprobante.Fallido;
		return this;
	}

	/**
	 * El comprobante en PDF.
	 * @returns {PDFDocument} el archivo PDF
	 */
	exportarPDF() {
		const documento = new PDFDocument();
		documento.fontSize(18).text('ChibchaWeb: comprobante de pago');
		documento.moveDown().fontSize(12);
		documento.text(`Factura: ${this.#factura?.número ?? ''}`);
		documento.text(`Periodo: ${this.#factura?.período ?? ''}`);
		documento.text(`Monto: ${this.#monto}`);
		documento.text(`Fecha: ${this.#fecha}`);
		documento.text(`Tarjeta: ${this.#medioDePago?.numeroEnmascarado ?? ''}`);
		documento.end();
		return documento;
	}
}
