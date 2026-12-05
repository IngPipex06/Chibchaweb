import { CategoríaDistribuidor } from './CategoriaDistribuidor.js';
import { Titular } from '../perfiles/Titular.js';

export class Distribuidor extends Titular {
	#categoría;
	#comisiónAplicable;
	#datosDeContacto;
	#dominiosGestionados;
	#nit;
	#razónSocial;

	constructor(datos = {}) {
		super(datos);
		this.#categoría = datos.categoría ?? CategoríaDistribuidor.Básico;
		this.#comisiónAplicable = datos.comisiónAplicable ?? (this.#categoría === CategoríaDistribuidor.Premium ? 15 : 10);
		this.#datosDeContacto = datos.datosDeContacto ?? null;
		this.#dominiosGestionados = datos.dominiosGestionados ?? [];
		this.#nit = datos.nit ?? null;
		this.#razónSocial = datos.razónSocial ?? null;
	}

	get categoría() {
		return this.#categoría;
	}

	get comisiónAplicable() {
		return this.#comisiónAplicable;
	}

	get datosDeContacto() {
		return this.#datosDeContacto;
	}

	get dominiosGestionados() {
		return [...this.#dominiosGestionados];
	}

	get nit() {
		return this.#nit;
	}

	get razónSocial() {
		return this.#razónSocial;
	}

	/**
	 * Calcular categoría: cuenta los dominios gestionados (el servicio carga los registrados en
	 * el período) y asigna la categoría y su comisión.
	 * @returns {boolean} verdadero si la categoría cambió
	 */
	recalcularCategoría() {
		const categoría =
			this.#dominiosGestionados.length > 100 ? CategoríaDistribuidor.Premium : CategoríaDistribuidor.Básico;
		const cambió = categoría !== this.#categoría;
		this.#categoría = categoría;
		this.#comisiónAplicable = categoría === CategoríaDistribuidor.Premium ? 15 : 10;
		return cambió;
	}

	/**
	 * @param {Dominio} dominio
	 * @returns {boolean}
	 */
	agregarDominioGestionado(dominio) {
		if (this.#dominiosGestionados.includes(dominio)) return false;
		this.#dominiosGestionados.push(dominio);
		return true;
	}

	/**
	 * @param {Dominio} dominio
	 * @returns {boolean}
	 */
	quitarDominioGestionado(dominio) {
		const posición = this.#dominiosGestionados.indexOf(dominio);
		if (posición === -1) return false;
		this.#dominiosGestionados.splice(posición, 1);
		return true;
	}
}
