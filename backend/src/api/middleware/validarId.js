import { ErrorDeServicio } from '../../servicios/ErrorDeServicio.js';
import { FORMATO_UUID } from '../../servicios/validacion.js';

/** Un id que no es UUID no existe: responde 404 con el mensaje del recurso. */
export function validarId(mensaje) {
	return (req, res, next, id) => {
		if (!FORMATO_UUID.test(id)) throw new ErrorDeServicio(404, mensaje);
		next();
	};
}
