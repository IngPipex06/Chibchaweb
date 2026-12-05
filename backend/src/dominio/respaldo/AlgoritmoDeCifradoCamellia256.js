import { cifrarTexto, descifrarTexto } from '../../config/cifrado.js';
import { AlgoritmoDeCifrado } from './AlgoritmoDeCifrado.js';

export class AlgoritmoDeCifradoCamellia256 extends AlgoritmoDeCifrado {
	/**
	 * @param {string} datos
	 * @returns {string}
	 */
	cifrar(datos) {
		return cifrarTexto({ nombre: 'camellia-256-cbc', longitudClave: 32, longitudIv: 16, autenticado: false }, datos);
	}

	/**
	 * @param {string} datos
	 * @returns {string}
	 */
	descifrar(datos) {
		return descifrarTexto({ nombre: 'camellia-256-cbc', longitudClave: 32, longitudIv: 16, autenticado: false }, datos);
	}
}
