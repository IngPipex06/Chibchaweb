import { cifrarTexto, descifrarTexto } from '../../config/cifrado.js';
import { AlgoritmoDeCifrado } from './AlgoritmoDeCifrado.js';

export class AlgoritmoDeCifradoARIA256 extends AlgoritmoDeCifrado {
	/**
	 * @param {string} datos
	 * @returns {string}
	 */
	cifrar(datos) {
		return cifrarTexto({ nombre: 'aria-256-gcm', longitudClave: 32, longitudIv: 12, autenticado: true }, datos);
	}

	/**
	 * @param {string} datos
	 * @returns {string}
	 */
	descifrar(datos) {
		return descifrarTexto({ nombre: 'aria-256-gcm', longitudClave: 32, longitudIv: 12, autenticado: true }, datos);
	}
}
