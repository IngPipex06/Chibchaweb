/**
 * Simula el registrador externo de dominios: una función local
 * que recibe el XML y responde con una confirmación de éxito. Vive en memoria; no
 * se persiste.
 */
export class RegistradorSimulado {
	/**
	 * @param {ArchivoXML} archivo
	 * @returns {boolean}
	 */
	enviar(archivo) {
		return true;
	}
}
