import bcrypt from 'bcrypt';

export class PreguntaDeSeguridad {
	#pregunta;
	#respuesta;

	constructor(datos = {}) {
		this.#pregunta = datos.pregunta ?? null;
		this.#respuesta = datos.respuesta ?? null;
	}

	get pregunta() {
		return this.#pregunta;
	}

	/**
	 * @param {string} intento
	 * @returns {boolean}
	 */
	validarRespuesta(intento) {
		return bcrypt.compareSync(intento, this.#respuesta);
	}
}
