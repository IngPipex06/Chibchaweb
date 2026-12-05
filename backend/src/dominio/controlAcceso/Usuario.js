import bcrypt from 'bcrypt';
import { EstadoUsuario } from './EstadoUsuario.js';

export class Usuario {
	#contraseña;
	#correo;
	#estado;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#preguntaDeSeguridad;
	#rol;

	constructor(datos = {}) {
		this.#contraseña = datos.contraseña ?? null;
		this.#correo = datos.correo ?? null;
		this.#estado = datos.estado ?? EstadoUsuario.Activo;
		this.#id = datos.id ?? null;
		this.#preguntaDeSeguridad = datos.preguntaDeSeguridad ?? null;
		this.#rol = datos.rol ?? null;
	}

	get contraseña() {
		return this.#contraseña;
	}

	get correo() {
		return this.#correo;
	}

	get estado() {
		return this.#estado;
	}

	get id() {
		return this.#id;
	}

	get preguntaDeSeguridad() {
		return this.#preguntaDeSeguridad;
	}

	get rol() {
		return this.#rol;
	}

	/**
	 * @returns {boolean} falso si ya estaba activo
	 */
	activar() {
		if (this.#estado === EstadoUsuario.Activo) return false;
		this.#estado = EstadoUsuario.Activo;
		return true;
	}

	/**
	 * @returns {boolean} falso si ya estaba inhabilitado
	 */
	inhabilitar() {
		if (this.#estado === EstadoUsuario.Inhabilitado) return false;
		this.#estado = EstadoUsuario.Inhabilitado;
		return true;
	}

	/**
	 * Compara con el hash guardado (bcrypt).
	 * @param {string} contraseña
	 * @returns {boolean}
	 */
	iniciarSesión(contraseña) {
		return bcrypt.compareSync(contraseña, this.#contraseña);
	}

	/**
	 * Guarda el hash de la nueva contraseña (bcrypt).
	 * @param {string} nueva
	 * @returns {boolean}
	 */
	restablecerContraseña(nueva) {
		this.#contraseña = bcrypt.hashSync(nueva, 12);
		return true;
	}
}
