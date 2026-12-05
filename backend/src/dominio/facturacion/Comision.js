export class Comisión {
	#cheque;
	#distribuidor;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#monto;
	#período;
	#porcentajeAplicado;

	constructor(datos = {}) {
		this.#cheque = datos.cheque ?? null;
		this.#distribuidor = datos.distribuidor ?? null;
		this.#id = datos.id ?? null;
		this.#monto = datos.monto ?? null;
		this.#período = datos.período ?? null;
		this.#porcentajeAplicado = datos.porcentajeAplicado ?? null;
	}

	get cheque() {
		return this.#cheque;
	}

	set cheque(cheque) {
		this.#cheque = cheque;
	}

	get distribuidor() {
		return this.#distribuidor;
	}

	get id() {
		return this.#id;
	}

	get monto() {
		return this.#monto;
	}

	get período() {
		return this.#período;
	}

	get porcentajeAplicado() {
		return this.#porcentajeAplicado;
	}

	/**
	 * Calcular comisión: monto facturado por el porcentaje de la categoría del distribuidor,
	 * redondeado al centavo.
	 * @param {Distribuidor} distribuidor
	 * @param {number} montoFacturado lo recupera el servicio (facturas del distribuidor en el período)
	 * @returns {number}
	 */
	calcular(distribuidor, montoFacturado) {
		this.#distribuidor = distribuidor;
		this.#porcentajeAplicado = distribuidor.comisiónAplicable;
		this.#monto = Math.round(montoFacturado * this.#porcentajeAplicado) / 100;
		return this.#monto;
	}
}
