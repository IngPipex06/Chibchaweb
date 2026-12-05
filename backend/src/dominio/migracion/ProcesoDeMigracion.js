import { EstadoMigración } from './EstadoMigracion.js';
import { PuntoDeControlMigración } from './PuntoDeControlMigracion.js';


/**
 * Originador del patrón Memento: crea el punto de control y se restaura desde él.
 * Leer las filas, cotejarlas con la base y guardarlas le corresponde al servicio.
 */
export class ProcesoDeMigración {
	#administrador;
	#duplicadosOmitidos;
	#entradasDeInconsistencia;
	#estado;
	#fechaEjecución;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#nombreArchivo;
	#posiciónActual;
	#registrosMigrados;

	constructor(datos = {}) {
		this.#administrador = datos.administrador ?? null;
		this.#duplicadosOmitidos = datos.duplicadosOmitidos ?? 0;
		this.#entradasDeInconsistencia = datos.entradasDeInconsistencia ?? [];
		this.#estado = datos.estado ?? EstadoMigración.EnProgreso;
		this.#fechaEjecución = datos.fechaEjecución ?? null;
		this.#id = datos.id ?? null;
		this.#nombreArchivo = datos.nombreArchivo ?? null;
		this.#posiciónActual = datos.posiciónActual ?? 0;
		this.#registrosMigrados = datos.registrosMigrados ?? 0;
	}

	get administrador() {
		return this.#administrador;
	}

	get duplicadosOmitidos() {
		return this.#duplicadosOmitidos;
	}

	set duplicadosOmitidos(valor) {
		this.#duplicadosOmitidos = valor;
	}

	get entradasDeInconsistencia() {
		return [...this.#entradasDeInconsistencia];
	}

	get estado() {
		return this.#estado;
	}

	set estado(valor) {
		this.#estado = valor;
	}

	get fechaEjecución() {
		return this.#fechaEjecución;
	}

	get id() {
		return this.#id;
	}

	set id(valor) {
		this.#id = valor;
	}

	get nombreArchivo() {
		return this.#nombreArchivo;
	}

	get posiciónActual() {
		return this.#posiciónActual;
	}

	set posiciónActual(valor) {
		this.#posiciónActual = valor;
	}

	get registrosMigrados() {
		return this.#registrosMigrados;
	}

	set registrosMigrados(valor) {
		this.#registrosMigrados = valor;
	}

	/**
	 * Migrar datos legados: revisa la codificación y el encabezado del archivo. Una falla
	 * estructural revierte el proceso antes de insertar nada.
	 * @param {Buffer} archivoOrigen
	 * @returns {boolean} falso si el archivo está corrupto o su esquema no es compatible
	 */
	ejecutar(archivoOrigen) {
		let texto;
		try {
			texto = new TextDecoder('utf-8', { fatal: true }).decode(archivoOrigen);
		} catch {
			return !this.revertir();
		}
		const [encabezado] = texto.split(/\r?\n/);
		const encabezadoEsperado = 'ID_Cliente_Legado,Nombre,Dominio,Plan de Hosting,Estado,Tarjeta,Correo';
		if (/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(texto) || encabezado.trim() !== encabezadoEsperado) return !this.revertir();
		this.#estado = EstadoMigración.EnProgreso;
		this.#fechaEjecución ??= new Date().toLocaleDateString('sv-SE');
		return true;
	}

	/**
	 * @returns {boolean} falso si el proceso no estaba en curso
	 */
	pausar() {
		if (this.#estado !== EstadoMigración.EnProgreso) return false;
		this.#estado = EstadoMigración.Pausado;
		return true;
	}

	/**
	 * @returns {PuntoDeControlMigración}
	 */
	crearPuntoDeControl() {
		return new PuntoDeControlMigración({
			duplicadosOmitidos: this.#duplicadosOmitidos,
			fecha: new Date().toLocaleDateString('sv-SE'),
			posición: this.#posiciónActual,
			registrosMigrados: this.#registrosMigrados,
		});
	}

	/**
	 * @param {PuntoDeControlMigración} punto
	 * @returns {boolean}
	 */
	restaurarDesde(punto) {
		this.#posiciónActual = punto?.posición ?? 0;
		this.#registrosMigrados = punto?.registrosMigrados ?? 0;
		this.#duplicadosOmitidos = punto?.duplicadosOmitidos ?? 0;
		this.#estado = EstadoMigración.EnProgreso;
		return true;
	}

	/**
	 * @returns {boolean}
	 */
	revertir() {
		this.#estado = EstadoMigración.RevertidoPorErrorEstructural;
		return true;
	}

	/**
	 * @param {EntradaDeInconsistencia} entrada
	 * @returns {boolean}
	 */
	agregarEntradaDeInconsistencia(entrada) {
		if (this.#entradasDeInconsistencia.includes(entrada)) return false;
		this.#entradasDeInconsistencia.push(entrada);
		return true;
	}

	/**
	 * @param {EntradaDeInconsistencia} entrada
	 * @returns {boolean}
	 */
	quitarEntradaDeInconsistencia(entrada) {
		const posición = this.#entradasDeInconsistencia.indexOf(entrada);
		if (posición === -1) return false;
		this.#entradasDeInconsistencia.splice(posición, 1);
		return true;
	}
}
