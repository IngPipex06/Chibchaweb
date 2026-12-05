export class Dirección {
	#calle;
	#ciudad;
	#códigoPostal;
	#departamentoOPaís;
	/**
	 * Errores de la última validación. Solo viven en memoria; no se persisten.
	 */
	#erroresDeFormato = [];

	constructor(datos = {}) {
		this.#calle = datos.calle ?? null;
		this.#ciudad = datos.ciudad ?? null;
		this.#códigoPostal = datos.códigoPostal ?? null;
		this.#departamentoOPaís = datos.departamentoOPaís ?? null;
	}

	get calle() {
		return this.#calle;
	}

	get ciudad() {
		return this.#ciudad;
	}

	get códigoPostal() {
		return this.#códigoPostal;
	}

	get departamentoOPaís() {
		return this.#departamentoOPaís;
	}

	get erroresDeFormato() {
		return [...this.#erroresDeFormato];
	}

	/**
	 * @returns {boolean}
	 */
	validarFormato() {
		const textoValido = (valor, maximo) =>
			typeof valor === 'string' && valor.trim() !== '' && valor.length <= maximo;
		this.#limpiarErroresDeFormato();
		if (!textoValido(this.#calle, 255)) this.#agregarErrorDeFormato('calle inválida');
		if (!textoValido(this.#ciudad, 100)) this.#agregarErrorDeFormato('ciudad inválida');
		if (!textoValido(this.#departamentoOPaís, 100)) this.#agregarErrorDeFormato('departamento o país inválido');
		if (!(textoValido(this.#códigoPostal, 20) && /^[\p{L}\d -]+$/u.test(this.#códigoPostal))) {
			this.#agregarErrorDeFormato('código postal inválido');
		}
		return this.#erroresDeFormato.length === 0;
	}

	/**
	 * @param {string} error
	 * @returns {boolean}
	 */
	#agregarErrorDeFormato(error) {
		if (this.#erroresDeFormato.includes(error)) return false;
		this.#erroresDeFormato.push(error);
		return true;
	}

	/**
	 * @returns {boolean}
	 */
	#limpiarErroresDeFormato() {
		this.#erroresDeFormato = [];
		return true;
	}
}
