import { ArchivoXML } from './ArchivoXML.js';
import { EstadoSolicitudDominio } from './EstadoSolicitudDominio.js';
import { RegistradorSimulado } from './RegistradorSimulado.js';

export class SolicitudDeDominio {
	#archivoXML;
	#cliente;
	#distribuidor;
	#dominio;
	#estado;
	#extensión;
	#fechaSolicitud;
	/**
	 * Clave primaria técnica, sin significado de negocio
	 */
	#id;
	#nombreDominioSolicitado;

	constructor(datos = {}) {
		this.#archivoXML = datos.archivoXML ?? null;
		this.#cliente = datos.cliente ?? null;
		this.#distribuidor = datos.distribuidor ?? null;
		this.#dominio = datos.dominio ?? null;
		this.#estado = datos.estado ?? EstadoSolicitudDominio.Generada;
		this.#extensión = datos.extensión ?? null;
		this.#fechaSolicitud = datos.fechaSolicitud ?? null;
		this.#id = datos.id ?? null;
		this.#nombreDominioSolicitado = datos.nombreDominioSolicitado ?? null;
	}

	get archivoXML() {
		return this.#archivoXML;
	}

	get cliente() {
		return this.#cliente;
	}

	get distribuidor() {
		return this.#distribuidor;
	}

	get dominio() {
		return this.#dominio;
	}

	get estado() {
		return this.#estado;
	}

	get extensión() {
		return this.#extensión;
	}

	get fechaSolicitud() {
		return this.#fechaSolicitud;
	}

	get id() {
		return this.#id;
	}

	get nombreDominioSolicitado() {
		return this.#nombreDominioSolicitado;
	}

	/**
	 * @returns {ArchivoXML}
	 */
	generarXML() {
		if (!this.#id || !this.#nombreDominioSolicitado || !this.#fechaSolicitud || !this.#cliente) {
			throw new Error('La solicitud debe estar guardada y completa para generar el XML');
		}
		// Generar XML: formato propio del equipo, con la estructura de un comando create de EPP.
		const entidades = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
		const escapar = (valor) => String(valor).replace(/[&<>"']/g, (caracter) => entidades[caracter]);
		const cliente = this.#cliente;
		const dirección = cliente.dirección;
		const direcciónXML = dirección
			? `
          <direccion>
            <calle>${escapar(dirección.calle)}</calle>
            <ciudad>${escapar(dirección.ciudad)}</ciudad>
            <departamentoOPais>${escapar(dirección.departamentoOPaís)}</departamentoOPais>
            <codigoPostal>${escapar(dirección.códigoPostal)}</codigoPostal>
          </direccion>`
			: '';
		const contenido = `<?xml version="1.0" encoding="UTF-8"?>
<chibchaweb xmlns="urn:chibchaweb:params:xml:ns:solicitud-1.0" version="1.0">
  <comando>
    <crear>
      <dominio>
        <nombre>${escapar(this.#nombreDominioSolicitado)}</nombre>
        <periodo unidad="anios">1</periodo>
        <servidoresDeNombres>
          <servidor>ns1.chibchaweb.com</servidor>
          <servidor>ns2.chibchaweb.com</servidor>
        </servidoresDeNombres>
        <titular>
          <nombre>${escapar(cliente.nombreCompleto)}</nombre>
          <documento tipo="${escapar(cliente.tipoDocumento)}">${escapar(cliente.numeroDocumento)}</documento>
          <correo>${escapar(cliente.cuenta?.correo ?? '')}</correo>${direcciónXML}
        </titular>
      </dominio>
    </crear>
    <fechaSolicitud>${escapar(this.#fechaSolicitud)}</fechaSolicitud>
    <idTransaccion>${escapar(this.#id)}</idTransaccion>
  </comando>
</chibchaweb>
`;
		this.#archivoXML = new ArchivoXML({ contenido, formatoVersión: '1.0' });
		return this.#archivoXML;
	}

	/**
	 * @returns {boolean} verdadero si el registrador aceptó el XML
	 */
	simularEnvío() {
		if (!new RegistradorSimulado().enviar(this.#archivoXML)) return false;
		this.#estado = EstadoSolicitudDominio.Enviada;
		return true;
	}
}
