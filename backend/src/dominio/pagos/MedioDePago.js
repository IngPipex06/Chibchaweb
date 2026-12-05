import { PasarelaDePagoSimulada } from './PasarelaDePagoSimulada.js';
import { EstadoMedioDePago } from './EstadoMedioDePago.js';

export class MedioDePago {
	/**
	 * Código de seguridad (CVV). Como el número, solo vive en memoria durante la validación; nunca se persiste.
	 */
	#códigoDeSeguridad;
	#estado;
	#fechaExpiración;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#motivosDeRechazo = [];
	/**
	 * Número completo. Solo vive en memoria durante la validación; nunca se persiste.
	 */
	#numero;
	#numeroEnmascarado;

	constructor(datos = {}) {
		if (new.target === MedioDePago) throw new Error('MedioDePago es abstracta');
		this.#estado = datos.estado ?? EstadoMedioDePago.Activa;
		this.#fechaExpiración = datos.fechaExpiración ?? null;
		this.#id = datos.id ?? null;
		this.#numero = datos.numero ?? null;
		this.#códigoDeSeguridad = datos.códigoDeSeguridad ?? null;
		this.#numeroEnmascarado = datos.numeroEnmascarado ?? this.#numero?.slice(-4).padStart(this.#numero.length, '*') ?? null;
	}

	get estado() {
		return this.#estado;
	}

	get id() {
		return this.#id;
	}

	get fechaExpiración() {
		return this.#fechaExpiración;
	}

	get motivosDeRechazo() {
		return [...this.#motivosDeRechazo];
	}

	get numeroEnmascarado() {
		return this.#numeroEnmascarado;
	}

	/**
	 * @protected
	 */
	get numero() {
		return this.#numero ?? '';
	}

	/**
	 * @returns {boolean}
	 */
	validar() {
		this.limpiarMotivosDeRechazo();
		if (!new PasarelaDePagoSimulada().autorizar(this)) {
			this.agregarMotivoDeRechazo('franquicia no aceptada');
			return false;
		}
		if (!(this.validarLongitud() && this.validarPrefijo() && this.validarDígitoVerificación())) {
			this.agregarMotivoDeRechazo('número incorrecto');
		}
		if (!this.validarVigencia()) this.agregarMotivoDeRechazo('vencida');
		// Los datos legados no traen código: solo se valida cuando se escribe la tarjeta.
		if (this.#códigoDeSeguridad !== null && !this.validarCódigoDeSeguridad()) this.agregarMotivoDeRechazo('código de seguridad incorrecto');
		return this.#motivosDeRechazo.length === 0;
	}

	/**
	 * @protected
	 * @param {string} motivo
	 * @returns {boolean}
	 */
	agregarMotivoDeRechazo(motivo) {
		if (this.#motivosDeRechazo.includes(motivo)) return false;
		this.#motivosDeRechazo.push(motivo);
		return true;
	}

	/**
	 * @protected
	 * @returns {boolean}
	 */
	limpiarMotivosDeRechazo() {
		this.#motivosDeRechazo = [];
		return true;
	}

	/**
	 * Simulada: solo el formato (3 dígitos en las tres franquicias aceptadas); el banco no se consulta.
	 * @protected
	 * @returns {boolean}
	 */
	validarCódigoDeSeguridad() {
		return /^\d{3}$/.test(String(this.#códigoDeSeguridad ?? ''));
	}

	/**
	 * @protected
	 * @returns {boolean}
	 */
	validarDígitoVerificación() {
		if (!/^\d+$/.test(this.numero)) return false;
		const suma = [...this.numero].reverse().reduce((total, caracter, posicion) => {
			const digito = Number(caracter);
			if (posicion % 2 === 0) return total + digito;
			return total + (digito > 4 ? digito * 2 - 9 : digito * 2);
		}, 0);
		return suma % 10 === 0;
	}

	/**
	 * @protected
	 * @returns {boolean}
	 */
	validarLongitud() {
		throw new Error('MedioDePago.validarLongitud() no implementado');
	}

	/**
	 * @protected
	 * @returns {boolean}
	 */
	validarPrefijo() {
		throw new Error('MedioDePago.validarPrefijo() no implementado');
	}

	/**
	 * @protected
	 * @returns {boolean}
	 */
	validarVigencia() {
		const hoy = new Date().toLocaleDateString('en-CA');
		return String(this.#fechaExpiración) >= hoy;
	}
}
