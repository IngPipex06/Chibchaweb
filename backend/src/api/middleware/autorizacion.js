import { exigirPermisoDe } from '../../servicios/controlAcceso/ServicioDeAutenticacion.js';

/** El permiso sale del rol de la cuenta de la sesión. */
export function exigirPermiso(nombrePermiso) {
	return (req, res, next) => {
		exigirPermisoDe(req.usuario, nombrePermiso);
		next();
	};
}
