import { EstadoFactura } from './EstadoFactura.js';

export class Factura {
	#comprobantesDePago;
	#estado;
	#fechaEmisión;
	#fechaVencimiento;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#monto;
	#número;
	#pagador;
	#período;

	constructor(datos = {}) {
		this.#comprobantesDePago = datos.comprobantesDePago ?? [];
		this.#estado = datos.estado ?? EstadoFactura.Pendiente;
		this.#fechaEmisión = datos.fechaEmisión ?? null;
		this.#fechaVencimiento = datos.fechaVencimiento ?? null;
		this.#id = datos.id ?? null;
		this.#monto = datos.monto ?? null;
		this.#número = datos.número ?? null;
		this.#pagador = datos.pagador ?? null;
		this.#período = datos.período ?? null;
	}

	get comprobantesDePago() {
		return [...this.#comprobantesDePago];
	}

	get estado() {
		return this.#estado;
	}

	get fechaEmisión() {
		return this.#fechaEmisión;
	}

	get fechaVencimiento() {
		return this.#fechaVencimiento;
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

	get pagador() {
		return this.#pagador;
	}

	get período() {
		return this.#período;
	}

	/**
	 * Estado pendiente, fecha de emisión y vencimiento a 30 días.
	 * @returns {boolean}
	 */
	emitir() {
		const hoy = new Date();
		const vencimiento = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 30);
		this.#estado = EstadoFactura.Pendiente;
		this.#fechaEmisión = hoy.toLocaleDateString('sv-SE');
		this.#fechaVencimiento = vencimiento.toLocaleDateString('sv-SE');
		return true;
	}

	/**
	 * @returns {boolean} falso si ya estaba pagada
	 */
	marcarPagada() {
		if (this.#estado === EstadoFactura.Pagada) return false;
		this.#estado = EstadoFactura.Pagada;
		return true;
	}

	/**
	 * @param {ComprobanteDePago} comprobante
	 * @returns {boolean}
	 */
	agregarComprobanteDePago(comprobante) {
		if (this.#comprobantesDePago.includes(comprobante)) return false;
		this.#comprobantesDePago.push(comprobante);
		return true;
	}

	/**
	 * @param {ComprobanteDePago} comprobante
	 * @returns {boolean}
	 */
	quitarComprobanteDePago(comprobante) {
		const posición = this.#comprobantesDePago.indexOf(comprobante);
		if (posición === -1) return false;
		this.#comprobantesDePago.splice(posición, 1);
		return true;
	}
}
