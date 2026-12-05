import { ErrorDeServicio } from '../../servicios/ErrorDeServicio.js';
import { cargarPerfilDeSesion, verificarToken } from '../../servicios/controlAcceso/ServicioDeAutenticacion.js';

/** Exige el token y deja en req.usuario el perfil de la sesión (Cliente, Distribuidor, Administrador o Técnico). */
export async function exigirSesion(req, res, next) {
	const [esquema, token] = (req.headers.authorization ?? '').split(' ');
	if (esquema !== 'Bearer' || !token) {
		throw new ErrorDeServicio(401, 'Se requiere iniciar sesión');
	}
	req.usuario = await cargarPerfilDeSesion(verificarToken(token));
	next();
}
