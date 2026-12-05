/**
 * Simula la franquicia de la tarjeta (VISA, MASTERCARD, DINERS): autoriza la
 * tarjeta y ejecuta el cobro sin integración real. Vive en
 * memoria; no se persiste.
 */
export class PasarelaDePagoSimulada {
	/**
	 * @param {MedioDePago} medio
	 * @returns {boolean}
	 */
	autorizar(medio) {
		return true;
	}

	/**
	 * @param {MedioDePago} medio
	 * @param {number} monto
	 * @returns {boolean}
	 */
	cobrar(medio, monto) {
		return true;
	}
}
