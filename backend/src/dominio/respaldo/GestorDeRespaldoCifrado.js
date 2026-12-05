import { AlgoritmoDeCifradoAES256 } from './AlgoritmoDeCifradoAES256.js';
import { ArchivoDeRespaldoCifrado } from './ArchivoDeRespaldoCifrado.js';

export class GestorDeRespaldoCifrado {
	#algoritmoActivo;
	#archivosDeRespaldo;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;

	constructor(datos = {}) {
		this.#algoritmoActivo = datos.algoritmoActivo ?? null;
		this.#archivosDeRespaldo = datos.archivosDeRespaldo ?? [];
		this.#id = datos.id ?? null;
	}

	get algoritmoActivo() {
		return this.#algoritmoActivo;
	}

	get archivosDeRespaldo() {
		return [...this.#archivosDeRespaldo];
	}

	get id() {
		return this.#id;
	}

	/**
	 * @param {string} datos
	 * @param {OrigenRespaldo} origen
	 * @returns {ArchivoDeRespaldoCifrado}
	 */
	respaldar(datos, origen) {
		const archivo = new ArchivoDeRespaldoCifrado({
			contenidoCifrado: this.#seleccionarAlgoritmo().cifrar(datos),
			fecha: new Date().toISOString(),
			origen,
		});
		this.agregarArchivoDeRespaldo(archivo);
		return archivo;
	}

	/**
	 * El algoritmo configurado (configuracion_cifrado); AES256 si no hay ninguno.
	 * @returns {AlgoritmoDeCifrado}
	 */
	#seleccionarAlgoritmo() {
		this.#algoritmoActivo ??= new AlgoritmoDeCifradoAES256();
		return this.#algoritmoActivo;
	}

	/**
	 * @param {ArchivoDeRespaldoCifrado} archivo
	 * @returns {boolean}
	 */
	agregarArchivoDeRespaldo(archivo) {
		if (this.#archivosDeRespaldo.includes(archivo)) return false;
		this.#archivosDeRespaldo.push(archivo);
		return true;
	}

	/**
	 * @param {ArchivoDeRespaldoCifrado} archivo
	 * @returns {boolean}
	 */
	quitarArchivoDeRespaldo(archivo) {
		const posición = this.#archivosDeRespaldo.indexOf(archivo);
		if (posición === -1) return false;
		this.#archivosDeRespaldo.splice(posición, 1);
		return true;
	}
}
