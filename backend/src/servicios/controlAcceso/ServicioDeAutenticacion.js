import jwt from 'jsonwebtoken';
import { entorno } from '../../config/entorno.js';
import { UsuarioGateway } from '../../datos/gateways/controlAcceso/UsuarioGateway.js';
import { EstadoUsuario } from '../../dominio/controlAcceso/EstadoUsuario.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';
import { exigirContraseñaNueva, exigirCorreo, exigirValorHasheable } from '../validacion.js';
import { ControlDeIntentos } from './ControlDeIntentos.js';
import { cargarPerfilDeCuenta, describirPerfil } from './ServicioDeCuentas.js';

const CREDENCIALES_INCORRECTAS = 'Identificador o contraseña incorrectos';
const RECUPERACION_NO_DISPONIBLE = 'Ese correo no está registrado o la cuenta no está activa';

// Cuenta también correos inexistentes para que la respuesta no revele cuáles están registrados.
const intentosDeIngreso = new ControlDeIntentos();
const intentosDeRecuperacion = new ControlDeIntentos();

function rechazarCredenciales(correo) {
	const bloqueado = intentosDeIngreso.registrarFallo(correo);
	return new ErrorDeServicio(401, CREDENCIALES_INCORRECTAS, null, {
		ofrecerRecuperacion: true,
		limiteDeIntentosAlcanzado: bloqueado,
	});
}

/** Iniciar sesión. Una cuenta inhabilitada solo se revela con credenciales correctas. */
export async function iniciarSesion({ correo, contraseña }) {
	const correoValido = exigirCorreo(correo);
	const contraseñaValida = exigirValorHasheable(contraseña, 'contraseña');
	intentosDeIngreso.exigirDisponible(correoValido);

	const fila = await new UsuarioGateway().buscarPorCorreo(correoValido);
	if (!fila) throw rechazarCredenciales(correoValido);
	const perfil = await cargarPerfilDeCuenta(fila);
	if (!perfil.cuenta.iniciarSesión(contraseñaValida)) throw rechazarCredenciales(correoValido);
	intentosDeIngreso.reiniciar(correoValido);
	if (perfil.cuenta.estado !== EstadoUsuario.Activo) {
		throw new ErrorDeServicio(403, 'Cuenta inactiva, contacte al administrador');
	}

	const token = jwt.sign({}, entorno.secretoJwt, { subject: perfil.cuenta.id, expiresIn: entorno.expiracionJwt });
	return { token, perfil: describirPerfil(perfil) };
}

export function verificarToken(token) {
	try {
		return jwt.verify(token, entorno.secretoJwt).sub;
	} catch {
		throw new ErrorDeServicio(401, 'La sesión no es válida o expiró');
	}
}

/** El perfil de la sesión; el rol sale de su cuenta. */
export async function cargarPerfilDeSesion(usuarioId) {
	const fila = await new UsuarioGateway().buscarPorId(usuarioId);
	if (!fila || fila.estado !== EstadoUsuario.Activo) {
		throw new ErrorDeServicio(401, 'La sesión no es válida o expiró');
	}
	return cargarPerfilDeCuenta(fila);
}

export function exigirPermisoDe(perfil, nombrePermiso) {
	if (!perfil.cuenta.rol.tienePermiso(nombrePermiso)) {
		throw new ErrorDeServicio(403, 'No tiene permiso para esta operación');
	}
	return perfil;
}

export function obtenerPerfil(perfil) {
	return describirPerfil(perfil);
}

async function cargarCuentaRecuperable(correo) {
	const fila = await new UsuarioGateway().buscarPorCorreo(correo);
	if (!fila || fila.estado !== EstadoUsuario.Activo || !fila.preguntaSeguridad) {
		throw new ErrorDeServicio(404, RECUPERACION_NO_DISPONIBLE);
	}
	return (await cargarPerfilDeCuenta(fila)).cuenta;
}

/** Recuperar contraseña: primer paso, presentar la pregunta de seguridad. */
export async function obtenerPreguntaDeSeguridad({ correo }) {
	const correoValido = exigirCorreo(correo);
	intentosDeRecuperacion.exigirDisponible(correoValido);
	const cuenta = await cargarCuentaRecuperable(correoValido);
	return { pregunta: cuenta.preguntaDeSeguridad.pregunta };
}

/** Recuperar y restablecer contraseña: si la respuesta no coincide se corta el flujo sin revelar la correcta. */
export async function recuperarContraseña({ correo, respuesta, nuevaContraseña }) {
	const respuestaValida = exigirValorHasheable(respuesta, 'respuesta');
	const nueva = exigirContraseñaNueva(nuevaContraseña, 'nuevaContraseña');
	const correoValido = exigirCorreo(correo);
	intentosDeRecuperacion.exigirDisponible(correoValido);

	const cuenta = await cargarCuentaRecuperable(correoValido);
	if (!cuenta.preguntaDeSeguridad.validarRespuesta(respuestaValida)) {
		const bloqueado = intentosDeRecuperacion.registrarFallo(correoValido);
		throw new ErrorDeServicio(401, 'La respuesta de seguridad no es correcta', 'respuesta', {
			limiteDeIntentosAlcanzado: bloqueado,
		});
	}
	intentosDeRecuperacion.reiniciar(correoValido);
	cuenta.restablecerContraseña(nueva);
	await new UsuarioGateway().actualizar({ id: cuenta.id, contraseña: cuenta.contraseña });
}
