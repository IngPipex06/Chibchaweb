import { EstadoUsuario } from '../controlAcceso/EstadoUsuario.js';
import { TarjetaDiners } from '../pagos/TarjetaDiners.js';
import { TarjetaMastercard } from '../pagos/TarjetaMastercard.js';
import { TarjetaVisa } from '../pagos/TarjetaVisa.js';
import { PeriodicidadDePago } from '../perfilesClientes/PeriodicidadDePago.js';
import { TipoDePaqueteHosting } from '../perfilesClientes/TipoDePaqueteHosting.js';

/**
 * Una fila del archivo legado. Valida las reglas que puede revisar sola
 * (esquema, plan de hosting y formato seguro); cotejar con la base le
 * corresponde al servicio.
 */
export class RegistroLegado {
	#correo;
	#dominio;
	#estado;
	#idClienteLegado;
	#nombre;
	#númeroDeLínea;
	#planDeHosting;
	#reglasIncumplidas = [];
	#tarjeta;

	constructor(datos = {}) {
		this.#correo = datos.correo ?? null;
		this.#dominio = datos.dominio ?? null;
		this.#estado = datos.estado ?? null;
		this.#idClienteLegado = datos.idClienteLegado ?? null;
		this.#nombre = datos.nombre ?? null;
		this.#númeroDeLínea = datos.númeroDeLínea ?? null;
		this.#planDeHosting = datos.planDeHosting ?? null;
		this.#tarjeta = datos.tarjeta ?? null;
	}

	get correo() {
		return this.#correo;
	}

	get dominio() {
		return this.#dominio;
	}

	get estado() {
		return this.#estado;
	}

	get idClienteLegado() {
		return this.#idClienteLegado;
	}

	get nombre() {
		return this.#nombre;
	}

	get númeroDeLínea() {
		return this.#númeroDeLínea;
	}

	get planDeHosting() {
		return this.#planDeHosting;
	}

	get reglasIncumplidas() {
		return [...this.#reglasIncumplidas];
	}

	get tarjeta() {
		return this.#tarjeta;
	}

	/**
	 * Reglas de esquema, plan de hosting y formato seguro.
	 * @returns {boolean}
	 */
	validar() {
		this.#limpiarReglasIncumplidas();

		// Esquema
		const obligatorios = [this.#idClienteLegado, this.#nombre, this.#dominio, this.#planDeHosting, this.#tarjeta, this.#correo];
		if (obligatorios.some((campo) => !campo)) {
			this.#agregarReglaIncumplida('esquema: faltan campos obligatorios');
		} else if (this.#idClienteLegado.length > 50 || [this.#nombre, this.#dominio, this.#correo].some((campo) => campo.length > 255)) {
			this.#agregarReglaIncumplida('esquema: campo demasiado largo');
		} else if (!Object.values(EstadoUsuario).includes(this.#estado)) {
			this.#agregarReglaIncumplida('esquema: estado no reconocido');
		}

		// Plan de hosting
		if (this.#planDeHosting) {
			const [paquete, sistema, periodicidad, ...sobrantes] = this.#planDeHosting.split('/');
			const coherente =
				sobrantes.length === 0 &&
				Object.values(TipoDePaqueteHosting).includes(paquete) &&
				['Windows', 'Unix'].includes(sistema) &&
				Object.values(PeriodicidadDePago).includes(periodicidad);
			if (!coherente) this.#agregarReglaIncumplida('plan de hosting: combinación no válida');
		}

		// Formato seguro; la franquicia no viene en el archivo: se reconoce por el prefijo del número
		if (this.#correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.#correo)) this.#agregarReglaIncumplida('formato seguro: correo');
		if (this.#tarjeta) {
			const partes = /^(\d+)\|(0[1-9]|1[0-2])\/(\d{4})$/.exec(this.#tarjeta);
			let válida = false;
			if (partes) {
				const [, numero, mes, año] = partes;
				const fechaExpiración = new Date(Date.UTC(Number(año), Number(mes), 0)).toISOString().slice(0, 10);
				const tarjeta = [TarjetaVisa, TarjetaMastercard, TarjetaDiners]
					.map((Tarjeta) => new Tarjeta({ numero, fechaExpiración }))
					.find((candidata) => candidata.validarPrefijo());
				válida = tarjeta?.validar() ?? false;
			}
			if (!válida) this.#agregarReglaIncumplida('formato seguro: tarjeta');
		}
		return this.#reglasIncumplidas.length === 0;
	}

	/**
	 * @param {string} regla
	 * @returns {boolean}
	 */
	#agregarReglaIncumplida(regla) {
		if (this.#reglasIncumplidas.includes(regla)) return false;
		this.#reglasIncumplidas.push(regla);
		return true;
	}

	/**
	 * @returns {boolean}
	 */
	#limpiarReglasIncumplidas() {
		this.#reglasIncumplidas = [];
		return true;
	}
}
