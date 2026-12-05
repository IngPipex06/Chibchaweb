import { randomInt, randomUUID } from 'node:crypto';
import { app } from '../../src/app.js';
import { pool } from '../../src/config/baseDeDatos.js';
import { crearAdministrador, personal } from '../../src/servicios/perfilesPersonal/ServicioDePersonal.js';

export const CONTRASEÑA = 'clave-segura';
export const TARJETA_VISA = { franquicia: 'Visa', numero: '4111111111111111', fechaExpiración: '2030-12-31', códigoDeSeguridad: '123' };
export const TARJETA_MASTERCARD = { franquicia: 'Mastercard', numero: '5555555555554444', fechaExpiración: '2031-06-30', códigoDeSeguridad: '456' };

let servidor;
let base;

export async function iniciar() {
	await new Promise((resolver) => {
		servidor = app.listen(0, resolver);
	});
	base = `http://127.0.0.1:${servidor.address().port}/api`;
}

export async function terminar() {
	await new Promise((resolver) => servidor.close(resolver));
	await pool.end();
}

/** Devuelve estado, cabeceras y cuerpo (JSON si lo es, texto o bytes si no). */
export async function pedir(ruta, { método = 'GET', cuerpo, token, tipo = 'application/json' } = {}) {
	const respuesta = await fetch(`${base}${ruta}`, {
		method: método,
		headers: { ...(cuerpo !== undefined && { 'Content-Type': tipo }), ...(token && { Authorization: `Bearer ${token}` }) },
		body: cuerpo === undefined ? undefined : tipo === 'application/json' ? JSON.stringify(cuerpo) : cuerpo,
	});
	const contenido = respuesta.headers.get('content-type') ?? '';
	let resultado = null;
	if (contenido.includes('json')) resultado = await respuesta.json();
	else if (contenido.includes('pdf')) resultado = Buffer.from(await respuesta.arrayBuffer());
	else resultado = await respuesta.text();
	return { estado: respuesta.status, cabeceras: respuesta.headers, cuerpo: resultado };
}

export const único = () => randomUUID().slice(0, 18);
/** Cédula de 10 dígitos que cumple la regla de CC. */
export const documentoÚnico = () => String(randomInt(1_000_000_000, 9_999_999_999));

export function datosDeCliente(cambios = {}) {
	const clave = único();
	return {
		correo: `${clave}@prueba.com`,
		contraseña: CONTRASEÑA,
		preguntaSeguridad: '¿Cuál es el nombre de su primera mascota?',
		respuestaSeguridad: 'Luna',
		nombreCompleto: 'Cliente de Prueba',
		tipoDocumento: 'CC',
		numeroDocumento: documentoÚnico(),
		teléfono: '3001234567',
		fechaNacimiento: '1990-05-20',
		tipoDePaquete: 'Chibcha-Plata',
		periodicidadDePago: 'Mensual',
		dirección: { calle: 'Calle 1 # 2-3', ciudad: 'Bogotá', departamentoOPaís: 'Cundinamarca', códigoPostal: '110111' },
		tarjeta: TARJETA_VISA,
		...cambios,
	};
}

export async function iniciarSesión(correo, contraseña = CONTRASEÑA) {
	const { estado, cuerpo } = await pedir('/usuarios/sesion', { método: 'POST', cuerpo: { correo, contraseña } });
	if (estado !== 200) throw new Error(`No inició sesión ${correo}: ${estado} ${JSON.stringify(cuerpo)}`);
	return cuerpo;
}

/** Registra un cliente por la API y abre su sesión. */
export async function nuevoCliente(cambios = {}) {
	const datos = datosDeCliente(cambios);
	const { estado, cuerpo } = await pedir('/usuarios/registro', { método: 'POST', cuerpo: datos });
	if (estado !== 201) throw new Error(`Registro falló: ${estado} ${JSON.stringify(cuerpo)}`);
	const { token } = await iniciarSesión(datos.correo);
	return { id: cuerpo.id, datos, token };
}

/** Crea un administrador con el rol dado por el servicio, como el script de arranque, y abre su sesión. */
export async function nuevoAdministrador(rol) {
	const clave = único();
	const correo = `${clave}@admin.com`;
	const { id } = await crearAdministrador({
		correo,
		contraseña: CONTRASEÑA,
		nombreCompleto: `Administrador ${rol}`,
		tipoDocumento: 'CC',
		numeroDocumento: documentoÚnico(),
		rol,
	});
	const { token } = await iniciarSesión(correo);
	return { id, correo, token };
}

export async function nuevoTécnico(nivelDeServicio) {
	const clave = único();
	const correo = `${clave}@tecnico.com`;
	const { id } = await personal.crear({
		correo,
		contraseña: CONTRASEÑA,
		nombreCompleto: `Técnico ${nivelDeServicio}`,
		tipoDocumento: 'CC',
		numeroDocumento: documentoÚnico(),
		tipo: 'TécnicoDeSoporte',
		nivelDeServicio,
	});
	const { token } = await iniciarSesión(correo);
	return { id, correo, token };
}
