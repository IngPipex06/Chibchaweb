/**
 * Interfaz de la estrategia de cifrado: cada algoritmo implementa cifrar y descifrar.
 */
export class AlgoritmoDeCifrado {
	constructor() {
		if (new.target === AlgoritmoDeCifrado) throw new Error('AlgoritmoDeCifrado es una interfaz');
	}

	/**
	 * @param {string} datos
	 * @returns {string}
	 */
	cifrar(datos) {
		throw new Error('AlgoritmoDeCifrado.cifrar() no implementado');
	}

	/**
	 * @param {string} datos
	 * @returns {string}
	 */
	descifrar(datos) {
		throw new Error('AlgoritmoDeCifrado.descifrar() no implementado');
	}
}
